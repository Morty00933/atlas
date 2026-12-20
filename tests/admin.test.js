import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { Children, createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Keep the real JSX and hooks. Replace Firestore before Firebase can initialize.
const vite = await createServer({
  configFile: false,
  envFile: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: { '../config/firebase': 'virtual:offline', 'firebase/firestore': 'virtual:offline' },
  },
  plugins: [{
    name: 'offline-firestore',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'virtual:offline') return id;
    },
    load(id) {
      if (id.endsWith('/src/config/firebase.js')) throw new Error('Real Firebase disabled in tests');
      if (id === 'virtual:offline') return `
        export const db = {}, writes = [];
        export const collection = (db, name) => name;
        export const doc = (db, name, id) => name + '/' + id;
        export const addDoc = (ref, data) => writes.push(['add', ref, data]);
        export const updateDoc = (ref, data) => writes.push(['update', ref, data]);
      `;
    },
  }],
});
after(() => vite.close());
const { writes } = await vite.ssrLoadModule('virtual:offline');
const { default: AdminPage } = await vite.ssrLoadModule('/src/pages/AdminPage.jsx');
const { default: BannersTab } = await vite.ssrLoadModule('/src/admin/BannersTab.jsx');
const { default: CategoriesTab } = await vite.ssrLoadModule('/src/admin/CategoriesTab.jsx');
const { useFirestoreData } = await vite.ssrLoadModule('/src/hooks/useFirestoreData.js');
const { BANNERS_PER_PAGE } = await vite.ssrLoadModule('/src/lib/constants.js');

const storage = new Map();
const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  },
});
after(() => {
  if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  else delete globalThis.localStorage;
});
beforeEach(() => {
  storage.clear();
  writes.length = 0;
});

const props = {
  banners: [{ id: 'b', title: 'Плакат', imageUrl: '/image.webp', active: true }],
  bannerCategories: [{ id: 'c', name: 'Зал' }],
  companyInfo: {},
};

function find(tree, match) {
  if (!isValidElement(tree)) return;
  if (match(tree.props)) return tree.props;
  for (const child of Children.toArray(tree.props.children)) {
    const result = find(child, match);
    if (result) return result;
  }
}

// One handler per render. State updates trigger the next step without a DOM.
function render(Component, data, ...steps) {
  function Scenario() {
    const tree = Component(data);
    steps.shift()?.(tree);
    return tree;
  }
  const html = renderToStaticMarkup(createElement(Scenario));
  assert.equal(steps.length, 0);
  return html;
}

test('only the exact stored login flag restores the admin panel', () => {
  assert.match(render(AdminPage, props), /Вход в админ-панель/);
  for (const flag of ['false', '1', 'TRUE', 'true']) {
    storage.set('adminAuth', flag);
    assert.match(render(AdminPage, props), flag === 'true' ? /Админ-панель/ : /Вход в админ-панель/);
  }
});

test('changing preview category resets pagination, selecting it again keeps the page', () => {
  storage.set('adminAuth', 'true');
  const banners = Array.from({ length: BANNERS_PER_PAGE + 1 }, (_, i) =>
    ({ ...props.banners[0], id: String(i), category: 'Зал' }));
  const goToSecond = tree => find(tree, p => p.onPageChange).onPageChange(2);
  const select = index => tree => find(tree, p => p.className === 'banner-category-tabs')
    .children.flat()[index].props.onClick();
  const page = (...steps) => render(AdminPage, { ...props, banners }, ...steps);
  assert.match(page(goToSecond, select(1)), /1 \/ 2/);
  assert.match(page(select(1), goToSecond, select(1)), /2 \/ 2/);
  assert.match(page(select(1), goToSecond, select(0)), /1 \/ 2/);
});

test('banner and category writes keep document IDs and form flags out of the payload', async () => {
  let pending;
  const save = tree => { pending = find(tree, p => p.children === 'Сохранить').onClick(); };
  render(BannersTab, props, tree => find(tree, p => p.title === 'Редактировать').onClick(), save);
  await pending;
  render(BannersTab, props, tree => { pending = find(tree, p => p.title === 'Копировать').onClick(); });
  await pending;
  render(CategoriesTab, props,
    tree => find(tree, p => p.className === 'category-admin-actions').children[1].props.onClick(), save);
  await pending;
  render(CategoriesTab, props,
    tree => find(tree, p => p.className === 'btn btn-success').onClick(),
    tree => find(tree, p => p.placeholder).onChange({ target: { value: 'Сцена' } }), save);
  await pending;
  assert.deepEqual(writes, [
    ['update', 'banners/b', { title: 'Плакат', imageUrl: '/image.webp', active: true }],
    ['add', 'banners', { title: 'Плакат (копия)', imageUrl: '/image.webp', active: true, order: 1 }],
    ['update', 'bannerCategories/c', { name: 'Зал' }],
    ['add', 'bannerCategories', { name: 'Сцена', imageUrl: '', order: 1 }],
  ]);
});

test('cached catalog data including empty lists renders before any network response', () => {
  function Status() {
    const { loading, banners, bannerCategories } = useFirestoreData();
    return loading ? 'loading' : `${banners.length}/${bannerCategories.length}`;
  }
  const status = () => renderToStaticMarkup(createElement(Status));
  assert.equal(status(), 'loading');
  storage.set('categories', '[]');
  assert.equal(status(), '0/0');
  storage.clear();
  storage.set('banners', JSON.stringify(props.banners));
  assert.equal(status(), '1/0');
  storage.set('cacheTime', '0');
  assert.equal(status(), 'loading');
  storage.clear();
  storage.set('banners', 'invalid');
  assert.equal(status(), 'loading');
});

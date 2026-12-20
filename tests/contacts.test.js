import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Load the real JSX without a network listener or a Firebase project.
const vite = await createServer({
  configFile: false,
  envFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  esbuild: { jsx: 'automatic' },
});
after(() => vite.close());

const { default: Footer } = await vite.ssrLoadModule('/src/components/Footer.jsx');
const { default: ContactButtons } = await vite.ssrLoadModule('/src/components/ContactButtons.jsx');
const { defaultCompanyInfo } = await vite.ssrLoadModule('/src/lib/constants.js');
const render = (component, info) =>
  renderToStaticMarkup(createElement(component, { companyInfo: { ...defaultCompanyInfo, ...info } }));

test('the template and form hints contain no prefilled contacts', () => {
  for (const key of ['address', 'phone', 'workHours', 'telegram', 'whatsapp', 'max']) {
    assert.ok(defaultCompanyInfo[key] === '', key);
  }
  const form = readFileSync(new URL('../src/admin/CompanyTab.jsx', import.meta.url), 'utf8');
  assert.ok(!/placeholder="[^"]*(?:https?:|@|\d{3})/.test(form));
});

test('empty fields leave neither contact headings nor links', () => {
  for (const info of [{}, { phone: '+ ( )', address: ' ', workHours: null, telegram: '  ' }]) {
    assert.doesNotMatch(render(Footer, info), /Контакты|Мессенджеры|href=/);
    assert.doesNotMatch(render(ContactButtons, info), /href=/);
  }
});

test('address and messenger can be supplied independently', () => {
  const address = render(Footer, { address: 'Зал А' });
  assert.match(address, /Зал А/);
  assert.doesNotMatch(address, /Мессенджеры|href=/);
  const messenger = { telegram: ' https://example.org/chat ' };
  assert.doesNotMatch(render(Footer, messenger), /Контакты/);
  for (const component of [Footer, ContactButtons]) {
    assert.ok(render(component, messenger).includes('href="https://example.org/chat"'));
  }
});

test('both components expose the configured phone and all three messengers', () => {
  const info = { phone: '00 (00) 00', workHours: 'По записи' };
  for (const key of ['telegram', 'whatsapp', 'max']) info[key] = `https://example.org/${key}`;
  for (const component of [Footer, ContactButtons]) {
    const html = render(component, info);
    assert.equal(html.match(/href=/g)?.length, 4);
    assert.ok(html.includes('href="tel:000000"'));
    for (const key of ['telegram', 'whatsapp', 'max']) {
      assert.ok(html.includes(`href="${info[key]}"`));
    }
  }
  assert.match(render(Footer, info), /По записи/);
});

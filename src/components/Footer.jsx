import { MapPin, Phone, Clock, Send, MessageCircle } from 'lucide-react';
import { getCompanyContacts } from '../lib/utils';

export default function Footer({ companyInfo }) {
  const { address, phone, phoneHref, workHours, telegram, whatsapp, max } = getCompanyContacts(companyInfo);
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>{companyInfo.name}</h3>
          <p>{companyInfo.description}</p>
        </div>
        {(address || phoneHref || workHours) && (
          <div className="footer-section">
            <h3>Контакты</h3>
            {address && <p><MapPin size={16} /> {address}</p>}
            {phoneHref && (
              <p><Phone size={16} />
                <a href={phoneHref}>{phone}</a>
              </p>
            )}
            {workHours && <p><Clock size={16} /> {workHours}</p>}
          </div>
        )}
        {(telegram || whatsapp || max) && (
          <div className="footer-section">
            <h3>Мессенджеры</h3>
            {telegram && (
              <p><Send size={16} />
                <a href={telegram} target="_blank" rel="noopener noreferrer">Telegram</a>
              </p>
            )}
            {whatsapp && (
              <p><MessageCircle size={16} />
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              </p>
            )}
            {max && (
              <p><MessageCircle size={16} />
                <a href={max} target="_blank" rel="noopener noreferrer">Max</a>
              </p>
            )}
          </div>
        )}
      </div>
      <div className="footer-bottom">
        &copy; {new Date().getFullYear()} {companyInfo.name}. Все права защищены.
      </div>
    </footer>
  );
}

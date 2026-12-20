import { useState, useEffect } from 'react';
import { Phone, MessageCircle, Send, ChevronUp } from 'lucide-react';
import { getCompanyContacts } from '../lib/utils';

export default function ContactButtons({ companyInfo }) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { phoneHref, whatsapp, telegram, max } = getCompanyContacts(companyInfo);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="contact-buttons">
      {showScrollTop && (
        <button className="contact-btn scroll-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <ChevronUp size={24} />
        </button>
      )}
      {phoneHref && (
        <a href={phoneHref} className="contact-btn phone">
          <Phone size={24} />
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer"
          className="contact-btn whatsapp"><MessageCircle size={24} /></a>
      )}
      {telegram && (
        <a href={telegram} target="_blank" rel="noopener noreferrer"
          className="contact-btn telegram"><Send size={24} /></a>
      )}
      {max && (
        <a href={max} target="_blank" rel="noopener noreferrer"
          className="contact-btn max"><MessageCircle size={24} /></a>
      )}
    </div>
  );
}

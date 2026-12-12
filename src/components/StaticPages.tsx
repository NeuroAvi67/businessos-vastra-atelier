import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { Locale, Order } from '../types';
import { SEED_CAMPAIGN_IMAGE } from '../data/seedCatalog';
import { buildWhatsAppUrl, formatINR, formatLocaleDate } from '../lib/commerce';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

export function AboutView({ locale }: { locale: Locale }) {
  return (
    <main className="max-w-5xl mx-auto px-4 md:px-10 py-12 space-y-10">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.18em] text-[#5E5C56]">Vastra Atelier</p>
        <h1 className="font-editorial text-3xl md:text-5xl font-normal">{t(locale, 'aboutTitle')}</h1>
      </div>
      <div className="aspect-[16/9] border border-[#E5E3DC] overflow-hidden bg-[#EFECE5]">
        <MediaImage src={SEED_CAMPAIGN_IMAGE} alt="Vastra Atelier Craft" className="w-full h-full object-cover" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-[#E5E3DC] pt-8">
        <div className="space-y-2">
          <h2 className="font-editorial text-xl">01. Provenance</h2>
          <p className="text-sm text-[#5E5C56] leading-relaxed">
            Direct partnerships with weaver collectives in Bhagalpur, Chanderi, and Coimbatore ensure fair loom wages and unbleached natural yarns.
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="font-editorial text-xl">02. Architectural Cut</h2>
          <p className="text-sm text-[#5E5C56] leading-relaxed">
            Every pattern is drafted in-house for generous drape, breathable seam allowances, and quiet longevity across seasons.
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="font-editorial text-xl">03. Small Editions</h2>
          <p className="text-sm text-[#5E5C56] leading-relaxed">
            We produce strictly in tracked studio batches rather than speculative overproduction, keeping every variant traceable.
          </p>
        </div>
      </div>
    </main>
  );
}

export function ContactView({
  locale,
  whatsappNumber,
  contactEmail,
  onSubmitEnquiry,
}: {
  locale: Locale;
  whatsappNumber: string;
  contactEmail?: string;
  onSubmitEnquiry: (name: string, phone: string, message: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return;
    await onSubmitEnquiry(name.trim(), phone.trim(), message.trim());
    setSent(true);
    setMessage('');
  };

  return (
    <main className="max-w-5xl mx-auto px-4 md:px-10 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
      <div className="md:col-span-5 space-y-5">
        <h1 className="font-editorial text-3xl">{t(locale, 'contactTitle')}</h1>
        <p className="text-sm text-[#5E5C56] leading-relaxed">
          Private styling appointments, bespoke sizing enquiries, and order concierge support Monday to Saturday, 10:00–19:00 IST.
        </p>
        <div className="space-y-2 text-sm">
          <p>Atelier: Kala Ghoda, Fort, Mumbai 400001</p>
          <p>Email: {contactEmail || 'concierge@vastraatelier.in'}</p>
          <p className="font-mono">+{whatsappNumber}</p>
        </div>
        <a
          href={buildWhatsAppUrl(whatsappNumber, 'Hello Vastra Atelier Concierge, I have a styling enquiry.')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>{t(locale, 'enquireWhatsApp')}</span>
        </a>
      </div>

      <form onSubmit={handleSubmit} className="md:col-span-7 border border-[#E5E3DC] bg-white p-6 md:p-8 space-y-4">
        <h2 className="font-editorial text-2xl">Direct Message</h2>
        <div>
          <label htmlFor="contact-name" className="block text-xs font-medium mb-1">Full Name</label>
          <input id="contact-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        </div>
        <div>
          <label htmlFor="contact-phone" className="block text-xs font-medium mb-1">Phone / WhatsApp</label>
          <input id="contact-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        </div>
        <div>
          <label htmlFor="contact-msg" className="block text-xs font-medium mb-1">Enquiry</label>
          <textarea id="contact-msg" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        </div>
        {sent && <p className="text-xs text-[#16A34A]">Your enquiry has been logged with our concierge team.</p>}
        <button type="submit" className="px-6 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
          {t(locale, 'sendEnquiry')}
        </button>
      </form>
    </main>
  );
}

export function OrderTrackingView({
  orders,
  locale,
}: {
  orders: Order[];
  locale: Locale;
}) {
  const [queryCode, setQueryCode] = useState('');
  const matched = orders.find(
    (o) =>
      o.orderNumber.toLowerCase() === queryCode.trim().toLowerCase() ||
      (o.trackingCode && o.trackingCode.toLowerCase() === queryCode.trim().toLowerCase())
  );

  const steps: Order['orderStatus'][] = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-10 py-12 space-y-8 min-h-[70vh]">
      <div className="space-y-2">
        <h1 className="font-editorial text-3xl">{t(locale, 'trackOrder')}</h1>
        <p className="text-sm text-[#5E5C56]">
          Enter your Vastra Atelier order number (e.g. VA-261212-...) while signed in to view live dispatch status.
        </p>
      </div>

      <div className="flex gap-3">
        <label htmlFor="track-input" className="sr-only">Order Number</label>
        <input
          id="track-input"
          value={queryCode}
          onChange={(e) => setQueryCode(e.target.value)}
          placeholder="Enter Order # or Tracking Code"
          className="flex-1 px-4 py-2.5 text-sm border border-[#E5E3DC] bg-white font-mono"
        />
      </div>

      {matched ? (
        <div className="border border-[#E5E3DC] bg-white p-6 space-y-6">
          <div className="flex justify-between items-center border-b border-[#EFECE5] pb-4">
            <div>
              <p className="font-mono text-base font-medium">{matched.orderNumber}</p>
              <p className="text-xs text-[#5E5C56]">{formatLocaleDate(matched.createdAt, locale)}</p>
            </div>
            <p className="font-semibold tabular-nums">{formatINR(matched.totalInr, locale)}</p>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {steps.map((st, idx) => {
              const activeIdx = steps.indexOf(matched.orderStatus);
              const reached = activeIdx >= idx;
              return (
                <div key={st} className="space-y-1.5">
                  <div className={`h-1.5 ${reached ? 'bg-[#141413]' : 'bg-[#E5E3DC]'}`} />
                  <p className={`text-[11px] capitalize ${reached ? 'text-[#141413] font-medium' : 'text-[#5E5C56]'}`}>
                    {st}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : queryCode.trim() ? (
        <p className="text-sm text-[#5E5C56] border border-[#E5E3DC] bg-white p-6">
          No matching order found in your signed-in account.
        </p>
      ) : null}
    </main>
  );
}

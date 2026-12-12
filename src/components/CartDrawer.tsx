import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import type { CartItem, Locale, Product } from '../types';
import { buildWhatsAppUrl, formatCartEnquiryMessage, formatINR } from '../lib/commerce';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  locale: Locale;
  whatsappNumber: string;
  onClose: () => void;
  onUpdateQty: (variantSku: string, delta: number) => void;
  onRemoveItem: (variantSku: string) => void;
  onProceedCheckout: () => void;
  onLogWhatsAppCartEnquiry: (message: string) => void;
}

export function CartDrawer({
  open,
  items,
  products,
  locale,
  whatsappNumber,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedCheckout,
  onLogWhatsAppCartEnquiry,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const whatsappMsg = formatCartEnquiryMessage(items, subtotal, locale);
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMsg);

  const handleWhatsAppCart = () => {
    onLogWhatsAppCartEnquiry(whatsappMsg);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label={t(locale, 'bagTitle')}>
      <div className="w-full max-w-md bg-[#FAF9F6] text-[#141413] h-full flex flex-col border-l border-[#E5E3DC]">
        <div className="px-6 py-5 border-b border-[#E5E3DC] bg-white flex items-center justify-between">
          <h2 className="font-editorial text-xl">
            {t(locale, 'bagTitle')} ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-1.5 text-[#5E5C56] hover:text-[#141413]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <p className="text-sm text-[#5E5C56]">{t(locale, 'bagEmpty')}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide"
              >
                {t(locale, 'continueShopping')}
              </button>
            </div>
          ) : (
            items.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              const variant = product?.variants.find((v) => v.sku === item.variantSku);
              const maxStock = variant?.stock ?? item.quantity;

              return (
                <div key={item.variantSku} className="border border-[#E5E3DC] bg-white p-4 flex gap-4">
                  <div className="w-20 aspect-[4/3] bg-[#EFECE5] shrink-0 overflow-hidden">
                    <MediaImage src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#141413] truncate">{item.productName}</p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.variantSku)}
                        aria-label={`Remove ${item.productName}`}
                        className="text-[#5E5C56] hover:text-[#141413]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#5E5C56]">
                      {item.size} · {item.color} · <span className="font-mono">{item.variantSku}</span>
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#E5E3DC]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.productName}`}
                          onClick={() => onUpdateQty(item.variantSku, -1)}
                          className="p-1.5 hover:bg-[#EFECE5]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.productName}`}
                          disabled={item.quantity >= maxStock}
                          onClick={() => onUpdateQty(item.variantSku, 1)}
                          className="p-1.5 hover:bg-[#EFECE5] disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {formatINR(item.unitPriceInr * item.quantity, locale)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E5E3DC] bg-white p-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5E5C56]">{t(locale, 'subtotal')}</span>
              <span className="font-semibold tabular-nums">{formatINR(subtotal, locale)}</span>
            </div>
            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full py-3 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#2A2A28]"
            >
              {t(locale, 'proceedCheckout')}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleWhatsAppCart}
              className="w-full py-2.5 border border-[#E5E3DC] text-xs font-medium text-[#141413] hover:border-[#141413] inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(locale, 'orderViaWhatsApp')}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

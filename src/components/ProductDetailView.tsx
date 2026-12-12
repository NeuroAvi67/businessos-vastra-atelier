import { ArrowLeft, Heart, MessageCircle, Minus, Plus, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, Locale, Product, Review } from '../types';
import {
  buildWhatsAppUrl,
  checkVariantAvailability,
  formatINR,
  formatLocaleDate,
  formatProductEnquiryMessage,
  getEffectiveProductPrice,
} from '../lib/commerce';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

interface ProductDetailViewProps {
  product: Product;
  categories: Category[];
  reviews: Review[];
  locale: Locale;
  whatsappNumber: string;
  isWishlisted: boolean;
  isSignedIn: boolean;
  existingCartQtyForSku: (sku: string) => number;
  onBack: () => void;
  onAddToCart: (product: Product, variantSku: string, quantity: number) => string | null;
  onToggleWishlist: (productId: string) => void;
  onLogWhatsAppEnquiry: (product: Product, variantSummary: string, message: string) => void;
  onSubmitReview: (productId: string, rating: number, comment: string, city: string) => Promise<void>;
  onReportReview: (reviewId: string) => Promise<void>;
}

export function ProductDetailView({
  product,
  categories,
  reviews,
  locale,
  whatsappNumber,
  isWishlisted,
  isSignedIn,
  existingCartQtyForSku,
  onBack,
  onAddToCart,
  onToggleWishlist,
  onLogWhatsAppEnquiry,
  onSubmitReview,
  onReportReview,
}: ProductDetailViewProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantSku, setSelectedVariantSku] = useState(
    product.variants.find((v) => v.stock > 0)?.sku ?? product.variants[0]?.sku ?? ''
  );
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewCity, setReviewCity] = useState('');
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const activeVariant =
    product.variants.find((v) => v.sku === selectedVariantSku) ?? product.variants[0];
  const unitPrice = getEffectiveProductPrice(product, activeVariant?.sku);
  const hasDiscount = unitPrice < product.priceInr;
  const cat = categories.find((c) => c.id === product.categoryId);

  const productReviews = useMemo(
    () => reviews.filter((r) => r.productId === product.id && r.moderationStatus === 'approved'),
    [reviews, product.id]
  );

  const handleAdd = () => {
    if (!activeVariant) return;
    const existingQty = existingCartQtyForSku(activeVariant.sku);
    const check = checkVariantAvailability(product, activeVariant.sku, quantity, existingQty);
    if (!check.available) {
      setFeedback(check.reason ?? 'Unavailable');
      return;
    }
    const err = onAddToCart(product, activeVariant.sku, quantity);
    setFeedback(err ?? `Added ${quantity} to your shopping bag.`);
  };

  const whatsappMsg = formatProductEnquiryMessage(product, activeVariant?.sku ?? product.sku, locale);
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMsg);

  const handleLogWhatsApp = () => {
    onLogWhatsAppEnquiry(
      product,
      `${activeVariant?.size ?? ''} / ${activeVariant?.color ?? ''} (${activeVariant?.sku ?? product.sku})`,
      whatsappMsg
    );
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setReviewNotice('Please sign in under Account to submit a review.');
      return;
    }
    if (reviewComment.trim().length < 5) {
      setReviewNotice('Please write at least a brief sentence for your review.');
      return;
    }
    await onSubmitReview(product.id, reviewRating, reviewComment.trim(), reviewCity.trim());
    setReviewComment('');
    setReviewCity('');
    setReviewNotice('Review submitted for atelier moderation.');
  };

  const stockStatusLabel = !activeVariant || activeVariant.stock <= 0
    ? t(locale, 'outOfStock')
    : activeVariant.stock <= 4
    ? `${t(locale, 'lowStock')} (${activeVariant.stock})`
    : `${t(locale, 'inStock')} (${activeVariant.stock})`;

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-10 py-8 space-y-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#5E5C56] hover:text-[#141413]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t(locale, 'navShop')}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery Left */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] border border-[#E5E3DC] bg-[#EFECE5] overflow-hidden">
            <MediaImage
              src={product.images[selectedImageIdx] ?? product.images[0]}
              alt={product.nameEn}
              fallbackTitle={product.nameEn}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-24 aspect-[4/3] border overflow-hidden ${
                    selectedImageIdx === idx ? 'border-[#141413]' : 'border-[#E5E3DC] opacity-70 hover:opacity-100'
                  }`}
                >
                  <MediaImage src={img} alt={`${product.nameEn} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 md:p-8 space-y-6 lg:sticky lg:top-24">
          <div className="space-y-2 border-b border-[#EFECE5] pb-5">
            <div className="flex items-center gap-2 text-xs text-[#5E5C56]">
              <span>{cat ? (locale === 'hi' ? cat.nameHi : cat.nameEn) : ''}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{activeVariant?.sku ?? product.sku}</span>
            </div>
            <h1 className="font-editorial text-2xl md:text-3xl leading-snug text-[#141413]">
              {locale === 'hi' ? product.nameHi : product.nameEn}
            </h1>
            <div className="flex items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-xl font-semibold text-[#141413]">
                {formatINR(unitPrice, locale)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-[#5E5C56] line-through">
                  {formatINR(product.priceInr, locale)}
                </span>
              )}
              <span className="text-xs text-[#5E5C56] ml-auto">{stockStatusLabel}</span>
            </div>
          </div>

          <p className="text-sm text-[#5E5C56] leading-relaxed">
            {locale === 'hi' ? product.descriptionHi || product.descriptionEn : product.descriptionEn}
          </p>

          {/* Variant Selector */}
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#141413] block">
                {locale === 'hi' ? 'आकार व रंग चुनें' : 'Select Size & Shade'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {product.variants.map((variant) => {
                  const selected = variant.sku === activeVariant?.sku;
                  const out = variant.stock <= 0;
                  return (
                    <button
                      key={variant.sku}
                      type="button"
                      onClick={() => {
                        setSelectedVariantSku(variant.sku);
                        setQuantity(1);
                        setFeedback(null);
                      }}
                      className={`px-3 py-2.5 text-left border text-xs flex items-center justify-between transition-colors ${
                        selected
                          ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                          : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                      } ${out ? 'opacity-50' : ''}`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 border border-black/20 inline-block shrink-0"
                          style={{ backgroundColor: variant.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{variant.size} · {variant.color}</span>
                      </span>
                      <span className="tabular-nums text-[11px] opacity-80">
                        {out ? '0' : variant.stock}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Stepper */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#141413]">{t(locale, 'quantity')}</span>
              <div className="inline-flex items-center border border-[#E5E3DC]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 hover:bg-[#EFECE5]"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQuantity((q) => Math.min(activeVariant?.stock || 1, q + 1))
                  }
                  className="p-2.5 hover:bg-[#EFECE5]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {feedback && (
            <p className="text-xs text-[#141413] bg-[#FAF9F6] border border-[#E5E3DC] px-3 py-2">
              {feedback}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAdd}
              className="w-full py-3.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#2A2A28] disabled:opacity-40 transition-colors"
            >
              {!activeVariant || activeVariant.stock <= 0
                ? t(locale, 'outOfStock')
                : t(locale, 'addToBag')}
            </button>

            <div className="grid grid-cols-2 gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleLogWhatsApp}
                className="py-3 px-3 border border-[#E5E3DC] bg-white text-xs font-medium text-[#141413] hover:border-[#141413] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="truncate">{t(locale, 'enquireWhatsApp')}</span>
              </a>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className="py-3 px-3 border border-[#E5E3DC] bg-white text-xs font-medium text-[#141413] hover:border-[#141413] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#141413]' : ''}`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {isWishlisted ? t(locale, 'savedWishlist') : t(locale, 'saveWishlist')}
                </span>
              </button>
            </div>
          </div>

          {/* Fabric & Care */}
          <div className="border-t border-[#EFECE5] pt-5 space-y-2.5 text-xs">
            <h2 className="font-medium text-[#141413] uppercase tracking-[0.12em]">
              {t(locale, 'fabricAndCare')}
            </h2>
            <p className="text-[#5E5C56]">
              <span className="text-[#141413] font-medium">{t(locale, 'fabricLabel')}: </span>
              {product.fabric}
            </p>
            <p className="text-[#5E5C56]">
              <span className="text-[#141413] font-medium">{t(locale, 'careLabel')}: </span>
              {product.careInstructions}
            </p>
            {product.tags.length > 0 && (
              <p className="text-[#5E5C56]">
                {product.tags.join(' · ')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Product Reviews & Submission */}
      <section className="border-t border-[#E5E3DC] pt-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-editorial text-2xl">
            {t(locale, 'reviewsHeading')} ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-[#5E5C56]">No approved reviews for this garment yet.</p>
          ) : (
            <div className="space-y-4">
              {productReviews.map((rev) => (
                <article key={rev.id} className="border border-[#E5E3DC] bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onReportReview(rev.id)}
                      className="text-xs text-[#5E5C56] hover:text-[#141413] underline"
                    >
                      {t(locale, 'reportReview')}
                    </button>
                  </div>
                  <p className="text-sm text-[#141413]">{rev.comment}</p>
                  <div className="text-xs text-[#5E5C56] flex items-center gap-2">
                    <span className="font-medium text-[#141413]">{rev.authorName}</span>
                    {rev.authorCity && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{rev.authorCity}</span>
                      </>
                    )}
                    {rev.verifiedPurchase && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t(locale, 'verifiedBuyer')}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatLocaleDate(rev.createdAt, locale)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleReviewSubmit} className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4 h-fit">
          <h3 className="font-editorial text-xl">{t(locale, 'writeReview')}</h3>
          <div>
            <label htmlFor="review-rating" className="block text-xs font-medium mb-1">
              Rating
            </label>
            <select
              id="review-rating"
              value={reviewRating}
              onChange={(e) => setReviewRating(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
            >
              <option value={5}>5 — Exceptional</option>
              <option value={4}>4 — Very Good</option>
              <option value={3}>3 — Satisfactory</option>
              <option value={2}>2 — Fair</option>
              <option value={1}>1 — Needs Improvement</option>
            </select>
          </div>
          <div>
            <label htmlFor="review-city" className="block text-xs font-medium mb-1">
              City (Optional)
            </label>
            <input
              id="review-city"
              type="text"
              value={reviewCity}
              onChange={(e) => setReviewCity(e.target.value)}
              placeholder="e.g. Mumbai"
              className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
            />
          </div>
          <div>
            <label htmlFor="review-comment" className="block text-xs font-medium mb-1">
              Your Impression
            </label>
            <textarea
              id="review-comment"
              rows={3}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share fit, fabric feel, and tailoring notes..."
              className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
            />
          </div>
          {reviewNotice && <p className="text-xs text-[#5E5C56]">{reviewNotice}</p>}
          <button
            type="submit"
            className="w-full py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide hover:bg-[#2A2A28]"
          >
            {t(locale, 'submitReview')}
          </button>
        </form>
      </section>
    </main>
  );
}

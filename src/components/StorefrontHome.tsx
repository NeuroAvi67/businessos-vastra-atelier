import { ArrowRight, Star } from 'lucide-react';
import { useState } from 'react';
import type {
  Category,
  Collection,
  Locale,
  Product,
  Review,
  WebsiteSetting,
} from '../types';
import { SEED_CAMPAIGN_IMAGE, SEED_HERO_IMAGE } from '../data/seedCatalog';
import { formatINR, getEffectiveProductPrice } from '../lib/commerce';
import { t } from '../lib/i18n';
import type { ActiveRoute } from './StorefrontHeader';
import { MediaImage } from './MediaImage';

interface StorefrontHomeProps {
  settings: WebsiteSetting;
  locale: Locale;
  products: Product[];
  categories: Category[];
  collections: Collection[];
  reviews: Review[];
  onOpenProduct: (product: Product) => void;
  onNavigate: (route: ActiveRoute) => void;
  onFilterCollection: (collectionId: string) => void;
}

export function StorefrontHome({
  settings,
  locale,
  products,
  categories,
  collections,
  reviews,
  onOpenProduct,
  onNavigate,
  onFilterCollection,
}: StorefrontHomeProps) {
  const [showcaseTab, setShowcaseTab] = useState<'new' | 'best'>('new');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const publishedProducts = products.filter((p) => p.status === 'published');
  const showcaseProducts =
    showcaseTab === 'new'
      ? publishedProducts.filter((p) => p.newArrival).slice(0, 6)
      : publishedProducts.filter((p) => p.bestSeller).slice(0, 6);

  const displayList = showcaseProducts.length > 0 ? showcaseProducts : publishedProducts.slice(0, 3);
  const approvedReviews = reviews.filter((r) => r.moderationStatus === 'approved').slice(0, 3);

  const heroTitle = locale === 'hi' ? settings.heroHeadlineHi : settings.heroHeadlineEn;
  const heroSubtitle =
    locale === 'hi'
      ? settings.heroSubheadlineHi || ''
      : settings.heroSubheadlineEn || '';

  const categoryName = (categoryId: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return '';
    return locale === 'hi' ? cat.nameHi : cat.nameEn;
  };

  const gridColsClass =
    settings.gridColumns === 2
      ? 'md:grid-cols-2'
      : settings.gridColumns === 4
      ? 'md:grid-cols-2 lg:grid-cols-4'
      : 'md:grid-cols-2 lg:grid-cols-3';

  return (
    <main className="bg-[#FAF9F6] text-[#141413]">
      {/* 1. Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 md:px-10 pt-8 pb-14">
        <div className="relative overflow-hidden border border-[#E5E3DC] bg-[#141413]">
          <div className="aspect-[4/5] sm:aspect-[16/9] min-h-[420px] max-h-[580px] w-full">
            <MediaImage
              src={settings.heroImageUrl || SEED_HERO_IMAGE}
              alt={heroTitle}
              fallbackTitle={settings.brandName}
              className="w-full h-full object-cover object-top sm:object-center opacity-90"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#141413]/90 via-[#141413]/45 to-[#141413]/10 flex items-end">
            <div className="p-6 md:p-12 max-w-3xl space-y-3 md:space-y-4 text-[#FAF9F6]">
              <h1 className="font-editorial text-[1.75rem] sm:text-4xl md:text-5xl leading-[1.12] font-normal">
                {heroTitle}
              </h1>
              {heroSubtitle && (
                <p className="text-sm md:text-base text-[#E5E3DC] max-w-2xl leading-relaxed">
                  {heroSubtitle}
                </p>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('catalogue')}
                  className="inline-flex items-center gap-3 px-6 py-3 bg-[#FAF9F6] text-[#141413] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#EFECE5] transition-colors whitespace-nowrap"
                >
                  <span>{t(locale, 'exploreCollection')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collections */}
      <section id="collections-section" className="max-w-7xl mx-auto px-4 md:px-10 py-14 border-t border-[#E5E3DC]">
        <div className="flex items-end justify-between gap-4 mb-8">
          <h2 className="font-editorial text-2xl md:text-3xl font-normal">
            {t(locale, 'featuredCollections')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('catalogue')}
            className="text-xs uppercase tracking-[0.16em] text-[#5E5C56] hover:text-[#141413] underline underline-offset-4 whitespace-nowrap"
          >
            {t(locale, 'viewCatalogue')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {collections.slice(0, 3).map((colItem) => (
            <button
              key={colItem.id}
              type="button"
              onClick={() => onFilterCollection(colItem.id)}
              className="group text-left border border-[#E5E3DC] bg-white hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#EFECE5]">
                <MediaImage
                  src={colItem.imageUrl}
                  alt={locale === 'hi' ? colItem.titleHi : colItem.titleEn}
                  fallbackTitle={colItem.titleEn}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <h3 className="font-editorial text-lg text-[#141413]">
                  {locale === 'hi' ? colItem.titleHi : colItem.titleEn}
                </h3>
                <p className="text-xs text-[#5E5C56] line-clamp-2">
                  {locale === 'hi' ? colItem.subtitleHi : colItem.subtitleEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. New Arrivals & Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 md:px-10 py-14 border-t border-[#E5E3DC]">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="inline-flex border border-[#E5E3DC] bg-white p-1" role="tablist" aria-label="Product showcase">
            <button
              type="button"
              role="tab"
              aria-selected={showcaseTab === 'new'}
              onClick={() => setShowcaseTab('new')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                showcaseTab === 'new'
                  ? 'bg-[#141413] text-[#FAF9F6]'
                  : 'text-[#5E5C56] hover:text-[#141413]'
              }`}
            >
              {t(locale, 'newArrivals')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={showcaseTab === 'best'}
              onClick={() => setShowcaseTab('best')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                showcaseTab === 'best'
                  ? 'bg-[#141413] text-[#FAF9F6]'
                  : 'text-[#5E5C56] hover:text-[#141413]'
              }`}
            >
              {t(locale, 'bestSellers')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('catalogue')}
            className="text-xs uppercase tracking-[0.16em] text-[#5E5C56] hover:text-[#141413] underline underline-offset-4 whitespace-nowrap"
          >
            {t(locale, 'allPieces')}
          </button>
        </div>

        <div className={`grid grid-cols-1 ${gridColsClass} gap-6 md:gap-8`}>
          {displayList.map((product) => {
            const effective = getEffectiveProductPrice(product);
            const hasDiscount = effective < product.priceInr;
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onOpenProduct(product)}
                className="group text-left border border-[#E5E3DC] bg-white hover:-translate-y-0.5 transition-transform duration-200 flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFECE5]">
                  <MediaImage
                    src={product.images[0]}
                    alt={locale === 'hi' ? product.nameHi : product.nameEn}
                    fallbackTitle={product.nameEn}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-3 w-full">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#5E5C56]">
                      <span>{categoryName(product.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px]">{product.sku}</span>
                    </div>
                    <h3 className="font-editorial text-lg text-[#141413] leading-snug">
                      {locale === 'hi' ? product.nameHi : product.nameEn}
                    </h3>
                  </div>
                  <div className="flex items-baseline gap-2.5 tabular-nums pt-1">
                    <span className="text-sm font-semibold text-[#141413]">
                      {formatINR(effective, locale)}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-[#5E5C56] line-through">
                        {formatINR(product.priceInr, locale)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Seasonal Campaign & Brand Story */}
      <section className="max-w-7xl mx-auto px-4 md:px-10 py-14 border-t border-[#E5E3DC]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 border border-[#E5E3DC] overflow-hidden bg-[#EFECE5]">
            <MediaImage
              src={SEED_CAMPAIGN_IMAGE}
              alt={t(locale, 'seasonalTitle')}
              fallbackTitle={t(locale, 'seasonalTitle')}
              className="w-full h-full min-h-[320px] object-cover"
            />
          </div>
          <div className="lg:col-span-5 border border-[#E5E3DC] bg-white p-8 md:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#5E5C56]">
                {t(locale, 'seasonalCampaign')}
              </p>
              <h2 className="font-editorial text-2xl md:text-3xl leading-snug">
                {t(locale, 'seasonalTitle')}
              </h2>
              <p className="text-sm text-[#5E5C56] leading-relaxed">
                {t(locale, 'seasonalBody')}
              </p>
            </div>
            <div className="border-t border-[#E5E3DC] pt-6 space-y-3">
              <h3 className="font-editorial text-xl">{t(locale, 'brandStoryTitle')}</h3>
              <p className="text-sm text-[#5E5C56] leading-relaxed">
                {t(locale, 'brandStoryBody')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[#141413] underline underline-offset-4 pt-1"
              >
                <span>{t(locale, 'aboutTitle')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Customer Reviews */}
      <section className="max-w-7xl mx-auto px-4 md:px-10 py-14 border-t border-[#E5E3DC]">
        <h2 className="font-editorial text-2xl md:text-3xl mb-8">{t(locale, 'customerReviews')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {approvedReviews.map((rev) => (
            <article key={rev.id} className="border border-[#E5E3DC] bg-white p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-[#141413]" aria-label={`${rev.rating} out of 5 stars`}>
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  ))}
                </div>
                <p className="text-sm text-[#141413] leading-relaxed">“{rev.comment}”</p>
              </div>
              <div className="text-xs text-[#5E5C56] flex items-center gap-2 border-t border-[#EFECE5] pt-4">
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
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. Newsletter */}
      <section className="max-w-7xl mx-auto px-4 md:px-10 py-14 border-t border-[#E5E3DC]">
        <div className="border border-[#E5E3DC] bg-white p-8 md:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-lg space-y-2">
            <h2 className="font-editorial text-2xl">{t(locale, 'newsletterTitle')}</h2>
            <p className="text-sm text-[#5E5C56]">{t(locale, 'newsletterSubtitle')}</p>
          </div>
          {subscribed ? (
            <p className="text-sm font-medium text-[#141413]">{t(locale, 'subscribedSuccess')}</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newsletterEmail.trim()) setSubscribed(true);
              }}
              className="flex flex-col sm:flex-row gap-3 w-full md:w-auto"
            >
              <label htmlFor="newsletter-email" className="sr-only">
                {t(locale, 'newsletterPlaceholder')}
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={t(locale, 'newsletterPlaceholder')}
                className="px-4 py-2.5 text-sm border border-[#E5E3DC] bg-[#FAF9F6] min-w-[260px] focus:outline-none focus:border-[#141413]"
              />
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide hover:bg-[#2A2A28] transition-colors whitespace-nowrap"
              >
                {t(locale, 'subscribe')}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* 7. Editorial Footer */}
      <footer className="border-t border-[#E5E3DC] bg-white">
        <div className="max-w-7xl mx-auto px-4 md:px-10 py-12 flex flex-col md:flex-row justify-between gap-8">
          <div className="space-y-2 max-w-md">
            <p className="font-editorial text-lg tracking-[0.14em] uppercase">{settings.brandName}</p>
            <p className="text-xs text-[#5E5C56]">
              {locale === 'hi' ? settings.footerTaglineHi : settings.footerTaglineEn}
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-[#5E5C56]">
            <button type="button" onClick={() => onNavigate('catalogue')} className="hover:text-[#141413]">
              {t(locale, 'navShop')}
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#141413]">
              {t(locale, 'navStory')}
            </button>
            <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#141413]">
              {t(locale, 'navContact')}
            </button>
            <button type="button" onClick={() => onNavigate('tracking')} className="hover:text-[#141413]">
              {t(locale, 'trackOrder')}
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#141413]">
              {t(locale, 'navAdmin')}
            </button>
          </div>
        </div>
        <div className="border-t border-[#EFECE5] px-4 md:px-10 py-4 text-center text-xs text-[#5E5C56]">
          {t(locale, 'footerRights')}
        </div>
      </footer>
    </main>
  );
}

import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, Collection, Locale, Product } from '../types';
import { formatINR, getEffectiveProductPrice, getTotalProductStock } from '../lib/commerce';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

interface CatalogueViewProps {
  locale: Locale;
  products: Product[];
  categories: Category[];
  collections: Collection[];
  initialCollectionId?: string;
  onClearCollectionFilter: () => void;
  onOpenProduct: (product: Product) => void;
}

export function CatalogueView({
  locale,
  products,
  categories,
  collections,
  initialCollectionId,
  onClearCollectionFilter,
  onOpenProduct,
}: CatalogueViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    publishedProducts.forEach((p) => p.variants.forEach((v) => set.add(v.size)));
    return Array.from(set);
  }, [publishedProducts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = publishedProducts.filter((p) => {
      if (initialCollectionId && p.collectionId !== initialCollectionId) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedSize !== 'all' && !p.variants.some((v) => v.size === selectedSize && v.stock > 0)) {
        return false;
      }
      if (q) {
        const haystack = [
          p.nameEn,
          p.nameHi,
          p.sku,
          p.fabric,
          ...p.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return getEffectiveProductPrice(a) - getEffectiveProductPrice(b);
      if (sortBy === 'price_desc') return getEffectiveProductPrice(b) - getEffectiveProductPrice(a);
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
      return Number(b.featured) - Number(a.featured);
    });
  }, [publishedProducts, initialCollectionId, selectedCategory, selectedSize, search, sortBy]);

  const activeCollection = collections.find((c) => c.id === initialCollectionId);

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-10 py-10 space-y-8 min-h-[75vh]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E3DC] pb-6">
        <div className="space-y-1">
          <h1 className="font-editorial text-3xl md:text-4xl font-normal">
            {activeCollection
              ? locale === 'hi'
                ? activeCollection.titleHi
                : activeCollection.titleEn
              : t(locale, 'navShop')}
          </h1>
          <p className="text-xs text-[#5E5C56] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
            {activeCollection && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={onClearCollectionFilter}
                  className="underline hover:text-[#141413]"
                >
                  Clear collection filter
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5E5C56] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="catalogue-search" className="sr-only">
              {t(locale, 'searchPlaceholder')}
            </label>
            <input
              id="catalogue-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(locale, 'searchPlaceholder')}
              className="pl-9 pr-4 py-2 text-sm border border-[#E5E3DC] bg-white w-64 focus:outline-none focus:border-[#141413]"
            />
          </div>

          <label htmlFor="catalogue-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="catalogue-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 text-sm border border-[#E5E3DC] bg-white focus:outline-none focus:border-[#141413]"
          >
            <option value="featured">{t(locale, 'sortFeatured')}</option>
            <option value="price_asc">{t(locale, 'sortPriceAsc')}</option>
            <option value="price_desc">{t(locale, 'sortPriceDesc')}</option>
            <option value="newest">{t(locale, 'sortNewest')}</option>
          </select>
        </div>
      </div>

      {/* Category & Size Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category filter">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 text-xs border transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                : 'border-[#E5E3DC] bg-white text-[#5E5C56] hover:text-[#141413]'
            }`}
          >
            {t(locale, 'filterAllCategories')}
          </button>
          {categories.filter((c) => c.active).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 text-xs border transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  : 'border-[#E5E3DC] bg-white text-[#5E5C56] hover:text-[#141413]'
              }`}
            >
              {locale === 'hi' ? cat.nameHi : cat.nameEn}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="size-filter" className="text-xs text-[#5E5C56]">
            {t(locale, 'selectSize')}:
          </label>
          <select
            id="size-filter"
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="px-3 py-1.5 text-xs border border-[#E5E3DC] bg-white"
          >
            <option value="all">All</option>
            {availableSizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#E5E3DC] bg-white p-12 text-center space-y-3">
          <p className="font-editorial text-xl">No matching garments found</p>
          <p className="text-sm text-[#5E5C56]">Try clearing your search query or adjusting the size/category filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('all');
              setSelectedSize('all');
              onClearCollectionFilter();
            }}
            className="px-5 py-2 bg-[#141413] text-[#FAF9F6] text-xs font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {filtered.map((product) => {
            const effective = getEffectiveProductPrice(product);
            const hasDiscount = effective < product.priceInr;
            const totalStock = getTotalProductStock(product);
            const cat = categories.find((c) => c.id === product.categoryId);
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
                      <span>{cat ? (locale === 'hi' ? cat.nameHi : cat.nameEn) : ''}</span>
                      <span aria-hidden="true">·</span>
                      <span>{totalStock > 0 ? t(locale, 'inStock') : t(locale, 'outOfStock')}</span>
                    </div>
                    <h2 className="font-editorial text-lg text-[#141413]">
                      {locale === 'hi' ? product.nameHi : product.nameEn}
                    </h2>
                    <p className="text-xs text-[#5E5C56] line-clamp-1">{product.fabric}</p>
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
      )}
    </main>
  );
}

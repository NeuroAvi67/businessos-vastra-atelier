import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Category, Collection, Product } from '../../types';
import { SEED_HERO_IMAGE } from '../../data/seedCatalog';
import { formatINR, getTotalProductStock } from '../../lib/commerce';

interface AdminCatalogProps {
  section: 'products' | 'categories' | 'collections';
  products: Product[];
  categories: Category[];
  collections: Collection[];
  canPublish: boolean;
  onSaveProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onSaveCategory: (category: Category) => Promise<void>;
  onSaveCollection: (collection: Collection) => Promise<void>;
}

export function AdminCatalog({
  section,
  products,
  categories,
  collections,
  canPublish,
  onSaveProduct,
  onDeleteProduct,
  onSaveCategory,
  onSaveCollection,
}: AdminCatalogProps) {
  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [sku, setSku] = useState('');
  const [priceInr, setPriceInr] = useState('8500');
  const [discountedPriceInr, setDiscountedPriceInr] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'cat_kurtas');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? 'col_atelier_essentials');
  const [fabric, setFabric] = useState('100% Handloom Silk');
  const [careInstructions, setCareInstructions] = useState('Dry clean only.');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [imageUrl, setImageUrl] = useState(SEED_HERO_IMAGE);
  const [sizeOption, setSizeOption] = useState('M');
  const [colorOption, setColorOption] = useState('Ivory');
  const [initialStock, setInitialStock] = useState('10');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [notice, setNotice] = useState<string | null>(null);

  // Category Form State
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameHi, setCatNameHi] = useState('');

  // Collection Form State
  const [colTitleEn, setColTitleEn] = useState('');
  const [colTitleHi, setColTitleHi] = useState('');
  const [colSubEn, setColSubEn] = useState('');
  const [colImg, setColImg] = useState(SEED_HERO_IMAGE);

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !sku.trim()) return;
    const targetStatus: 'draft' | 'published' = canPublish ? status : 'draft';
    const now = new Date().toISOString();
    const id = editingId || `prod_${Date.now()}`;
    const existing = products.find((p) => p.id === editingId);
    const product: Product = {
      id,
      slug: nameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      sku: sku.trim().toUpperCase(),
      nameEn: nameEn.trim(),
      nameHi: nameHi.trim() || nameEn.trim(),
      shortDescriptionEn: descriptionEn.trim().slice(0, 140),
      descriptionEn: descriptionEn.trim() || 'Tailored atelier garment.',
      categoryId,
      collectionId,
      priceInr: Math.max(0, Number(priceInr) || 0),
      ...(discountedPriceInr ? { discountedPriceInr: Number(discountedPriceInr) } : {}),
      fabric: fabric.trim(),
      careInstructions: careInstructions.trim(),
      tags: existing?.tags ?? [colorOption.toLowerCase(), 'atelier'],
      images: existing?.images ?? [imageUrl.trim() || SEED_HERO_IMAGE],
      variants: existing?.variants ?? [
        {
          sku: `${sku.trim().toUpperCase()}-${sizeOption.toUpperCase()}`,
          size: sizeOption.trim() || 'M',
          color: colorOption.trim() || 'Ivory',
          colorHex: '#E5E3DC',
          stock: Math.max(0, Number(initialStock) || 0),
        },
      ],
      featured: existing?.featured ?? true,
      newArrival: existing?.newArrival ?? true,
      bestSeller: existing?.bestSeller ?? false,
      status: targetStatus,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await onSaveProduct(product);
    setEditingId(null);
    setNameEn('');
    setNameHi('');
    setSku('');
    setDescriptionEn('');
    setNotice(
      targetStatus === 'published'
        ? `Saved and published "${product.nameEn}".`
        : `Saved "${product.nameEn}" as Draft (Admin approval required to publish live).`
    );
  };

  if (section === 'categories') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!catNameEn.trim()) return;
            await onSaveCategory({
              id: `cat_${Date.now()}`,
              slug: catNameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              nameEn: catNameEn.trim(),
              nameHi: catNameHi.trim() || catNameEn.trim(),
              active: true,
              updatedAt: new Date().toISOString(),
            });
            setCatNameEn('');
            setCatNameHi('');
          }}
          className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4 h-fit"
        >
          <h2 className="font-editorial text-xl">Create Category</h2>
          <input value={catNameEn} onChange={(e) => setCatNameEn(e.target.value)} placeholder="Category Name (EN)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
          <input value={catNameHi} onChange={(e) => setCatNameHi(e.target.value)} placeholder="Category Name (HI)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          <button type="submit" className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
            Save Category
          </button>
        </form>

        <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-3">
          <h2 className="font-editorial text-xl">Categories ({categories.length})</h2>
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between border-b border-[#EFECE5] py-3 last:border-b-0 text-sm">
              <div>
                <p className="font-medium">{cat.nameEn} / {cat.nameHi}</p>
                <p className="text-xs font-mono text-[#5E5C56]">{cat.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => void onSaveCategory({ ...cat, active: !cat.active, updatedAt: new Date().toISOString() })}
                className="px-3 py-1 border border-[#E5E3DC] text-xs"
              >
                {cat.active ? 'Active' : 'Hidden'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'collections') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!colTitleEn.trim()) return;
            await onSaveCollection({
              id: `col_${Date.now()}`,
              slug: colTitleEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              titleEn: colTitleEn.trim(),
              titleHi: colTitleHi.trim() || colTitleEn.trim(),
              subtitleEn: colSubEn.trim(),
              imageUrl: colImg.trim() || SEED_HERO_IMAGE,
              featured: true,
              updatedAt: new Date().toISOString(),
            });
            setColTitleEn('');
            setColTitleHi('');
            setColSubEn('');
          }}
          className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4 h-fit"
        >
          <h2 className="font-editorial text-xl">Create Collection</h2>
          <input value={colTitleEn} onChange={(e) => setColTitleEn(e.target.value)} placeholder="Collection Title (EN)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
          <input value={colTitleHi} onChange={(e) => setColTitleHi(e.target.value)} placeholder="Collection Title (HI)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          <input value={colSubEn} onChange={(e) => setColSubEn(e.target.value)} placeholder="Subtitle" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          <input value={colImg} onChange={(e) => setColImg(e.target.value)} placeholder="Image Path" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          <button type="submit" className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
            Save Collection
          </button>
        </form>

        <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-3">
          <h2 className="font-editorial text-xl">Collections ({collections.length})</h2>
          {collections.map((c) => (
            <div key={c.id} className="flex items-center justify-between border-b border-[#EFECE5] py-3 last:border-b-0 text-sm">
              <div>
                <p className="font-medium">{c.titleEn}</p>
                <p className="text-xs text-[#5E5C56]">{c.subtitleEn}</p>
              </div>
              <span className="text-xs font-mono text-[#5E5C56]">{c.slug}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleProductSubmit} className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-3 h-fit">
        <h2 className="font-editorial text-xl flex items-center gap-2">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{editingId ? 'Edit Product' : 'Create Product'}</span>
        </h2>
        <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Product Name (EN)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
        <input value={nameHi} onChange={(e) => setNameHi(e.target.value)} placeholder="Product Name (HI)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        <div className="grid grid-cols-2 gap-3">
          <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Base SKU (e.g. VA-09)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
          <input type="number" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} placeholder="Price (INR)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input type="number" value={discountedPriceInr} onChange={(e) => setDiscountedPriceInr(e.target.value)} placeholder="Discounted INR (Opt)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nameEn}</option>
            ))}
          </select>
        </div>
        <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
          {collections.map((c) => (
            <option key={c.id} value={c.id}>{c.titleEn}</option>
          ))}
        </select>
        <input value={fabric} onChange={(e) => setFabric(e.target.value)} placeholder="Fabric Composition" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
        <input value={careInstructions} onChange={(e) => setCareInstructions(e.target.value)} placeholder="Care Instructions" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
        <textarea rows={2} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} placeholder="Editorial Description" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Primary Image URL" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
        {!editingId && (
          <div className="grid grid-cols-3 gap-2">
            <input value={sizeOption} onChange={(e) => setSizeOption(e.target.value)} placeholder="Size" className="px-3 py-2 text-xs border border-[#E5E3DC] bg-[#FAF9F6]" />
            <input value={colorOption} onChange={(e) => setColorOption(e.target.value)} placeholder="Color" className="px-3 py-2 text-xs border border-[#E5E3DC] bg-[#FAF9F6]" />
            <input type="number" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} placeholder="Stock" className="px-3 py-2 text-xs border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
        )}
        {canPublish ? (
          <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
            <option value="draft">Draft (Unpublished)</option>
            <option value="published">Published Live (Admin)</option>
          </select>
        ) : (
          <p className="text-xs text-[#5E5C56]">Staff submissions are saved as Drafts until Admin publishes them.</p>
        )}
        {notice && <p className="text-xs text-[#141413] bg-[#FAF9F6] border border-[#E5E3DC] p-2">{notice}</p>}
        <button type="submit" className="w-full py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
          {editingId ? 'Update Product' : 'Save Product'}
        </button>
      </form>

      <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Catalog Products ({products.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                <th className="py-2">Product</th>
                <th className="py-2">Price</th>
                <th className="py-2">Stock</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-[#EFECE5] last:border-b-0">
                  <td className="py-3 pr-2">
                    <p className="font-medium text-[#141413]">{p.nameEn}</p>
                    <p className="font-mono text-[#5E5C56]">{p.sku}</p>
                  </td>
                  <td className="py-3 tabular-nums">{formatINR(p.discountedPriceInr ?? p.priceInr)}</td>
                  <td className="py-3 tabular-nums">{getTotalProductStock(p)}</td>
                  <td className="py-3 capitalize">{p.status}</td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    {canPublish && (
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveProduct({
                            ...p,
                            status: p.status === 'published' ? 'draft' : 'published',
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="underline text-[#141413]"
                      >
                        {p.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                    )}
                    {canPublish && (
                      <button
                        type="button"
                        aria-label={`Delete ${p.nameEn}`}
                        onClick={() => void onDeleteProduct(p.id)}
                        className="text-[#5E5C56] hover:text-[#DC2626] inline-flex align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

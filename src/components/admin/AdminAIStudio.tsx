import { Upload } from 'lucide-react';
import { useState } from 'react';
import type { AIProductStudioResult, Category, Product } from '../../types';
import { SEED_HERO_IMAGE } from '../../data/seedCatalog';

interface AdminAIStudioProps {
  categories: Category[];
  isStaffAuthorized: boolean;
  getIdToken: () => Promise<string | null>;
  onCreateDraftProduct: (product: Product) => Promise<void>;
}

export function AdminAIStudio({
  categories,
  isStaffAuthorized,
  getIdToken,
  onCreateDraftProduct,
}: AdminAIStudioProps) {
  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [fabricNotes, setFabricNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AIProductStudioResult | null>(null);
  const [priceInr, setPriceInr] = useState('9500');
  const [sku, setSku] = useState('VA-AI-101');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validType =
      file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';
    setMimeType(validType);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setImagePreview(dataUrl);
      const commaIdx = dataUrl.indexOf(',');
      setImageBase64(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '');
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageBase64) {
      setError('Please upload a garment photograph first.');
      return;
    }
    setError(null);
    setSavedNotice(null);
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authenticated session required.');

      const res = await fetch('/api/ai/product-studio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-businessos-staff-authorized': String(isStaffAuthorized),
        },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          fabricNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI generation failed.');
      setDraft(json.result as AIProductStudioResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze garment image.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const matchedCat =
      categories.find((c) => c.nameEn.toLowerCase() === draft.suggestedCategory.toLowerCase()) ??
      categories[0];
    const now = new Date().toISOString();
    const product: Product = {
      id: `prod_ai_${Date.now()}`,
      slug: draft.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      sku: sku.trim().toUpperCase(),
      nameEn: draft.title,
      nameHi: draft.title,
      shortDescriptionEn: draft.shortDescription,
      descriptionEn: draft.description,
      categoryId: matchedCat?.id ?? 'cat_kurtas',
      priceInr: Math.max(0, Number(priceInr) || 9500),
      fabric: fabricNotes.trim() || 'Specified by atelier',
      careInstructions: 'Specialist dry clean recommended.',
      tags: draft.tags.slice(0, 10),
      images: [SEED_HERO_IMAGE],
      variants: [
        { sku: `${sku.trim().toUpperCase()}-S`, size: 'S', color: 'Default', colorHex: '#E5E3DC', stock: 5 },
        { sku: `${sku.trim().toUpperCase()}-M`, size: 'M', color: 'Default', colorHex: '#E5E3DC', stock: 8 },
      ],
      featured: false,
      newArrival: true,
      bestSeller: false,
      status: 'draft',
      seoTitle: draft.seoTitle,
      seoDescription: draft.seoDescription,
      aiGenerated: true,
      createdAt: now,
      updatedAt: now,
    };
    await onCreateDraftProduct(product);
    setSavedNotice(`Saved "${product.nameEn}" as an unpublished Draft in Catalog. Admin approval is required before publishing live.`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleGenerate} className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4 h-fit">
        <h2 className="font-editorial text-2xl">AI Product Studio</h2>
        <p className="text-xs text-[#5E5C56] leading-relaxed">
          Upload a garment photograph to generate editable titles, editorial copy, SEO metadata, tags, and alt text. Specifications are strictly grounded in visible details and your verified atelier notes.
        </p>

        <label className="block border border-dashed border-[#E5E3DC] bg-[#FAF9F6] p-6 text-center cursor-pointer hover:border-[#141413] transition-colors">
          <Upload className="w-5 h-5 mx-auto mb-2 text-[#5E5C56]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#141413]">
            {imagePreview ? 'Change garment image' : 'Upload garment photo (JPEG, PNG, WebP)'}
          </span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="sr-only" />
        </label>

        {imagePreview && (
          <div className="aspect-[4/3] border border-[#E5E3DC] overflow-hidden bg-[#EFECE5]">
            <img src={imagePreview} alt="Uploaded garment preview" className="w-full h-full object-cover" />
          </div>
        )}

        <div>
          <label htmlFor="ai-notes" className="block text-xs font-medium mb-1">
            Verified Fabric / Atelier Notes (Optional)
          </label>
          <textarea
            id="ai-notes"
            rows={2}
            value={fabricNotes}
            onChange={(e) => setFabricNotes(e.target.value)}
            placeholder="e.g. 100% handspun Chanderi silk-cotton, ivory shade, corozo buttons"
            className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
          />
        </div>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-[0.12em] uppercase disabled:opacity-40"
        >
          {loading ? 'Analyzing Garment...' : 'Generate Draft Copy'}
        </button>
      </form>

      <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h3 className="font-editorial text-xl">Editable Draft Output</h3>
        {!draft ? (
          <p className="text-sm text-[#5E5C56] py-12 text-center border border-dashed border-[#E5E3DC]">
            Upload an image and click Generate Draft Copy to review editable product copy before saving.
          </p>
        ) : (
          <form onSubmit={handleSaveAsDraft} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Title</label>
                <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Suggested Category</label>
                <input value={draft.suggestedCategory} onChange={(e) => setDraft({ ...draft, suggestedCategory: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Short Description</label>
              <input value={draft.shortDescription} onChange={(e) => setDraft({ ...draft, shortDescription: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Full Description</label>
              <textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">SEO Title</label>
                <input value={draft.seoTitle} onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Promotional Copy</label>
                <input value={draft.promotionalCopy} onChange={(e) => setDraft({ ...draft, promotionalCopy: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SEO Description</label>
              <input value={draft.seoDescription} onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Image Alt Text</label>
              <input value={draft.imageAltText} onChange={(e) => setDraft({ ...draft, imageAltText: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tags (comma-separated)</label>
              <input
                value={draft.tags.join(', ')}
                onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-[#EFECE5] pt-4">
              <div>
                <label className="block text-xs font-medium mb-1">SKU</label>
                <input value={sku} onChange={(e) => setSku(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6] font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Price (INR)</label>
                <input type="number" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6] tabular-nums" />
              </div>
            </div>
            {savedNotice && <p className="text-xs text-[#16A34A]">{savedNotice}</p>}
            <button type="submit" className="px-6 py-3 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
              Save as Unpublished Draft Product
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

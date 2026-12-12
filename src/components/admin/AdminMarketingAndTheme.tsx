import { useEffect, useState } from 'react';
import type {
  AdminActivityLog,
  Category,
  Coupon,
  Enquiry,
  NotificationRecord,
  PublishedVersion,
  Review,
  WebsiteSetting,
} from '../../types';
import { formatINR, formatLocaleDate } from '../../lib/commerce';

interface AdminMarketingAndThemeProps {
  section:
    | 'coupons'
    | 'reviews'
    | 'enquiries'
    | 'theme'
    | 'versions'
    | 'notifications'
    | 'settings';
  coupons: Coupon[];
  categories: Category[];
  reviews: Review[];
  enquiries: Enquiry[];
  draftTheme: WebsiteSetting;
  liveTheme: WebsiteSetting;
  publishedVersions: PublishedVersion[];
  auditLogs: AdminActivityLog[];
  notifications: NotificationRecord[];
  isAdmin: boolean;
  onSaveCoupon: (coupon: Coupon) => Promise<void>;
  onDeleteCoupon: (couponId: string) => Promise<void>;
  onModerateReview: (reviewId: string, status: Review['moderationStatus']) => Promise<void>;
  onUpdateEnquiryStatus: (enquiryId: string, status: Enquiry['status']) => Promise<void>;
  onSaveDraftTheme: (draft: WebsiteSetting) => Promise<void>;
  onPublishLive: (summary: string) => Promise<void>;
  onRollbackVersion: (version: PublishedVersion) => Promise<void>;
  onSeedFirestore: () => Promise<void>;
}

export function AdminMarketingAndTheme({
  section,
  coupons,
  categories,
  reviews,
  enquiries,
  draftTheme,
  liveTheme,
  publishedVersions,
  auditLogs,
  notifications,
  isAdmin,
  onSaveCoupon,
  onDeleteCoupon,
  onModerateReview,
  onUpdateEnquiryStatus,
  onSaveDraftTheme,
  onPublishLive,
  onRollbackVersion,
  onSeedFirestore,
}: AdminMarketingAndThemeProps) {
  // Coupon form
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('15');
  const [minOrder, setMinOrder] = useState('4000');
  const [usageLimit, setUsageLimit] = useState('100');
  const [categoryId, setCategoryId] = useState('');

  // Theme draft state
  const [themeForm, setThemeForm] = useState<WebsiteSetting>(draftTheme);
  const [publishSummary, setPublishSummary] = useState('Seasonal storefront & catalog update');
  const [compareVersionId, setCompareVersionId] = useState<string>(publishedVersions[0]?.id ?? '');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setThemeForm(draftTheme);
  }, [draftTheme]);

  useEffect(() => {
    if (!compareVersionId && publishedVersions.length > 0) {
      setCompareVersionId(publishedVersions[0].id);
    }
  }, [compareVersionId, publishedVersions]);

  if (section === 'coupons') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!code.trim()) return;
            await onSaveCoupon({
              id: `coup_${Date.now()}`,
              code: code.trim().toUpperCase(),
              type,
              value: Math.max(1, Number(value) || 10),
              minOrderInr: Math.max(0, Number(minOrder) || 0),
              usageLimit: Math.max(1, Number(usageLimit) || 50),
              usedCount: 0,
              expiresAt: '2027-12-31T23:59:59Z',
              ...(categoryId ? { categoryId } : {}),
              active: true,
              updatedAt: new Date().toISOString(),
            });
            setCode('');
          }}
          className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-3 h-fit"
        >
          <h2 className="font-editorial text-xl">Create Coupon</h2>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (e.g. SILK15)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6] uppercase" required />
          <div className="grid grid-cols-2 gap-3">
            <select value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')} className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed INR (₹)</option>
            </select>
            <input type="number" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="Min Order INR" className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            <input type="number" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Usage Limit" className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nameEn}</option>
            ))}
          </select>
          <button type="submit" className="w-full py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
            Save Coupon
          </button>
        </form>

        <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-3">
          <h2 className="font-editorial text-xl">Active & Scheduled Coupons ({coupons.length})</h2>
          {coupons.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE5] py-3 last:border-b-0 text-xs">
              <div>
                <p className="font-mono font-semibold text-sm">{c.code}</p>
                <p className="text-[#5E5C56]">
                  {c.type === 'percent' ? `${c.value}% off` : `${formatINR(c.value)} off`} · Min {formatINR(c.minOrderInr)} · Used {c.usedCount}/{c.usageLimit}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void onSaveCoupon({ ...c, active: !c.active, updatedAt: new Date().toISOString() })}
                  className="px-2.5 py-1 border border-[#E5E3DC]"
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
                <button type="button" onClick={() => void onDeleteCoupon(c.id)} className="text-[#DC2626] underline">
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'reviews') {
    return (
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Review Moderation ({reviews.length})</h2>
        {reviews.map((rev) => (
          <div key={rev.id} className="border border-[#E5E3DC] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1 max-w-2xl">
              <p className="font-medium text-sm">
                {rev.authorName} · {rev.rating}/5 ★ {rev.reportedCount > 0 && `· Reports: ${rev.reportedCount}`}
              </p>
              <p className="text-[#5E5C56]">{rev.comment}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void onModerateReview(rev.id, 'approved')} className={`px-3 py-1.5 border ${rev.moderationStatus === 'approved' ? 'bg-[#141413] text-white' : 'border-[#E5E3DC]'}`}>Approve</button>
              <button type="button" onClick={() => void onModerateReview(rev.id, 'rejected')} className={`px-3 py-1.5 border ${rev.moderationStatus === 'rejected' ? 'bg-[#DC2626] text-white' : 'border-[#E5E3DC]'}`}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (section === 'enquiries') {
    return (
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">WhatsApp & Concierge Enquiries ({enquiries.length})</h2>
        {enquiries.length === 0 ? (
          <p className="text-sm text-[#5E5C56]">No customer enquiries logged yet.</p>
        ) : (
          enquiries.map((enq) => (
            <div key={enq.id} className="border border-[#E5E3DC] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="space-y-1 max-w-2xl">
                <p className="font-medium text-sm">{enq.customerName} · {enq.channel}</p>
                <p className="text-[#5E5C56]">{enq.message}</p>
                {enq.variantSummary && <p className="font-mono text-[#5E5C56]">{enq.variantSummary}</p>}
              </div>
              <select
                aria-label={`Status for enquiry from ${enq.customerName}`}
                value={enq.status}
                onChange={(e) => void onUpdateEnquiryStatus(enq.id, e.target.value as Enquiry['status'])}
                className="px-3 py-1.5 border border-[#E5E3DC] bg-[#FAF9F6]"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          ))
        )}
      </div>
    );
  }

  if (section === 'theme') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 border border-[#E5E3DC] bg-white p-6 space-y-4">
          <h2 className="font-editorial text-xl">Theme Studio (Draft Editor)</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Brand Name</label>
            <input value={themeForm.brandName} onChange={(e) => setThemeForm({ ...themeForm, brandName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Announcement Banner (EN)</label>
            <input value={themeForm.announcementEn} onChange={(e) => setThemeForm({ ...themeForm, announcementEn: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Headline (EN)</label>
            <input value={themeForm.heroHeadlineEn} onChange={(e) => setThemeForm({ ...themeForm, heroHeadlineEn: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Typography</label>
              <select value={themeForm.typographyPreset} onChange={(e) => setThemeForm({ ...themeForm, typographyPreset: e.target.value as WebsiteSetting['typographyPreset'] })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
                <option value="editorial_serif">Editorial Serif</option>
                <option value="modern_sans">Modern Sans</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Grid Columns</label>
              <select value={themeForm.gridColumns} onChange={(e) => setThemeForm({ ...themeForm, gridColumns: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">WhatsApp Business Number (Digits)</label>
            <input value={themeForm.whatsappNumber} onChange={(e) => setThemeForm({ ...themeForm, whatsappNumber: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6] font-mono" />
          </div>

          {notice && <p className="text-xs text-[#16A34A]">{notice}</p>}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                await onSaveDraftTheme({ ...themeForm, id: 'draft', updatedAt: new Date().toISOString() });
                setNotice('Saved to Theme Draft (live storefront unchanged until Admin publishes).');
              }}
              className="px-5 py-2.5 border border-[#141413] text-xs font-medium"
            >
              Save Draft
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={async () => {
                  await onSaveDraftTheme({ ...themeForm, id: 'draft', updatedAt: new Date().toISOString() });
                  await onPublishLive(publishSummary);
                  setNotice('Published snapshot to Live Storefront.');
                }}
                className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium"
              >
                Publish Live (Admin)
              </button>
            )}
          </div>
          {isAdmin && (
            <input
              value={publishSummary}
              onChange={(e) => setPublishSummary(e.target.value)}
              placeholder="Release note for version snapshot..."
              className="w-full px-3 py-2 text-xs border border-[#E5E3DC] bg-[#FAF9F6]"
            />
          )}
        </div>

        {/* Live Draft Preview */}
        <div className="lg:col-span-6 border border-[#E5E3DC] bg-white p-6 space-y-4">
          <p className="text-xs uppercase tracking-[0.16em] text-[#5E5C56]">Live Draft Preview</p>
          <div className="border border-[#E5E3DC] overflow-hidden">
            <div className="bg-[#141413] text-[#FAF9F6] px-4 py-2 text-[11px]">{themeForm.announcementEn}</div>
            <div className="p-5 bg-[#FAF9F6] space-y-3">
              <p className="font-editorial text-base tracking-[0.14em]">{themeForm.brandName}</p>
              <div className="p-6 bg-[#141413] text-white space-y-2">
                <h3 className={themeForm.typographyPreset === 'editorial_serif' ? 'font-editorial text-2xl' : 'font-sans text-2xl font-semibold'}>
                  {themeForm.heroHeadlineEn}
                </h3>
                <p className="text-xs text-[#D8CEBE]">Layout: {themeForm.gridColumns}-Column Editorial Grid</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'versions') {
    const compared = publishedVersions.find((v) => v.id === compareVersionId);
    return (
      <div className="space-y-8">
        <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
          <h2 className="font-editorial text-xl">Published Version History ({publishedVersions.length})</h2>
          {publishedVersions.length === 0 ? (
            <p className="text-sm text-[#5E5C56]">No published snapshots recorded yet. Publish from Theme Studio to create Version 2.</p>
          ) : (
            <div className="space-y-3">
              {publishedVersions.map((ver) => (
                <div key={ver.id} className="border border-[#E5E3DC] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-medium text-sm">Version {ver.versionNumber} — {ver.summary}</p>
                    <p className="text-[#5E5C56]">{ver.publishedByEmail} · {formatLocaleDate(ver.createdAt, 'en')} · {ver.publishedProductCount} products</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setCompareVersionId(ver.id)} className="px-3 py-1.5 border border-[#E5E3DC]">Compare</button>
                    {isAdmin && (
                      <button type="button" onClick={() => void onRollbackVersion(ver)} className="px-3 py-1.5 bg-[#141413] text-[#FAF9F6]">
                        Rollback to v{ver.versionNumber}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {compared && (
          <div className="border border-[#E5E3DC] bg-white p-6 space-y-3">
            <h3 className="font-editorial text-lg">Comparison: Live (v{liveTheme.versionNumber}) vs v{compared.versionNumber}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-[#EFECE5] p-4 space-y-1">
                <p className="font-medium">Current Live</p>
                <p>Headline: {liveTheme.heroHeadlineEn}</p>
                <p>Columns: {liveTheme.gridColumns}</p>
              </div>
              <div className="border border-[#EFECE5] p-4 space-y-1">
                <p className="font-medium">Snapshot v{compared.versionNumber}</p>
                <p>Headline: {compared.themeSnapshot.heroHeadlineEn}</p>
                <p>Columns: {compared.themeSnapshot.gridColumns}</p>
              </div>
            </div>
          </div>
        )}

        <div className="border border-[#E5E3DC] bg-white p-6 space-y-3">
          <h3 className="font-editorial text-lg">Admin Audit Log ({auditLogs.length})</h3>
          {auditLogs.slice(0, 15).map((log) => (
            <div key={log.id} className="flex flex-wrap justify-between border-b border-[#EFECE5] py-2 last:border-b-0 text-xs">
              <span><strong>{log.action}</strong> — {log.details}</span>
              <span className="text-[#5E5C56]">{log.actorEmail} · {formatLocaleDate(log.createdAt, 'en')}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'notifications') {
    return (
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Transactional Notifications ({notifications.length})</h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-[#5E5C56]">No notifications dispatched yet.</p>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className="border-b border-[#EFECE5] py-3 last:border-b-0 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="font-medium text-sm">{n.subject}</span>
                <span className="capitalize text-[#5E5C56]">{n.deliveryStatus.replace('_', ' ')}</span>
              </div>
              <p className="text-[#5E5C56]">To: {n.recipientEmail} · {formatLocaleDate(n.createdAt, 'en')}</p>
              <p className="text-[#141413]">{n.body}</p>
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="border border-[#E5E3DC] bg-white p-6 space-y-6 max-w-2xl">
      <h2 className="font-editorial text-xl">Platform Settings & Firestore Bootstrap</h2>
      <p className="text-sm text-[#5E5C56] leading-relaxed">
        Initialize or refresh the Firestore catalog, categories, collections, coupons, and live storefront settings with the curated Vastra Atelier seed records.
      </p>
      {isAdmin && (
        <button
          type="button"
          onClick={async () => {
            await onSeedFirestore();
            setNotice('Firestore collections synchronized with seed catalog.');
          }}
          className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium"
        >
          Sync Seed Catalog to Firestore
        </button>
      )}
      {notice && <p className="text-xs text-[#16A34A]">{notice}</p>}
    </div>
  );
}

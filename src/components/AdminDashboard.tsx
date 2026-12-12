import { useState } from 'react';
import type {
  AdminActivityLog,
  Category,
  Collection,
  Coupon,
  Enquiry,
  InventoryMovement,
  NotificationRecord,
  Order,
  Product,
  PublishedVersion,
  Review,
  StaffAccount,
  StaffApplication,
  StaffPermission,
  UserProfile,
  WebsiteSetting,
} from '../types';
import { canPerformAction } from '../lib/commerce';
import { AdminAIStudio } from './admin/AdminAIStudio';
import { AdminCatalog } from './admin/AdminCatalog';
import { AdminMarketingAndTheme } from './admin/AdminMarketingAndTheme';
import { AdminOperations } from './admin/AdminOperations';
import { AdminOverview } from './admin/AdminOverview';

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'collections'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'staff'
  | 'ai_studio'
  | 'coupons'
  | 'reviews'
  | 'enquiries'
  | 'analytics'
  | 'theme'
  | 'versions'
  | 'notifications'
  | 'settings';

interface AdminDashboardProps {
  profile: UserProfile | null;
  staffAccount: StaffAccount | null;
  isPrivilegedAdmin: boolean;
  products: Product[];
  categories: Category[];
  collections: Collection[];
  orders: Order[];
  profiles: UserProfile[];
  staffApplications: StaffApplication[];
  staffAccounts: StaffAccount[];
  inventoryMovements: InventoryMovement[];
  coupons: Coupon[];
  reviews: Review[];
  enquiries: Enquiry[];
  draftTheme: WebsiteSetting;
  liveTheme: WebsiteSetting;
  publishedVersions: PublishedVersion[];
  auditLogs: AdminActivityLog[];
  notifications: NotificationRecord[];
  getIdToken: () => Promise<string | null>;
  onSignIn: () => Promise<void>;
  onNavigateAccount: () => void;
  onSaveProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onSaveCategory: (category: Category) => Promise<void>;
  onSaveCollection: (collection: Collection) => Promise<void>;
  onAdjustInventory: (
    product: Product,
    variantSku: string,
    delta: number,
    reason: InventoryMovement['reason'],
    note: string
  ) => Promise<void>;
  onUpdateOrderStatus: (
    orderId: string,
    orderStatus: Order['orderStatus'],
    paymentStatus: Order['paymentStatus'],
    trackingCode?: string
  ) => Promise<void>;
  onReviewStaff: (
    app: StaffApplication,
    decision: 'approved' | 'rejected' | 'suspended' | 'revoked',
    permissions: StaffPermission[]
  ) => Promise<void>;
  onSaveCoupon: (coupon: Coupon) => Promise<void>;
  onDeleteCoupon: (couponId: string) => Promise<void>;
  onModerateReview: (reviewId: string, status: Review['moderationStatus']) => Promise<void>;
  onUpdateEnquiryStatus: (enquiryId: string, status: Enquiry['status']) => Promise<void>;
  onSaveDraftTheme: (draft: WebsiteSetting) => Promise<void>;
  onPublishLive: (summary: string) => Promise<void>;
  onRollbackVersion: (version: PublishedVersion) => Promise<void>;
  onSeedFirestore: () => Promise<void>;
}

const SECTIONS: { id: AdminSection; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'collections', label: 'Collections' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'orders', label: 'Orders' },
  { id: 'customers', label: 'Customers' },
  { id: 'staff', label: 'Staff' },
  { id: 'ai_studio', label: 'AI Product Studio' },
  { id: 'coupons', label: 'Coupons' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'theme', label: 'Theme Studio' },
  { id: 'versions', label: 'Version History' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'settings', label: 'Settings' },
];

export function AdminDashboard(props: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [signInError, setSignInError] = useState<string | null>(null);

  const effectiveRole = props.isPrivilegedAdmin
    ? 'admin'
    : props.staffAccount?.status === 'approved'
    ? 'staff'
    : 'customer';
  const staffPermissions = props.staffAccount?.permissions ?? [];
  const hasWorkspaceAccess = canPerformAction(
    effectiveRole,
    props.staffAccount?.status ?? null,
    staffPermissions,
    'view_dashboard'
  );

  if (!props.profile) {
    return (
      <main className="max-w-xl mx-auto px-4 md:px-10 py-16">
        <div className="border border-[#E5E3DC] bg-white p-8 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-[#5E5C56]">Protected Workspace</p>
          <h1 className="font-editorial text-3xl">BusinessOS Operations</h1>
          <p className="text-sm text-[#5E5C56]">
            Sign in with the privileged Administrator account or an Admin-approved Staff account to access operations, inventory, AI Product Studio, and publishing controls.
          </p>
          {signInError && (
            <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-left">
              {signInError}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setSignInError(null);
              void props.onSignIn().catch((err) => {
                setSignInError(err instanceof Error ? err.message : 'Google Sign-In failed.');
              });
            }}
            className="px-6 py-3 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide"
          >
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  if (!hasWorkspaceAccess) {
    return (
      <main className="max-w-xl mx-auto px-4 md:px-10 py-16">
        <div className="border border-[#E5E3DC] bg-white p-8 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-[#DC2626]">Access Restricted</p>
          <h1 className="font-editorial text-2xl">Admin or Approved Staff Clearance Required</h1>
          <p className="text-sm text-[#5E5C56] leading-relaxed">
            Signed in as <span className="font-medium text-[#141413]">{props.profile.email}</span> ({effectiveRole}). Public customer accounts cannot view internal commerce operations or publish storefront changes.
          </p>
          <button
            type="button"
            onClick={props.onNavigateAccount}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium"
          >
            Apply for Staff Access in Account
          </button>
        </div>
      </main>
    );
  }

  const activeLabel = SECTIONS.find((s) => s.id === section)?.label ?? 'Overview';

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-10 py-8 flex flex-col lg:flex-row gap-8 min-h-[80vh]">
      <aside className="lg:w-60 shrink-0 border border-[#E5E3DC] bg-white p-4 h-fit">
        <div className="px-3 pb-3 mb-3 border-b border-[#EFECE5]">
          <p className="text-xs font-medium text-[#141413]">BusinessOS Workspace</p>
          <p className="text-[11px] text-[#5E5C56] capitalize">
            {props.isPrivilegedAdmin ? 'Privileged Admin' : `Staff · ${props.staffAccount?.role.replace('_', ' ')}`}
          </p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label="Workspace sections">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-2 text-left text-xs whitespace-nowrap transition-colors ${
                section === item.id
                  ? 'bg-[#141413] text-[#FAF9F6] font-medium'
                  : 'text-[#5E5C56] hover:text-[#141413] hover:bg-[#FAF9F6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 min-w-0 space-y-6">
        <div className="border-b border-[#E5E3DC] pb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#5E5C56]">Workspace / {activeLabel}</p>
            <h1 className="font-editorial text-2xl md:text-3xl font-normal">{activeLabel}</h1>
          </div>
          <span className="text-xs text-[#5E5C56] font-mono">
            Live v{props.liveTheme.versionNumber}
          </span>
        </div>

        {(section === 'overview' || section === 'analytics') && (
          <AdminOverview
            orders={props.orders}
            products={props.products}
            profiles={props.profiles}
            mode={section}
          />
        )}

        {(section === 'products' || section === 'categories' || section === 'collections') && (
          <AdminCatalog
            section={section}
            products={props.products}
            categories={props.categories}
            collections={props.collections}
            canPublish={props.isPrivilegedAdmin}
            onSaveProduct={props.onSaveProduct}
            onDeleteProduct={props.onDeleteProduct}
            onSaveCategory={props.onSaveCategory}
            onSaveCollection={props.onSaveCollection}
          />
        )}

        {section === 'ai_studio' && (
          <AdminAIStudio
            categories={props.categories}
            isStaffAuthorized={canPerformAction(effectiveRole, props.staffAccount?.status ?? null, staffPermissions, 'use_ai_studio')}
            getIdToken={props.getIdToken}
            onCreateDraftProduct={props.onSaveProduct}
          />
        )}

        {(section === 'inventory' || section === 'orders' || section === 'customers' || section === 'staff') && (
          <AdminOperations
            section={section}
            products={props.products}
            inventoryMovements={props.inventoryMovements}
            orders={props.orders}
            profiles={props.profiles}
            staffApplications={props.staffApplications}
            staffAccounts={props.staffAccounts}
            isAdmin={props.isPrivilegedAdmin}
            onAdjustInventory={props.onAdjustInventory}
            onUpdateOrderStatus={props.onUpdateOrderStatus}
            onReviewStaff={props.onReviewStaff}
          />
        )}

        {(section === 'coupons' ||
          section === 'reviews' ||
          section === 'enquiries' ||
          section === 'theme' ||
          section === 'versions' ||
          section === 'notifications' ||
          section === 'settings') && (
          <AdminMarketingAndTheme
            section={section}
            coupons={props.coupons}
            categories={props.categories}
            reviews={props.reviews}
            enquiries={props.enquiries}
            draftTheme={props.draftTheme}
            liveTheme={props.liveTheme}
            publishedVersions={props.publishedVersions}
            auditLogs={props.auditLogs}
            notifications={props.notifications}
            isAdmin={props.isPrivilegedAdmin}
            onSaveCoupon={props.onSaveCoupon}
            onDeleteCoupon={props.onDeleteCoupon}
            onModerateReview={props.onModerateReview}
            onUpdateEnquiryStatus={props.onUpdateEnquiryStatus}
            onSaveDraftTheme={props.onSaveDraftTheme}
            onPublishLive={props.onPublishLive}
            onRollbackVersion={props.onRollbackVersion}
            onSeedFirestore={props.onSeedFirestore}
          />
        )}
      </main>
    </div>
  );
}

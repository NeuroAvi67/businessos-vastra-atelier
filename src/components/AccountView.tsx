import { Heart, LogOut, MapPin, Package, Plus, Trash2, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  Address,
  Locale,
  Order,
  Product,
  StaffApplication,
  StaffRole,
  UserProfile,
} from '../types';
import { formatINR, formatLocaleDate } from '../lib/commerce';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

interface AccountViewProps {
  profile: UserProfile | null;
  orders: Order[];
  products: Product[];
  myStaffApplications: StaffApplication[];
  locale: Locale;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (next: UserProfile) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSubmitStaffApplication: (fullName: string, requestedRole: StaffRole, note: string) => Promise<void>;
  onOpenProduct: (product: Product) => void;
}

export function AccountView({
  profile,
  orders,
  products,
  myStaffApplications,
  locale,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onCancelOrder,
  onSubmitStaffApplication,
  onOpenProduct,
}: AccountViewProps) {
  const [tab, setTab] = useState<'orders' | 'addresses' | 'wishlist' | 'profile' | 'staff'>('orders');
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('merchandiser');
  const [staffNote, setStaffNote] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setPhone(profile.phone ?? '');
  }, [profile]);

  if (!profile) {
    return (
      <main className="max-w-xl mx-auto px-4 md:px-10 py-16">
        <div className="border border-[#E5E3DC] bg-white p-8 text-center space-y-5">
          <h1 className="font-editorial text-3xl">{t(locale, 'navAccount')}</h1>
          <p className="text-sm text-[#5E5C56]">
            Sign in with Google to manage your saved addresses, view order history, track shipments, curate your wishlist, or apply for atelier staff access.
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
              void onSignIn().catch((err) => {
                setSignInError(err instanceof Error ? err.message : 'Google Sign-In failed.');
              });
            }}
            className="px-6 py-3 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#2A2A28]"
          >
            {t(locale, 'signInGoogle')}
          </button>
        </div>
      </main>
    );
  }

  const wishlistProducts = products.filter((p) => profile.wishlist.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      ...profile,
      displayName: displayName.trim() || profile.displayName,
      phone: phone.trim(),
      updatedAt: new Date().toISOString(),
    });
    setStatusMessage('Profile details saved.');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLine1.trim() || !addrCity.trim() || !addrState.trim() || !addrPin.trim()) return;
    const newAddr: Address = {
      id: `addr_${Date.now()}`,
      label: addrLabel.trim() || 'Address',
      recipientName: profile.displayName,
      phone: profile.phone || '',
      line1: addrLine1.trim(),
      city: addrCity.trim(),
      state: addrState.trim(),
      postalCode: addrPin.trim(),
    };
    await onUpdateProfile({
      ...profile,
      addresses: [...profile.addresses, newAddr].slice(0, 10),
      updatedAt: new Date().toISOString(),
    });
    setAddrLine1('');
    setAddrCity('');
    setAddrState('');
    setAddrPin('');
    setStatusMessage('Address added.');
  };

  const handleDeleteAddress = async (addrId: string) => {
    await onUpdateProfile({
      ...profile,
      addresses: profile.addresses.filter((a) => a.id !== addrId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleApplyStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (staffNote.trim().length < 5) {
      setStatusMessage('Please include at least 5 characters describing your role note.');
      return;
    }
    await onSubmitStaffApplication(profile.displayName, staffRole, staffNote.trim());
    setStaffNote('');
    setStatusMessage('Staff access application submitted with pending status for Admin review.');
  };

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-10 py-10 space-y-8 min-h-[75vh]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DC] pb-6">
        <div>
          <h1 className="font-editorial text-3xl">{profile.displayName}</h1>
          <p className="text-xs text-[#5E5C56] mt-1">
            {profile.email} · Role: <span className="capitalize font-medium text-[#141413]">{profile.role}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#E5E3DC] bg-white text-xs font-medium hover:border-[#141413]"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(locale, 'signOut')}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E5E3DC] pb-4" role="tablist">
        {(
          [
            ['orders', t(locale, 'myOrders')],
            ['addresses', t(locale, 'myAddresses')],
            ['wishlist', t(locale, 'myWishlist')],
            ['profile', 'Profile'],
            ['staff', t(locale, 'applyStaffAccess')],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              setStatusMessage(null);
            }}
            className={`px-4 py-2 text-xs font-medium transition-colors ${
              tab === key
                ? 'bg-[#141413] text-[#FAF9F6]'
                : 'border border-[#E5E3DC] bg-white text-[#5E5C56] hover:text-[#141413]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMessage && (
        <p className="text-xs text-[#141413] bg-white border border-[#E5E3DC] px-4 py-3">{statusMessage}</p>
      )}

      {tab === 'orders' && (
        <section className="space-y-4">
          {orders.length === 0 ? (
            <div className="border border-[#E5E3DC] bg-white p-10 text-center text-sm text-[#5E5C56]">
              No orders placed yet.
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="border border-[#E5E3DC] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFECE5] pb-3">
                  <div className="flex items-center gap-3">
                    <Package className="w-4 h-4 text-[#5E5C56]" aria-hidden="true" />
                    <span className="font-mono text-sm font-medium">{order.orderNumber}</span>
                    <span className="text-xs text-[#5E5C56]">· {formatLocaleDate(order.createdAt, locale)}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="capitalize">Order: <strong>{order.orderStatus}</strong></span>
                    <span className="capitalize text-[#5E5C56]">Payment: {order.paymentStatus}</span>
                    <span className="font-semibold tabular-nums">{formatINR(order.totalInr, locale)}</span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-[#5E5C56]">
                  {order.items.map((it) => (
                    <p key={it.variantSku}>
                      {it.productName} ({it.size}, {it.color}) × {it.quantity} — {formatINR(it.unitPriceInr * it.quantity, locale)}
                    </p>
                  ))}
                </div>
                {order.trackingCode && (
                  <p className="text-xs text-[#5E5C56]">
                    Tracking Code: <span className="font-mono text-[#141413]">{order.trackingCode}</span>
                  </p>
                )}
                {order.orderStatus === 'placed' && (
                  <button
                    type="button"
                    onClick={() => void onCancelOrder(order.id)}
                    className="text-xs text-[#DC2626] underline"
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {tab === 'addresses' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            {profile.addresses.length === 0 ? (
              <p className="text-sm text-[#5E5C56] border border-[#E5E3DC] bg-white p-6">No saved addresses yet.</p>
            ) : (
              profile.addresses.map((addr) => (
                <div key={addr.id} className="border border-[#E5E3DC] bg-white p-5 flex items-start justify-between">
                  <div className="space-y-1 text-sm">
                    <p className="font-medium flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#5E5C56]" aria-hidden="true" />
                      <span>{addr.label}</span>
                    </p>
                    <p className="text-xs text-[#5E5C56]">
                      {addr.line1}, {addr.city}, {addr.state} — {addr.postalCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(addr.id)}
                    aria-label={`Delete ${addr.label} address`}
                    className="text-[#5E5C56] hover:text-[#DC2626]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAddress} className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-3 h-fit">
            <h2 className="font-editorial text-xl flex items-center gap-2">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Address</span>
            </h2>
            <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (e.g. Home, Studio)" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
            <input value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} placeholder="Street Address" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
            <div className="grid grid-cols-2 gap-3">
              <input value={addrCity} onChange={(e) => setAddrCity(e.target.value)} placeholder="City" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              <input value={addrState} onChange={(e) => setAddrState(e.target.value)} placeholder="State" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
            </div>
            <input value={addrPin} onChange={(e) => setAddrPin(e.target.value)} placeholder="PIN Code" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
            <button type="submit" className="w-full py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
              Save Address
            </button>
          </form>
        </section>
      )}

      {tab === 'wishlist' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {wishlistProducts.length === 0 ? (
            <div className="md:col-span-3 border border-[#E5E3DC] bg-white p-10 text-center text-sm text-[#5E5C56]">
              Your wishlist is empty. Save pieces from the catalogue to revisit them here.
            </div>
          ) : (
            wishlistProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenProduct(p)}
                className="text-left border border-[#E5E3DC] bg-white hover:-translate-y-0.5 transition-transform"
              >
                <div className="aspect-[4/3] bg-[#EFECE5] overflow-hidden">
                  <MediaImage src={p.images[0]} alt={p.nameEn} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-editorial text-base">{p.nameEn}</p>
                    <p className="text-xs text-[#5E5C56] tabular-nums">{formatINR(p.discountedPriceInr ?? p.priceInr, locale)}</p>
                  </div>
                  <Heart className="w-4 h-4 fill-[#141413]" aria-hidden="true" />
                </div>
              </button>
            ))
          )}
        </section>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-lg border border-[#E5E3DC] bg-white p-6 space-y-4">
          <h2 className="font-editorial text-xl">Profile Details</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium mb-1">Display Name</label>
            <input id="prof-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium mb-1">Phone Number</label>
            <input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
          </div>
          <button type="submit" className="px-6 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
            Save Profile
          </button>
        </form>
      )}

      {tab === 'staff' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleApplyStaff} className="lg:col-span-6 border border-[#E5E3DC] bg-white p-6 space-y-4">
            <h2 className="font-editorial text-xl flex items-center gap-2">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t(locale, 'applyStaffAccess')}</span>
            </h2>
            <p className="text-xs text-[#5E5C56]">
              Staff applications start in pending state and require explicit approval from the privileged Administrator before workspace permissions are granted.
            </p>
            <div>
              <label htmlFor="staff-role" className="block text-xs font-medium mb-1">Requested Role</label>
              <select
                id="staff-role"
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
              >
                <option value="merchandiser">Merchandiser (Draft Products & Theme)</option>
                <option value="inventory_manager">Inventory Manager (Stock & Restocking)</option>
                <option value="support_agent">Support Agent (Orders, Reviews & Enquiries)</option>
              </select>
            </div>
            <div>
              <label htmlFor="staff-note" className="block text-xs font-medium mb-1">Experience & Department Note</label>
              <textarea
                id="staff-note"
                rows={3}
                required
                value={staffNote}
                onChange={(e) => setStaffNote(e.target.value)}
                placeholder="Describe your atelier responsibilities..."
                className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
              />
            </div>
            <button type="submit" className="px-6 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
              Submit Application
            </button>
          </form>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-editorial text-lg">Your Applications</h3>
            {myStaffApplications.length === 0 ? (
              <p className="text-sm text-[#5E5C56] border border-[#E5E3DC] bg-white p-6">No staff applications submitted.</p>
            ) : (
              myStaffApplications.map((appItem) => (
                <div key={appItem.id} className="border border-[#E5E3DC] bg-white p-5 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium capitalize">{appItem.requestedRole.replace('_', ' ')}</span>
                    <span className="capitalize font-semibold">{appItem.status}</span>
                  </div>
                  <p className="text-xs text-[#5E5C56]">{appItem.note}</p>
                  {appItem.permissions.length > 0 && (
                    <p className="text-[11px] text-[#5E5C56]">
                      Assigned permissions: {appItem.permissions.join(' · ')}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </main>
  );
}

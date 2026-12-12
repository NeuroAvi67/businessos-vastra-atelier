import { useState } from 'react';
import type {
  InventoryMovement,
  Order,
  Product,
  StaffAccount,
  StaffApplication,
  StaffPermission,
  UserProfile,
} from '../../types';
import { formatINR, formatLocaleDate } from '../../lib/commerce';

const ALL_PERMISSIONS: StaffPermission[] = [
  'manage_products',
  'manage_inventory',
  'manage_orders',
  'manage_marketing',
  'manage_support',
  'manage_theme',
];

interface AdminOperationsProps {
  section: 'inventory' | 'orders' | 'customers' | 'staff';
  products: Product[];
  inventoryMovements: InventoryMovement[];
  orders: Order[];
  profiles: UserProfile[];
  staffApplications: StaffApplication[];
  staffAccounts: StaffAccount[];
  isAdmin: boolean;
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
}

export function AdminOperations({
  section,
  products,
  inventoryMovements,
  orders,
  profiles,
  staffApplications,
  staffAccounts,
  isAdmin,
  onAdjustInventory,
  onUpdateOrderStatus,
  onReviewStaff,
}: AdminOperationsProps) {
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id ?? '');
  const [selectedSku, setSelectedSku] = useState(products[0]?.variants[0]?.sku ?? '');
  const [delta, setDelta] = useState('5');
  const [reason, setReason] = useState<InventoryMovement['reason']>('restock');
  const [note, setNote] = useState('');
  const [permSelection, setPermSelection] = useState<Record<string, StaffPermission[]>>({});

  if (section === 'inventory') {
    const activeProduct = products.find((p) => p.id === selectedProductId) ?? products[0];

    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!activeProduct) return;
              const skuToUse = selectedSku || activeProduct.variants[0]?.sku;
              if (!skuToUse) return;
              await onAdjustInventory(activeProduct, skuToUse, Number(delta) || 0, reason, note);
              setNote('');
            }}
            className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4 h-fit"
          >
            <h2 className="font-editorial text-xl">Record Stock Adjustment / Restock</h2>
            <select
              value={activeProduct?.id ?? ''}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const prod = products.find((p) => p.id === e.target.value);
                setSelectedSku(prod?.variants[0]?.sku ?? '');
              }}
              className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.nameEn}</option>
              ))}
            </select>
            <select
              value={selectedSku || activeProduct?.variants[0]?.sku || ''}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]"
            >
              {activeProduct?.variants.map((v) => (
                <option key={v.sku} value={v.sku}>
                  {v.size} · {v.color} ({v.sku}) — Stock: {v.stock}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="Delta (+/-)" className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6] tabular-nums" />
              <select value={reason} onChange={(e) => setReason(e.target.value as InventoryMovement['reason'])} className="px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]">
                <option value="restock">Restock</option>
                <option value="adjustment">Audit Adjustment</option>
                <option value="return">Customer Return</option>
                <option value="damaged">Damaged / Shrinkage</option>
              </select>
            </div>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Batch / Purchase note" className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" />
            <button type="submit" className="w-full py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium">
              Apply Stock Movement
            </button>
          </form>

          <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-4">
            <h2 className="font-editorial text-xl">Variant Stock Ledger</h2>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                    <th className="py-2">Product / Variant</th>
                    <th className="py-2">SKU</th>
                    <th className="py-2 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {products.flatMap((p) =>
                    p.variants.map((v) => (
                      <tr key={v.sku} className="border-b border-[#EFECE5] last:border-b-0">
                        <td className="py-2.5">{p.nameEn} · {v.size} / {v.color}</td>
                        <td className="py-2.5 font-mono text-[#5E5C56]">{v.sku}</td>
                        <td className={`py-2.5 text-right tabular-nums font-medium ${v.stock === 0 ? 'text-[#DC2626]' : v.stock <= 5 ? 'text-[#D97706]' : ''}`}>
                          {v.stock === 0 ? 'Out of Stock (0)' : v.stock}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="border border-[#E5E3DC] bg-white p-6 space-y-3">
          <h3 className="font-editorial text-xl">Inventory Movement History ({inventoryMovements.length})</h3>
          {inventoryMovements.length === 0 ? (
            <p className="text-sm text-[#5E5C56]">No stock adjustments logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                    <th className="py-2">Time</th>
                    <th className="py-2">SKU</th>
                    <th className="py-2">Reason</th>
                    <th className="py-2">Delta</th>
                    <th className="py-2">Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryMovements.slice(0, 20).map((m) => (
                    <tr key={m.id} className="border-b border-[#EFECE5] last:border-b-0">
                      <td className="py-2 text-[#5E5C56]">{formatLocaleDate(m.createdAt, 'en')}</td>
                      <td className="py-2 font-mono">{m.variantSku}</td>
                      <td className="py-2 capitalize">{m.reason}</td>
                      <td className="py-2 tabular-nums font-medium">{m.delta > 0 ? `+${m.delta}` : m.delta} ({m.previousStock}→{m.newStock})</td>
                      <td className="py-2 text-[#5E5C56]">{m.actorEmail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'orders') {
    return (
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Order Fulfillment & Refunds ({orders.length})</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-[#5E5C56]">No orders yet.</p>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="border border-[#E5E3DC] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-mono font-medium text-sm">{ord.orderNumber}</p>
                  <p className="text-[#5E5C56]">{ord.customerName} · {ord.customerEmail} · {ord.paymentChannel}</p>
                  <p className="tabular-nums font-semibold">{formatINR(ord.totalInr)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label={`Order status for ${ord.orderNumber}`}
                    value={ord.orderStatus}
                    onChange={(e) =>
                      void onUpdateOrderStatus(ord.id, e.target.value as Order['orderStatus'], ord.paymentStatus, ord.trackingCode)
                    }
                    className="px-2.5 py-1.5 border border-[#E5E3DC] bg-[#FAF9F6]"
                  >
                    <option value="placed">Placed</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="packed">Packed</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <select
                    aria-label={`Payment status for ${ord.orderNumber}`}
                    value={ord.paymentStatus}
                    onChange={(e) =>
                      void onUpdateOrderStatus(ord.id, ord.orderStatus, e.target.value as Order['paymentStatus'], ord.trackingCode)
                    }
                    className="px-2.5 py-1.5 border border-[#E5E3DC] bg-[#FAF9F6]"
                  >
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="refund_requested">Refund Requested</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'customers') {
    return (
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Registered Customers ({profiles.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Joined</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((prof) => (
                <tr key={prof.uid} className="border-b border-[#EFECE5] last:border-b-0">
                  <td className="py-2.5 font-medium">{prof.displayName}</td>
                  <td className="py-2.5 text-[#5E5C56]">{prof.email}</td>
                  <td className="py-2.5 capitalize">{prof.role}</td>
                  <td className="py-2.5 text-[#5E5C56]">{formatLocaleDate(prof.createdAt, 'en')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border border-[#E5E3DC] bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl">Staff Access Applications ({staffApplications.length})</h2>
        {!isAdmin && (
          <p className="text-xs text-[#D97706]">Only the privileged Administrator may approve, reject, suspend, or revoke staff accounts.</p>
        )}
        {staffApplications.length === 0 ? (
          <p className="text-sm text-[#5E5C56]">No pending or historical staff applications.</p>
        ) : (
          <div className="space-y-4">
            {staffApplications.map((app) => {
              const selectedPerms = permSelection[app.id] ?? app.permissions;
              return (
                <div key={app.id} className="border border-[#E5E3DC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-medium text-sm">{app.fullName} ({app.email})</p>
                      <p className="text-[#5E5C56] capitalize">Requested: {app.requestedRole.replace('_', ' ')} · Status: <strong>{app.status}</strong></p>
                    </div>
                  </div>
                  <p className="text-xs text-[#5E5C56]">{app.note}</p>
                  {isAdmin && (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {ALL_PERMISSIONS.map((perm) => {
                          const checked = selectedPerms.includes(perm);
                          return (
                            <label key={perm} className="inline-flex items-center gap-1.5 text-xs border border-[#E5E3DC] px-2.5 py-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? selectedPerms.filter((p) => p !== perm)
                                    : [...selectedPerms, perm];
                                  setPermSelection({ ...permSelection, [app.id]: next });
                                }}
                              />
                              <span>{perm.replace('manage_', '')}</span>
                            </label>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="button" onClick={() => void onReviewStaff(app, 'approved', selectedPerms)} className="px-3 py-1.5 bg-[#141413] text-[#FAF9F6] text-xs">Approve</button>
                        <button type="button" onClick={() => void onReviewStaff(app, 'rejected', [])} className="px-3 py-1.5 border border-[#E5E3DC] text-xs">Reject</button>
                        <button type="button" onClick={() => void onReviewStaff(app, 'suspended', selectedPerms)} className="px-3 py-1.5 border border-[#E5E3DC] text-xs">Suspend</button>
                        <button type="button" onClick={() => void onReviewStaff(app, 'revoked', [])} className="px-3 py-1.5 border border-[#FECACA] text-[#DC2626] text-xs">Revoke</button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border border-[#E5E3DC] bg-white p-6 space-y-3">
        <h3 className="font-editorial text-xl">Active Staff Registry ({staffAccounts.length})</h3>
        {staffAccounts.map((sa) => (
          <div key={sa.uid} className="flex flex-wrap justify-between border-b border-[#EFECE5] py-2.5 last:border-b-0 text-xs">
            <span>{sa.email} ({sa.role})</span>
            <span className="text-[#5E5C56]">{sa.status} · {sa.permissions.join(', ') || 'none'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

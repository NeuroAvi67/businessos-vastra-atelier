import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Order, Product, UserProfile } from '../../types';
import { computeAnalyticsFromData, formatINR, formatLocaleDate } from '../../lib/commerce';

interface AdminOverviewProps {
  orders: Order[];
  products: Product[];
  profiles: UserProfile[];
  mode: 'overview' | 'analytics';
}

export function AdminOverview({ orders, products, profiles, mode }: AdminOverviewProps) {
  const stats = computeAnalyticsFromData(orders, products, 5);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#E5E3DC] bg-white p-5 space-y-1">
          <p className="text-xs text-[#5E5C56]">Total Revenue</p>
          <p className="text-2xl font-semibold tabular-nums">{formatINR(stats.totalRevenueInr)}</p>
        </div>
        <div className="border border-[#E5E3DC] bg-white p-5 space-y-1">
          <p className="text-xs text-[#5E5C56]">Orders Placed</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.totalOrders}</p>
        </div>
        <div className="border border-[#E5E3DC] bg-white p-5 space-y-1">
          <p className="text-xs text-[#5E5C56]">Average Order Value</p>
          <p className="text-2xl font-semibold tabular-nums">{formatINR(stats.averageOrderValueInr)}</p>
        </div>
        <div className="border border-[#E5E3DC] bg-white p-5 space-y-1">
          <p className="text-xs text-[#5E5C56]">Low-Stock Variants (≤5)</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.lowStockVariantsCount}</p>
        </div>
      </div>

      {/* Revenue Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl">Sales Revenue Trend</h2>
            <span className="text-xs text-[#5E5C56]">Computed from stored orders</span>
          </div>
          {stats.revenueByDay.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#5E5C56] border border-dashed border-[#E5E3DC]">
              No order revenue recorded yet. Completed orders will plot here automatically.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.revenueByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5E5C56' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5E5C56' }} />
                  <Tooltip formatter={(val) => formatINR(Number(val ?? 0))} />
                  <Area type="monotone" dataKey="revenue" stroke="#141413" fill="#EFECE5" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4">
          <h2 className="font-editorial text-xl">Popular Products</h2>
          {stats.topProducts.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#5E5C56] border border-dashed border-[#E5E3DC]">
              Product sales rankings will appear once orders are placed.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.topProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#5E5C56' }} />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11, fill: '#141413' }} />
                  <Tooltip formatter={(val) => formatINR(Number(val ?? 0))} />
                  <Bar dataKey="revenueInr" fill="#141413" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {mode === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Low Stock Alerts */}
          <div className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-4">
            <h2 className="font-editorial text-xl">Low-Stock Alerts</h2>
            {stats.lowStockItems.length === 0 ? (
              <p className="text-sm text-[#5E5C56]">All variants are comfortably stocked.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                      <th className="py-2 font-medium">Variant</th>
                      <th className="py-2 font-medium">SKU</th>
                      <th className="py-2 font-medium text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.lowStockItems.slice(0, 8).map((item) => (
                      <tr key={item.sku} className="border-b border-[#EFECE5] last:border-b-0">
                        <td className="py-2.5 pr-2">
                          <p className="font-medium text-[#141413]">{item.productName}</p>
                          <p className="text-[#5E5C56]">{item.size} · {item.color}</p>
                        </td>
                        <td className="py-2.5 font-mono text-[#5E5C56]">{item.sku}</td>
                        <td className={`py-2.5 text-right tabular-nums font-semibold ${item.stock === 0 ? 'text-[#DC2626]' : 'text-[#D97706]'}`}>
                          {item.stock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Orders & Customer Activity */}
          <div className="lg:col-span-7 border border-[#E5E3DC] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl">Recent Orders & Customer Activity</h2>
              <span className="text-xs text-[#5E5C56] tabular-nums">{profiles.length} registered profiles</span>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-[#5E5C56]">No customer orders recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E3DC] text-[#5E5C56] text-left">
                      <th className="py-2 font-medium">Order</th>
                      <th className="py-2 font-medium">Customer</th>
                      <th className="py-2 font-medium">Status</th>
                      <th className="py-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 6).map((ord) => (
                      <tr key={ord.id} className="border-b border-[#EFECE5] last:border-b-0">
                        <td className="py-2.5 font-mono">{ord.orderNumber}</td>
                        <td className="py-2.5">
                          <p className="font-medium">{ord.customerName}</p>
                          <p className="text-[#5E5C56]">{formatLocaleDate(ord.createdAt, 'en')}</p>
                        </td>
                        <td className="py-2.5 capitalize">{ord.orderStatus}</td>
                        <td className="py-2.5 text-right tabular-nums font-medium">{formatINR(ord.totalInr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

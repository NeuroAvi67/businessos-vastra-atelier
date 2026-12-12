import type {
  CartItem,
  Coupon,
  InventoryMovement,
  Locale,
  Order,
  Product,
  StaffPermission,
  UserRole,
} from '../types';

export const PRIVILEGED_ADMIN_EMAIL = 'neuroavi67@gmail.com';
export const GST_RATE = 0.12;
export const FREE_STANDARD_SHIPPING_THRESHOLD_INR = 5000;
export const STANDARD_SHIPPING_FEE_INR = 150;
export const EXPRESS_SHIPPING_FEE_INR = 250;

export function formatINR(amount: number, locale: Locale = 'en'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatLocaleDate(iso: string, locale: Locale = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function getEffectiveProductPrice(product: Product, variantSku?: string): number {
  const variant = variantSku ? product.variants.find((v) => v.sku === variantSku) : undefined;
  if (variant?.priceOverrideInr !== undefined && variant.priceOverrideInr > 0) {
    return variant.priceOverrideInr;
  }
  if (product.discountedPriceInr !== undefined && product.discountedPriceInr > 0 && product.discountedPriceInr < product.priceInr) {
    return product.discountedPriceInr;
  }
  return product.priceInr;
}

export function getTotalProductStock(product: Product): number {
  return product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
}

export function checkVariantAvailability(
  product: Product,
  variantSku: string,
  requestedQty: number,
  existingCartQty = 0
): { available: boolean; remainingStock: number; reason?: string } {
  if (product.status !== 'published') {
    return { available: false, remainingStock: 0, reason: 'Product is not currently published.' };
  }
  const variant = product.variants.find((v) => v.sku === variantSku);
  if (!variant) {
    return { available: false, remainingStock: 0, reason: 'Selected variant does not exist.' };
  }
  if (requestedQty <= 0 || !Number.isInteger(requestedQty)) {
    return { available: false, remainingStock: variant.stock, reason: 'Quantity must be a positive integer.' };
  }
  if (variant.stock <= 0) {
    return { available: false, remainingStock: 0, reason: 'This variant is currently out of stock.' };
  }
  if (requestedQty + existingCartQty > variant.stock) {
    return {
      available: false,
      remainingStock: variant.stock,
      reason: `Only ${variant.stock} unit(s) available for ${variant.size} / ${variant.color}.`,
    };
  }
  return { available: true, remainingStock: variant.stock };
}

export interface CouponValidationResult {
  valid: boolean;
  discountInr: number;
  reason?: string;
}

export function validateCoupon(
  coupon: Coupon | undefined,
  items: CartItem[],
  nowIso: string = new Date().toISOString()
): CouponValidationResult {
  if (!coupon) {
    return { valid: false, discountInr: 0, reason: 'Coupon code not found.' };
  }
  if (!coupon.active) {
    return { valid: false, discountInr: 0, reason: 'This coupon is currently inactive.' };
  }
  if (new Date(coupon.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return { valid: false, discountInr: 0, reason: 'This coupon has expired.' };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountInr: 0, reason: 'Coupon usage limit reached.' };
  }

  const eligibleItems = coupon.categoryId
    ? items.filter((item) => item.categoryId === coupon.categoryId)
    : items;

  if (eligibleItems.length === 0) {
    return { valid: false, discountInr: 0, reason: 'Coupon does not apply to items in your bag.' };
  }

  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const fullSubtotal = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);

  if (fullSubtotal < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum order of ${formatINR(coupon.minOrderInr)} required.`,
    };
  }

  let discountInr = 0;
  if (coupon.type === 'percent') {
    discountInr = Math.round((eligibleSubtotal * coupon.value) / 100);
    if (coupon.maxDiscountInr && coupon.maxDiscountInr > 0) {
      discountInr = Math.min(discountInr, coupon.maxDiscountInr);
    }
  } else {
    discountInr = Math.min(coupon.value, eligibleSubtotal);
  }

  return { valid: true, discountInr: Math.max(0, discountInr) };
}

export interface OrderTotals {
  subtotalInr: number;
  discountInr: number;
  taxInr: number;
  shippingInr: number;
  totalInr: number;
  couponError?: string;
}

export function calculateOrderTotals(
  items: CartItem[],
  coupon: Coupon | undefined,
  deliveryOption: 'standard' | 'express',
  nowIso: string = new Date().toISOString()
): OrderTotals {
  const subtotalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  let discountInr = 0;
  let couponError: string | undefined;

  if (coupon) {
    const res = validateCoupon(coupon, items, nowIso);
    if (res.valid) {
      discountInr = res.discountInr;
    } else {
      couponError = res.reason;
    }
  }

  const taxableInr = Math.max(0, subtotalInr - discountInr);
  const taxInr = Math.round(taxableInr * GST_RATE);

  let shippingInr = 0;
  if (items.length > 0) {
    if (deliveryOption === 'express') {
      shippingInr = EXPRESS_SHIPPING_FEE_INR;
    } else {
      shippingInr =
        taxableInr >= FREE_STANDARD_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_FEE_INR;
    }
  }

  const totalInr = taxableInr + taxInr + shippingInr;
  return { subtotalInr, discountInr, taxInr, shippingInr, totalInr, couponError };
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleaned = phoneDigits.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${cleaned}?text=${encoded}`;
}

export function formatProductEnquiryMessage(
  product: Product,
  variantSku: string,
  locale: Locale = 'en'
): string {
  const variant = product.variants.find((v) => v.sku === variantSku) ?? product.variants[0];
  const price = formatINR(getEffectiveProductPrice(product, variant?.sku), locale);
  if (locale === 'hi') {
    return `नमस्ते Vastra Atelier, मुझे "${product.nameHi || product.nameEn}" (${variant?.size ?? ''} / ${variant?.color ?? ''}, SKU: ${variant?.sku ?? product.sku}, मूल्य: ${price}) के बारे में जानकारी चाहिए।`;
  }
  return `Hello Vastra Atelier, I would like to enquire about "${product.nameEn}" (Size: ${variant?.size ?? 'Standard'}, Shade: ${variant?.color ?? 'Default'}, SKU: ${variant?.sku ?? product.sku}, Price: ${price}).`;
}

export function formatCartEnquiryMessage(
  items: CartItem[],
  totalInr: number,
  locale: Locale = 'en'
): string {
  const lines = items.map(
    (item, idx) =>
      `${idx + 1}. ${item.productName} (${item.size}/${item.color}, SKU: ${item.variantSku}) x${item.quantity} — ${formatINR(item.unitPriceInr * item.quantity, locale)}`
  );
  if (locale === 'hi') {
    return `नमस्ते Vastra Atelier, मैं निम्नलिखित बैग आइटम्स पर ऑर्डर/सहायता चाहता हूँ:\n${lines.join('\n')}\nअनुमानित कुल: ${formatINR(totalInr, locale)}`;
  }
  return `Hello Vastra Atelier, I would like to enquire / order these items from my bag:\n${lines.join('\n')}\nEstimated Total: ${formatINR(totalInr, locale)}`;
}

export type GovernanceAction =
  | 'view_dashboard'
  | 'manage_products_draft'
  | 'publish_live'
  | 'manage_inventory'
  | 'manage_orders'
  | 'manage_marketing'
  | 'manage_support'
  | 'manage_theme_draft'
  | 'manage_staff'
  | 'rollback_version'
  | 'use_ai_studio';

export function canPerformAction(
  role: UserRole,
  staffStatus: 'approved' | 'suspended' | 'revoked' | null,
  permissions: StaffPermission[],
  action: GovernanceAction
): boolean {
  if (role === 'admin') return true;
  if (role !== 'staff' || staffStatus !== 'approved') return false;

  switch (action) {
    case 'view_dashboard':
      return permissions.length > 0;
    case 'manage_products_draft':
    case 'use_ai_studio':
      return permissions.includes('manage_products');
    case 'manage_inventory':
      return permissions.includes('manage_inventory');
    case 'manage_orders':
      return permissions.includes('manage_orders');
    case 'manage_marketing':
      return permissions.includes('manage_marketing');
    case 'manage_support':
      return permissions.includes('manage_support');
    case 'manage_theme_draft':
      return permissions.includes('manage_theme');
    case 'publish_live':
    case 'manage_staff':
    case 'rollback_version':
      return false; // Strictly privileged Admin only
    default:
      return false;
  }
}

export function generateOrderNumber(now: Date = new Date()): string {
  const yyyy = now.getUTCFullYear().toString().slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VA-${yyyy}${mm}${dd}-${rand}`;
}

export interface AnalyticsSummary {
  totalRevenueInr: number;
  totalOrders: number;
  averageOrderValueInr: number;
  lowStockVariantsCount: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  topProducts: { productId: string; name: string; unitsSold: number; revenueInr: number }[];
  lowStockItems: { productId: string; productName: string; sku: string; size: string; color: string; stock: number }[];
}

export function computeAnalyticsFromData(
  orders: Order[],
  products: Product[],
  lowStockThreshold = 5
): AnalyticsSummary {
  const validOrders = orders.filter((o) => o.orderStatus !== 'cancelled');
  const totalRevenueInr = validOrders.reduce((sum, o) => sum + o.totalInr, 0);
  const totalOrders = validOrders.length;
  const averageOrderValueInr = totalOrders > 0 ? Math.round(totalRevenueInr / totalOrders) : 0;

  const dayMap = new Map<string, { revenue: number; orders: number }>();
  const productMap = new Map<string, { name: string; unitsSold: number; revenueInr: number }>();

  for (const order of validOrders) {
    const dayKey = order.createdAt.slice(0, 10);
    const existingDay = dayMap.get(dayKey) ?? { revenue: 0, orders: 0 };
    existingDay.revenue += order.totalInr;
    existingDay.orders += 1;
    dayMap.set(dayKey, existingDay);

    for (const item of order.items) {
      const existingProd = productMap.get(item.productId) ?? {
        name: item.productName,
        unitsSold: 0,
        revenueInr: 0,
      };
      existingProd.unitsSold += item.quantity;
      existingProd.revenueInr += item.unitPriceInr * item.quantity;
      productMap.set(item.productId, existingProd);
    }
  }

  const revenueByDay = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({ date, revenue: val.revenue, orders: val.orders }));

  const topProducts = Array.from(productMap.entries())
    .map(([productId, val]) => ({ productId, ...val }))
    .sort((a, b) => b.revenueInr - a.revenueInr)
    .slice(0, 5);

  const lowStockItems: AnalyticsSummary['lowStockItems'] = [];
  for (const p of products) {
    for (const v of p.variants) {
      if (v.stock <= lowStockThreshold) {
        lowStockItems.push({
          productId: p.id,
          productName: p.nameEn,
          sku: v.sku,
          size: v.size,
          color: v.color,
          stock: v.stock,
        });
      }
    }
  }

  return {
    totalRevenueInr,
    totalOrders,
    averageOrderValueInr,
    lowStockVariantsCount: lowStockItems.length,
    revenueByDay,
    topProducts,
    lowStockItems,
  };
}

export function createInventoryMovementRecord(params: {
  productId: string;
  productName: string;
  variantSku: string;
  previousStock: number;
  delta: number;
  reason: InventoryMovement['reason'];
  note?: string;
  actorUid: string;
  actorEmail: string;
}): InventoryMovement {
  const newStock = Math.max(0, params.previousStock + params.delta);
  return {
    id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    productId: params.productId,
    productName: params.productName,
    variantSku: params.variantSku,
    delta: params.delta,
    previousStock: params.previousStock,
    newStock,
    reason: params.reason,
    note: params.note ?? '',
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    createdAt: new Date().toISOString(),
  };
}

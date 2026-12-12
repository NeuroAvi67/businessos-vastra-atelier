import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  calculateOrderTotals,
  canPerformAction,
  checkVariantAvailability,
  computeAnalyticsFromData,
  formatINR,
  formatProductEnquiryMessage,
  validateCoupon,
} from './commerce';
import type { CartItem, Coupon, Order, Product } from '../types';

const sampleProduct: Product = {
  id: 'prod_1',
  slug: 'mulberry-silk-kurta',
  sku: 'VA-SK-01',
  nameEn: 'Ivory Mulberry Silk Kurta',
  nameHi: 'आइवरी मलबरी सिल्क कुर्ता',
  descriptionEn: 'Handwoven mulberry silk tunic.',
  categoryId: 'cat_kurtas',
  priceInr: 8400,
  discountedPriceInr: 7200,
  fabric: '100% Bhagalpuri Mulberry Silk',
  careInstructions: 'Dry clean only.',
  tags: ['silk', 'ivory'],
  images: ['/src/assets/images/product_silk_kurta_ivory_1797091395560.jpg'],
  variants: [
    { sku: 'VA-SK-01-S', size: 'S', color: 'Ivory', colorHex: '#F4F1EA', stock: 4 },
    { sku: 'VA-SK-01-M', size: 'M', color: 'Ivory', colorHex: '#F4F1EA', stock: 0 },
  ],
  featured: true,
  newArrival: true,
  bestSeller: true,
  status: 'published',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

const sampleCart: CartItem[] = [
  {
    productId: 'prod_1',
    variantSku: 'VA-SK-01-S',
    productName: 'Ivory Mulberry Silk Kurta',
    size: 'S',
    color: 'Ivory',
    imageUrl: '/src/assets/images/product_silk_kurta_ivory_1797091395560.jpg',
    unitPriceInr: 7200,
    categoryId: 'cat_kurtas',
    quantity: 1,
  },
];

test('formatINR formats Indian Rupee currency with tabular precision', () => {
  assert.equal(formatINR(12450, 'en'), '₹12,450');
  assert.equal(formatINR(0, 'en'), '₹0');
});

test('checkVariantAvailability enforces variant stock and published status', () => {
  const ok = checkVariantAvailability(sampleProduct, 'VA-SK-01-S', 2, 1);
  assert.equal(ok.available, true);

  const over = checkVariantAvailability(sampleProduct, 'VA-SK-01-S', 3, 2);
  assert.equal(over.available, false);

  const zero = checkVariantAvailability(sampleProduct, 'VA-SK-01-M', 1, 0);
  assert.equal(zero.available, false);

  const draftProd = { ...sampleProduct, status: 'draft' as const };
  assert.equal(checkVariantAvailability(draftProd, 'VA-SK-01-S', 1).available, false);
});

test('validateCoupon enforces expiry, minimum order, category, and percentage cap', () => {
  const coupon: Coupon = {
    id: 'c1',
    code: 'ATELIER10',
    type: 'percent',
    value: 10,
    minOrderInr: 5000,
    maxDiscountInr: 600,
    usageLimit: 100,
    usedCount: 5,
    expiresAt: '2027-12-31T23:59:59Z',
    active: true,
    updatedAt: '2026-12-01T00:00:00Z',
  };

  const valid = validateCoupon(coupon, sampleCart, '2026-12-12T00:00:00Z');
  assert.equal(valid.valid, true);
  assert.equal(valid.discountInr, 600); // 10% of 7200 = 720, capped at 600

  const expired = validateCoupon({ ...coupon, expiresAt: '2025-01-01T00:00:00Z' }, sampleCart, '2026-12-12T00:00:00Z');
  assert.equal(expired.valid, false);

  const wrongCat = validateCoupon({ ...coupon, categoryId: 'cat_blazers' }, sampleCart, '2026-12-12T00:00:00Z');
  assert.equal(wrongCat.valid, false);
});

test('calculateOrderTotals computes discount, 12% GST, and complimentary/express shipping', () => {
  const coupon: Coupon = {
    id: 'c2',
    code: 'FLAT1000',
    type: 'fixed',
    value: 1000,
    minOrderInr: 3000,
    usageLimit: 10,
    usedCount: 0,
    expiresAt: '2027-12-31T23:59:59Z',
    active: true,
    updatedAt: '2026-12-01T00:00:00Z',
  };

  const stdTotals = calculateOrderTotals(sampleCart, coupon, 'standard', '2026-12-12T00:00:00Z');
  // subtotal 7200 - 1000 = 6200 taxable; 12% GST = 744; >= 5000 => 0 shipping; total = 6944
  assert.equal(stdTotals.subtotalInr, 7200);
  assert.equal(stdTotals.discountInr, 1000);
  assert.equal(stdTotals.taxInr, 744);
  assert.equal(stdTotals.shippingInr, 0);
  assert.equal(stdTotals.totalInr, 6944);

  const expTotals = calculateOrderTotals(sampleCart, undefined, 'express', '2026-12-12T00:00:00Z');
  assert.equal(expTotals.shippingInr, 250);
  assert.equal(expTotals.totalInr, 7200 + Math.round(7200 * 0.12) + 250);
});

test('canPerformAction blocks customers and prevents staff from admin-only publishing or staff approval', () => {
  assert.equal(canPerformAction('customer', null, [], 'view_dashboard'), false);
  assert.equal(canPerformAction('staff', 'suspended', ['manage_products'], 'manage_products_draft'), false);
  assert.equal(canPerformAction('staff', 'approved', ['manage_products'], 'manage_products_draft'), true);
  assert.equal(canPerformAction('staff', 'approved', ['manage_products', 'manage_theme'], 'publish_live'), false);
  assert.equal(canPerformAction('staff', 'approved', ['manage_products'], 'manage_staff'), false);
  assert.equal(canPerformAction('staff', 'approved', ['manage_products'], 'rollback_version'), false);
  assert.equal(canPerformAction('admin', null, [], 'publish_live'), true);
  assert.equal(canPerformAction('admin', null, [], 'manage_staff'), true);
});

test('WhatsApp builder and analytics aggregator produce accurate outputs', () => {
  const msg = formatProductEnquiryMessage(sampleProduct, 'VA-SK-01-S', 'en');
  assert.match(msg, /Ivory Mulberry Silk Kurta/);
  assert.match(msg, /VA-SK-01-S/);

  const url = buildWhatsAppUrl('+91 98201 12345', msg);
  assert.ok(url.startsWith('https://wa.me/919820112345?text='));

  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'VA-261212-1001',
      customerUid: 'u1',
      customerEmail: 'a@example.com',
      customerName: 'Asha',
      shippingAddress: {
        id: 'a1',
        label: 'Home',
        recipientName: 'Asha',
        phone: '9999999999',
        line1: '12 Marine Drive',
        city: 'Mumbai',
        state: 'MH',
        postalCode: '400001',
      },
      deliveryOption: 'standard',
      items: [
        {
          productId: 'prod_1',
          productName: 'Ivory Mulberry Silk Kurta',
          variantSku: 'VA-SK-01-S',
          size: 'S',
          color: 'Ivory',
          unitPriceInr: 7200,
          quantity: 1,
          imageUrl: sampleProduct.images[0],
        },
      ],
      subtotalInr: 7200,
      discountInr: 0,
      taxInr: 864,
      shippingInr: 0,
      totalInr: 8064,
      paymentChannel: 'razorpay_online',
      paymentStatus: 'verified',
      orderStatus: 'confirmed',
      createdAt: '2026-12-10T12:00:00Z',
      updatedAt: '2026-12-10T12:00:00Z',
    },
  ];

  const stats = computeAnalyticsFromData(orders, [sampleProduct], 5);
  assert.equal(stats.totalRevenueInr, 8064);
  assert.equal(stats.totalOrders, 1);
  assert.equal(stats.lowStockVariantsCount, 2); // stock 4 and stock 0 are both <= 5
});

export type Locale = 'en' | 'hi';

export type UserRole = 'customer' | 'staff' | 'admin';

export type StaffRole = 'merchandiser' | 'inventory_manager' | 'support_agent';

export type StaffPermission =
  | 'manage_products'
  | 'manage_inventory'
  | 'manage_orders'
  | 'manage_marketing'
  | 'manage_support'
  | 'manage_theme';

export type StaffApplicationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'revoked';

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  locale: Locale;
  role: UserRole;
  addresses: Address[];
  wishlist: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffApplication {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  requestedRole: StaffRole;
  note: string;
  status: StaffApplicationStatus;
  permissions: StaffPermission[];
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAccount {
  uid: string;
  email: string;
  role: StaffRole;
  status: 'approved' | 'suspended' | 'revoked';
  permissions: StaffPermission[];
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn?: string;
  descriptionHi?: string;
  active: boolean;
  updatedAt: string;
}

export interface Collection {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  subtitleEn?: string;
  subtitleHi?: string;
  imageUrl: string;
  featured: boolean;
  updatedAt: string;
}

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  priceOverrideInr?: number;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  nameEn: string;
  nameHi: string;
  shortDescriptionEn?: string;
  descriptionEn: string;
  descriptionHi?: string;
  categoryId: string;
  collectionId?: string;
  priceInr: number;
  discountedPriceInr?: number;
  fabric: string;
  careInstructions: string;
  tags: string[];
  images: string[];
  variants: ProductVariant[];
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  status: 'draft' | 'published';
  seoTitle?: string;
  seoDescription?: string;
  aiGenerated?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  variantSku: string;
  productName: string;
  size: string;
  color: string;
  imageUrl: string;
  unitPriceInr: number;
  categoryId: string;
  quantity: number;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  categoryId?: string;
  active: boolean;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  variantSku: string;
  size: string;
  color: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  shippingAddress: Address;
  deliveryOption: 'standard' | 'express';
  items: OrderItem[];
  subtotalInr: number;
  discountInr: number;
  taxInr: number;
  shippingInr: number;
  totalInr: number;
  couponCode?: string;
  paymentChannel: 'razorpay_online' | 'whatsapp_cod';
  paymentStatus: 'pending' | 'verified' | 'failed' | 'refund_requested' | 'refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  orderStatus: 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  trackingCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName?: string;
  variantSku: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: 'restock' | 'sale' | 'adjustment' | 'return' | 'damaged';
  note?: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  authorUid: string;
  authorName: string;
  authorCity?: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  moderationStatus: 'pending' | 'approved' | 'rejected';
  reportedCount: number;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  customerUid: string;
  customerName: string;
  phone?: string;
  productId?: string;
  productName?: string;
  variantSummary?: string;
  channel: 'whatsapp' | 'contact_form';
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
}

export interface WebsiteSetting {
  id: 'draft' | 'live';
  brandName: string;
  announcementEn: string;
  announcementHi: string;
  heroHeadlineEn: string;
  heroHeadlineHi: string;
  heroSubheadlineEn?: string;
  heroSubheadlineHi?: string;
  heroImageUrl?: string;
  accentColor: string;
  surfaceColor: string;
  typographyPreset: 'editorial_serif' | 'modern_sans';
  gridColumns: number;
  whatsappNumber: string;
  contactEmail?: string;
  footerTaglineEn?: string;
  footerTaglineHi?: string;
  versionNumber: number;
  updatedAt: string;
}

export interface PublishedVersion {
  id: string;
  versionNumber: number;
  summary: string;
  themeSnapshot: WebsiteSetting;
  publishedProductCount: number;
  publishedByUid: string;
  publishedByEmail: string;
  createdAt: string;
}

export interface AdminActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  recipientEmail: string;
  type: 'order_confirmation' | 'order_update' | 'staff_update' | 'low_stock' | 'enquiry';
  subject: string;
  body: string;
  deliveryStatus: 'sent' | 'queued_sandbox' | 'failed';
  createdAt: string;
}

export interface AIProductStudioResult {
  title: string;
  shortDescription: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  suggestedCategory: string;
  promotionalCopy: string;
  imageAltText: string;
}

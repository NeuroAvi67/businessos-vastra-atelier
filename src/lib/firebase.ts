import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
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
  UserProfile,
  WebsiteSetting,
} from '../types';
import { PRIVILEGED_ADMIN_EMAIL } from './commerce';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGooglePopup(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function isPrivilegedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === PRIVILEGED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function syncUserProfileOnLogin(user: User): Promise<UserProfile> {
  const path = `profiles/${user.uid}`;
  const now = new Date().toISOString();
  const isAdmin = isPrivilegedAdminUser(user);

  try {
    const snap = await getDoc(doc(db, 'profiles', user.uid));
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      if (isAdmin && existing.role !== 'admin') {
        await updateDoc(doc(db, 'profiles', user.uid), { role: 'admin', updatedAt: now });
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: user.email ?? '',
          role: 'admin',
          createdAt: now,
        });
        return { ...existing, role: 'admin', updatedAt: now };
      }
      return existing;
    }

    const freshProfile: UserProfile = {
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName ?? user.email?.split('@')[0] ?? 'Valued Guest',
      phone: '',
      locale: 'en',
      role: isAdmin ? 'admin' : 'customer',
      addresses: [],
      wishlist: [],
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'profiles', user.uid), freshProfile);
    if (isAdmin) {
      await setDoc(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: user.email ?? '',
        role: 'admin',
        createdAt: now,
      });
    }
    return freshProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStaffAccount(uid: string): Promise<StaffAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'staffAccounts', uid));
    return snap.exists() ? (snap.data() as StaffAccount) : null;
  } catch {
    return null;
  }
}

export async function fetchMyStaffApplications(uid: string): Promise<StaffApplication[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'staffApplications'), where('uid', '==', uid), limit(20))
    );
    return snap.docs
      .map((d) => d.data() as StaffApplication)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchPublicStorefrontData(): Promise<{
  products: Product[];
  categories: Category[];
  collections: Collection[];
  reviews: Review[];
  coupons: Coupon[];
  liveSettings: WebsiteSetting | null;
}> {
  const [prodSnap, catSnap, colSnap, revSnap, coupSnap, liveSnap] = await Promise.all([
    getDocs(query(collection(db, 'products'), where('status', '==', 'published'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'categories'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'collections'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'reviews'), where('moderationStatus', '==', 'approved'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'coupons'), where('active', '==', true), limit(25))).catch(() => null),
    getDoc(doc(db, 'websiteSettings', 'live')).catch(() => null),
  ]);

  return {
    products: prodSnap ? prodSnap.docs.map((d) => d.data() as Product) : [],
    categories: catSnap ? catSnap.docs.map((d) => d.data() as Category) : [],
    collections: colSnap ? colSnap.docs.map((d) => d.data() as Collection) : [],
    reviews: revSnap ? revSnap.docs.map((d) => d.data() as Review) : [],
    coupons: coupSnap ? coupSnap.docs.map((d) => d.data() as Coupon) : [],
    liveSettings: liveSnap && liveSnap.exists() ? (liveSnap.data() as WebsiteSetting) : null,
  };
}

export async function fetchAllProductsForWorkspace(): Promise<Product[]> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(100)));
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function saveProductDoc(product: Product): Promise<void> {
  try {
    await setDoc(doc(db, 'products', product.id), stripUndefined(product));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveCategoryDoc(category: Category): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', category.id), stripUndefined(category));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${category.id}`);
  }
}

export async function saveCollectionDoc(colItem: Collection): Promise<void> {
  try {
    await setDoc(doc(db, 'collections', colItem.id), stripUndefined(colItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${colItem.id}`);
  }
}

export async function saveProfileDoc(profile: UserProfile): Promise<void> {
  try {
    await setDoc(doc(db, 'profiles', profile.uid), stripUndefined(profile));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function createOrderWithInventoryReservation(
  order: Order,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const productSnaps = await Promise.all(
        order.items.map((item) => tx.get(doc(db, 'products', item.productId)))
      );

      const now = new Date().toISOString();
      const pendingWrites: { productRef: ReturnType<typeof doc>; updatedVariants: Product['variants']; movement: InventoryMovement }[] = [];

      for (let i = 0; i < order.items.length; i++) {
        const item = order.items[i];
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error(`Product ${item.productName} no longer exists.`);
        }
        const prod = snap.data() as Product;
        const variantIdx = prod.variants.findIndex((v) => v.sku === item.variantSku);
        if (variantIdx === -1) {
          throw new Error(`Variant ${item.variantSku} no longer exists.`);
        }
        const currentStock = prod.variants[variantIdx].stock;
        if (currentStock < item.quantity) {
          throw new Error(`Insufficient stock for ${item.productName} (${item.size}). Available: ${currentStock}`);
        }
        const nextStock = currentStock - item.quantity;
        const updatedVariants = prod.variants.map((v, idx) =>
          idx === variantIdx ? { ...v, stock: nextStock } : v
        );
        pendingWrites.push({
          productRef: doc(db, 'products', item.productId),
          updatedVariants,
          movement: {
            id: `mov_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
            productId: prod.id,
            productName: prod.nameEn,
            variantSku: item.variantSku,
            delta: -item.quantity,
            previousStock: currentStock,
            newStock: nextStock,
            reason: 'sale',
            note: `Order ${order.orderNumber}`,
            actorUid,
            actorEmail,
            createdAt: now,
          },
        });
      }

      for (const pw of pendingWrites) {
        tx.update(pw.productRef, { variants: pw.updatedVariants, updatedAt: now });
        tx.set(doc(db, 'inventoryMovements', pw.movement.id), stripUndefined(pw.movement));
      }

      tx.set(doc(db, 'orders', order.id), stripUndefined(order));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('customerUid', '==', uid), limit(50))
    );
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersForWorkspace(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatusDoc(
  orderId: string,
  patch: Partial<Pick<Order, 'orderStatus' | 'paymentStatus' | 'trackingCode' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), stripUndefined(patch));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function saveReviewDoc(review: Review): Promise<void> {
  try {
    await setDoc(doc(db, 'reviews', review.id), stripUndefined(review));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${review.id}`);
  }
}

export async function updateReviewModeration(
  reviewId: string,
  moderationStatus: Review['moderationStatus']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { moderationStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function reportReviewAbuse(reviewId: string, nextCount: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { reportedCount: nextCount });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function saveEnquiryDoc(enquiry: Enquiry): Promise<void> {
  try {
    await setDoc(doc(db, 'enquiries', enquiry.id), stripUndefined(enquiry));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `enquiries/${enquiry.id}`);
  }
}

export async function updateEnquiryStatusDoc(
  enquiryId: string,
  status: Enquiry['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${enquiryId}`);
  }
}

export async function saveCouponDoc(coupon: Coupon): Promise<void> {
  try {
    await setDoc(doc(db, 'coupons', coupon.id), stripUndefined(coupon));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupons/${coupon.id}`);
  }
}

export async function incrementCouponUsageDoc(couponId: string, nextUsedCount: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'coupons', couponId), {
      usedCount: nextUsedCount,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // non-fatal if seed coupon not yet persisted
  }
}

export async function deleteCouponDoc(couponId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${couponId}`);
  }
}

export async function submitStaffApplicationDoc(appData: StaffApplication): Promise<void> {
  try {
    await setDoc(doc(db, 'staffApplications', appData.id), stripUndefined(appData));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staffApplications/${appData.id}`);
  }
}

export async function saveStaffApplicationAndAccount(
  appData: StaffApplication,
  staffAccount: StaffAccount
): Promise<void> {
  try {
    await setDoc(doc(db, 'staffApplications', appData.id), stripUndefined(appData));
    await setDoc(doc(db, 'staffAccounts', staffAccount.uid), stripUndefined(staffAccount));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffAccounts/${staffAccount.uid}`);
  }
}

export async function saveWebsiteSettingDoc(setting: WebsiteSetting): Promise<void> {
  try {
    await setDoc(doc(db, 'websiteSettings', setting.id), stripUndefined(setting));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `websiteSettings/${setting.id}`);
  }
}

export async function savePublishedVersionDoc(version: PublishedVersion): Promise<void> {
  try {
    await setDoc(doc(db, 'publishedVersions', version.id), stripUndefined(version));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `publishedVersions/${version.id}`);
  }
}

export async function saveAuditLogDoc(log: AdminActivityLog): Promise<void> {
  try {
    await setDoc(doc(db, 'adminActivityLogs', log.id), stripUndefined(log));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminActivityLogs/${log.id}`);
  }
}

export async function saveNotificationDoc(notif: NotificationRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'notifications', notif.id), stripUndefined(notif));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notif.id}`);
  }
}

export async function recordInventoryAdjustment(
  product: Product,
  variantSku: string,
  delta: number,
  reason: InventoryMovement['reason'],
  note: string,
  actorUid: string,
  actorEmail: string
): Promise<{ updatedProduct: Product; movement: InventoryMovement }> {
  const idx = product.variants.findIndex((v) => v.sku === variantSku);
  if (idx === -1) throw new Error('Variant not found');
  const prev = product.variants[idx].stock;
  const next = Math.max(0, prev + delta);
  const now = new Date().toISOString();
  const updatedProduct: Product = {
    ...product,
    variants: product.variants.map((v, i) => (i === idx ? { ...v, stock: next } : v)),
    updatedAt: now,
  };
  const movement: InventoryMovement = {
    id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    productId: product.id,
    productName: product.nameEn,
    variantSku,
    delta,
    previousStock: prev,
    newStock: next,
    reason,
    note,
    actorUid,
    actorEmail,
    createdAt: now,
  };
  try {
    await setDoc(doc(db, 'products', product.id), stripUndefined(updatedProduct));
    await setDoc(doc(db, 'inventoryMovements', movement.id), stripUndefined(movement));
    return { updatedProduct, movement };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function fetchAdminWorkspaceCollections(): Promise<{
  staffApplications: StaffApplication[];
  staffAccounts: StaffAccount[];
  inventoryMovements: InventoryMovement[];
  reviews: Review[];
  enquiries: Enquiry[];
  coupons: Coupon[];
  publishedVersions: PublishedVersion[];
  auditLogs: AdminActivityLog[];
  notifications: NotificationRecord[];
  profiles: UserProfile[];
  draftSetting: WebsiteSetting | null;
}> {
  const [
    staffAppsSnap,
    staffAcctsSnap,
    invSnap,
    revSnap,
    enqSnap,
    coupSnap,
    verSnap,
    logSnap,
    notifSnap,
    profSnap,
    draftSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'staffApplications'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'staffAccounts'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'inventoryMovements'), orderBy('createdAt', 'desc'), limit(80))).catch(() => null),
    getDocs(query(collection(db, 'reviews'), limit(80))).catch(() => null),
    getDocs(query(collection(db, 'enquiries'), orderBy('createdAt', 'desc'), limit(60))).catch(() => null),
    getDocs(query(collection(db, 'coupons'), limit(40))).catch(() => null),
    getDocs(query(collection(db, 'publishedVersions'), orderBy('versionNumber', 'desc'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'adminActivityLogs'), orderBy('createdAt', 'desc'), limit(60))).catch(() => null),
    getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'profiles'), limit(50))).catch(() => null),
    getDoc(doc(db, 'websiteSettings', 'draft')).catch(() => null),
  ]);

  return {
    staffApplications: staffAppsSnap ? staffAppsSnap.docs.map((d) => d.data() as StaffApplication) : [],
    staffAccounts: staffAcctsSnap ? staffAcctsSnap.docs.map((d) => d.data() as StaffAccount) : [],
    inventoryMovements: invSnap ? invSnap.docs.map((d) => d.data() as InventoryMovement) : [],
    reviews: revSnap ? revSnap.docs.map((d) => d.data() as Review) : [],
    enquiries: enqSnap ? enqSnap.docs.map((d) => d.data() as Enquiry) : [],
    coupons: coupSnap ? coupSnap.docs.map((d) => d.data() as Coupon) : [],
    publishedVersions: verSnap ? verSnap.docs.map((d) => d.data() as PublishedVersion) : [],
    auditLogs: logSnap ? logSnap.docs.map((d) => d.data() as AdminActivityLog) : [],
    notifications: notifSnap ? notifSnap.docs.map((d) => d.data() as NotificationRecord) : [],
    profiles: profSnap ? profSnap.docs.map((d) => d.data() as UserProfile) : [],
    draftSetting: draftSnap && draftSnap.exists() ? (draftSnap.data() as WebsiteSetting) : null,
  };
}

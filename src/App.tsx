import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_COUPONS,
  SEED_HERO_IMAGE,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_WEBSITE_SETTINGS,
} from './data/seedCatalog';
import {
  auth,
  createOrderWithInventoryReservation,
  deleteCouponDoc,
  deleteProductDoc,
  fetchAdminWorkspaceCollections,
  fetchAllOrdersForWorkspace,
  fetchAllProductsForWorkspace,
  fetchMyStaffApplications,
  fetchPublicStorefrontData,
  fetchStaffAccount,
  fetchUserOrders,
  incrementCouponUsageDoc,
  isPrivilegedAdminUser,
  recordInventoryAdjustment,
  reportReviewAbuse,
  saveAuditLogDoc,
  saveCategoryDoc,
  saveCollectionDoc,
  saveCouponDoc,
  saveEnquiryDoc,
  saveNotificationDoc,
  saveProductDoc,
  saveProfileDoc,
  savePublishedVersionDoc,
  saveReviewDoc,
  saveStaffApplicationAndAccount,
  saveWebsiteSettingDoc,
  signInWithGooglePopup,
  signOutFirebase,
  submitStaffApplicationDoc,
  syncUserProfileOnLogin,
  updateEnquiryStatusDoc,
  updateOrderStatusDoc,
  updateReviewModeration,
} from './lib/firebase';
import { checkVariantAvailability, getEffectiveProductPrice } from './lib/commerce';
import type {
  AdminActivityLog,
  CartItem,
  Category,
  Collection,
  Coupon,
  Enquiry,
  InventoryMovement,
  Locale,
  NotificationRecord,
  Order,
  Product,
  PublishedVersion,
  Review,
  StaffAccount,
  StaffApplication,
  StaffPermission,
  StaffRole,
  UserProfile,
  WebsiteSetting,
} from './types';
import { AccountView } from './components/AccountView';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CatalogueView } from './components/CatalogueView';
import { CheckoutView } from './components/CheckoutView';
import { CinematicIntro } from './components/CinematicIntro';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductDetailView } from './components/ProductDetailView';
import { AboutView, ContactView, OrderTrackingView } from './components/StaticPages';
import { StorefrontHeader, type ActiveRoute } from './components/StorefrontHeader';
import { StorefrontHome } from './components/StorefrontHome';

const CART_STORAGE_KEY = 'businessos_vastra_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const skipIntroParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showIntro, setShowIntro] = useState(!skipIntroParam);
  const [locale, setLocale] = useState<Locale>('en');
  const [route, setRoute] = useState<ActiveRoute>('home');
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  // Storefront Data (seeded immediately, hydrated from Firestore)
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [collections, setCollections] = useState<Collection[]>(SEED_COLLECTIONS);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [liveTheme, setLiveTheme] = useState<WebsiteSetting>(SEED_WEBSITE_SETTINGS);
  const [draftTheme, setDraftTheme] = useState<WebsiteSetting>({ ...SEED_WEBSITE_SETTINGS, id: 'draft' });

  // Navigation / Selection State
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [collectionFilterId, setCollectionFilterId] = useState<string | undefined>(undefined);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);

  // Auth & Private State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [staffAccount, setStaffAccount] = useState<StaffAccount | null>(null);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [myStaffApps, setMyStaffApps] = useState<StaffApplication[]>([]);

  // Workspace Admin/Staff State
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [staffApplications, setStaffApplications] = useState<StaffApplication[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [publishedVersions, setPublishedVersions] = useState<PublishedVersion[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminActivityLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  // Load public storefront from Firestore on boot
  useEffect(() => {
    void (async () => {
      const pub = await fetchPublicStorefrontData();
      if (pub.products.length > 0) setProducts(pub.products);
      if (pub.categories.length > 0) setCategories(pub.categories);
      if (pub.collections.length > 0) setCollections(pub.collections);
      if (pub.reviews.length > 0) setReviews(pub.reviews);
      if (pub.coupons.length > 0) setCoupons(pub.coupons);
      if (pub.liveSettings) {
        setLiveTheme(pub.liveSettings);
        setDraftTheme({ ...pub.liveSettings, id: 'draft' });
      }
    })();
  }, []);

  // Auth listener & role-gated hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setStaffAccount(null);
        setUserOrders([]);
        setMyStaffApps([]);
        setAllOrders([]);
        return;
      }

      try {
        const syncedProfile = await syncUserProfileOnLogin(user);
        setProfile(syncedProfile);
        setLocale(syncedProfile.locale);

        const [ordersRes, staffAcct, ownStaffApps] = await Promise.all([
          fetchUserOrders(user.uid),
          fetchStaffAccount(user.uid),
          fetchMyStaffApplications(user.uid),
        ]);
        setUserOrders(ordersRes);
        setStaffAccount(staffAcct);
        setMyStaffApps(ownStaffApps);

        const adminUser = isPrivilegedAdminUser(user);
        const approvedStaff = staffAcct?.status === 'approved';
        if (adminUser || approvedStaff) {
          const [wsProducts, wsOrders, wsCollections] = await Promise.all([
            fetchAllProductsForWorkspace(),
            fetchAllOrdersForWorkspace(),
            fetchAdminWorkspaceCollections(),
          ]);
          if (wsProducts.length > 0) {
            setProducts(wsProducts);
          } else if (adminUser) {
            await Promise.all([
              ...SEED_CATEGORIES.map((c) => saveCategoryDoc(c)),
              ...SEED_COLLECTIONS.map((col) => saveCollectionDoc(col)),
              ...SEED_PRODUCTS.map((p) => saveProductDoc(p)),
              ...SEED_COUPONS.map((cp) => saveCouponDoc(cp)),
              ...SEED_REVIEWS.map((r) => saveReviewDoc(r)),
              saveWebsiteSettingDoc(SEED_WEBSITE_SETTINGS),
              saveWebsiteSettingDoc({ ...SEED_WEBSITE_SETTINGS, id: 'draft' }),
            ]).catch(() => undefined);
          }
          setAllOrders(wsOrders);
          setAllProfiles(wsCollections.profiles);
          setStaffApplications(wsCollections.staffApplications);
          setStaffAccounts(wsCollections.staffAccounts);
          setInventoryMovements(wsCollections.inventoryMovements);
          if (wsCollections.reviews.length > 0) setReviews(wsCollections.reviews);
          setEnquiries(wsCollections.enquiries);
          if (wsCollections.coupons.length > 0) setCoupons(wsCollections.coupons);
          setPublishedVersions(wsCollections.publishedVersions);
          setAuditLogs(wsCollections.auditLogs);
          setNotifications(wsCollections.notifications);
          if (wsCollections.draftSetting) setDraftTheme(wsCollections.draftSetting);
          if (wsCollections.staffApplications.length > 0) {
            setMyStaffApps(wsCollections.staffApplications.filter((a) => a.uid === user.uid));
          }
        }
      } catch (err) {
        console.error('Auth hydration error:', err);
      }
    });
    return unsub;
  }, []);

  const isPrivilegedAdmin = isPrivilegedAdminUser(firebaseUser);

  const appendAuditLog = async (
    action: string,
    targetType: string,
    targetId: string,
    details: string
  ) => {
    if (!firebaseUser || !profile) return;
    const log: AdminActivityLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorUid: firebaseUser.uid,
      actorEmail: profile.email,
      actorRole: isPrivilegedAdmin ? 'admin' : staffAccount?.role || 'staff',
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [log, ...prev]);
    await saveAuditLogDoc(log).catch(() => undefined);
  };

  const handleToggleLocale = async (next: Locale) => {
    setLocale(next);
    if (profile) {
      const updated = { ...profile, locale: next, updatedAt: new Date().toISOString() };
      setProfile(updated);
      await saveProfileDoc(updated).catch(() => undefined);
    }
  };

  const handleAddToCart = (product: Product, variantSku: string, quantity: number): string | null => {
    const existing = cart.find((i) => i.variantSku === variantSku);
    const check = checkVariantAvailability(product, variantSku, quantity, existing?.quantity ?? 0);
    if (!check.available) return check.reason || 'Unavailable';

    const variant = product.variants.find((v) => v.sku === variantSku)!;
    const unitPriceInr = getEffectiveProductPrice(product, variantSku);

    setCart((prev) => {
      if (existing) {
        return prev.map((item) =>
          item.variantSku === variantSku
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantSku,
          productName: locale === 'hi' ? product.nameHi : product.nameEn,
          size: variant.size,
          color: variant.color,
          imageUrl: product.images[0] || SEED_HERO_IMAGE,
          unitPriceInr,
          categoryId: product.categoryId,
          quantity,
        },
      ];
    });
    setCartOpen(true);
    return null;
  };

  const handleUpdateCartQty = (variantSku: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variantSku !== variantSku) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          const prod = products.find((p) => p.id === item.productId);
          const maxStock = prod?.variants.find((v) => v.sku === variantSku)?.stock ?? nextQty;
          return { ...item, quantity: Math.min(nextQty, maxStock) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!profile) {
      setRoute('account');
      return;
    }
    const exists = profile.wishlist.includes(productId);
    const nextWishlist = exists
      ? profile.wishlist.filter((id) => id !== productId)
      : [...profile.wishlist, productId];
    const updated = { ...profile, wishlist: nextWishlist, updatedAt: new Date().toISOString() };
    setProfile(updated);
    await saveProfileDoc(updated);
  };

  const handleLogEnquiry = async (params: {
    name: string;
    phone?: string;
    productId?: string;
    productName?: string;
    variantSummary?: string;
    channel: 'whatsapp' | 'contact_form';
    message: string;
  }) => {
    const enquiry: Enquiry = {
      id: `enq_${Date.now()}`,
      customerUid: firebaseUser?.uid || 'guest',
      customerName: params.name,
      ...(params.phone ? { phone: params.phone } : {}),
      ...(params.productId ? { productId: params.productId } : {}),
      ...(params.productName ? { productName: params.productName } : {}),
      ...(params.variantSummary ? { variantSummary: params.variantSummary } : {}),
      channel: params.channel,
      message: params.message,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setEnquiries((prev) => [enquiry, ...prev]);
    if (firebaseUser) {
      await saveEnquiryDoc(enquiry).catch(() => undefined);
    }
  };

  const handlePlaceOrder = async (order: Order) => {
    if (!firebaseUser || !profile) throw new Error('Sign in required.');
    await createOrderWithInventoryReservation(order, firebaseUser.uid, profile.email);
    setUserOrders((prev) => [order, ...prev]);
    setAllOrders((prev) => [order, ...prev]);
    // Update local product stock immediately
    setProducts((prev) =>
      prev.map((p) => {
        const orderedForProduct = order.items.filter((i) => i.productId === p.id);
        if (orderedForProduct.length === 0) return p;
        return {
          ...p,
          variants: p.variants.map((v) => {
            const match = orderedForProduct.find((i) => i.variantSku === v.sku);
            return match ? { ...v, stock: Math.max(0, v.stock - match.quantity) } : v;
          }),
        };
      })
    );

    if (order.couponCode) {
      const usedCoupon = coupons.find((c) => c.code.toUpperCase() === order.couponCode?.toUpperCase());
      if (usedCoupon) {
        const nextUsedCount = usedCoupon.usedCount + 1;
        setCoupons((prev) =>
          prev.map((c) => (c.id === usedCoupon.id ? { ...c, usedCount: nextUsedCount } : c))
        );
        void incrementCouponUsageDoc(usedCoupon.id, nextUsedCount);
      }
    }

    // Trigger transactional email notification
    const token = await firebaseUser.getIdToken();
    const emailSubject = `Order Confirmed: ${order.orderNumber} — ${liveTheme.brandName}`;
    const emailBody = `Thank you ${order.customerName}. Your order ${order.orderNumber} totaling ₹${order.totalInr} is ${order.orderStatus}. Tracking code: ${order.trackingCode}.`;
    const emailRes = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipientEmail: order.customerEmail,
        subject: emailSubject,
        body: emailBody,
      }),
    }).catch(() => null);
    const emailJson = emailRes ? ((await emailRes.json()) as { deliveryStatus?: NotificationRecord['deliveryStatus'] }) : {};
    const notif: NotificationRecord = {
      id: `notif_${Date.now()}`,
      recipientUid: order.customerUid,
      recipientEmail: order.customerEmail,
      type: 'order_confirmation',
      subject: emailSubject,
      body: emailBody,
      deliveryStatus: emailJson.deliveryStatus || 'queued_sandbox',
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [notif, ...prev]);
    await saveNotificationDoc(notif).catch(() => undefined);
  };

  const handleSeedFirestore = async () => {
    await Promise.all([
      ...SEED_CATEGORIES.map((c) => saveCategoryDoc(c)),
      ...SEED_COLLECTIONS.map((col) => saveCollectionDoc(col)),
      ...SEED_PRODUCTS.map((p) => saveProductDoc(p)),
      ...SEED_COUPONS.map((cp) => saveCouponDoc(cp)),
      ...SEED_REVIEWS.map((r) => saveReviewDoc(r)),
      saveWebsiteSettingDoc(SEED_WEBSITE_SETTINGS),
      saveWebsiteSettingDoc({ ...SEED_WEBSITE_SETTINGS, id: 'draft' }),
    ]);
    await appendAuditLog('seed_firestore', 'system', 'bootstrap', 'Seeded Vastra Atelier catalog and live settings');
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
        {showIntro && (
          <CinematicIntro
            brandName={liveTheme.brandName}
            heroImageUrl={liveTheme.heroImageUrl || SEED_HERO_IMAGE}
            headline={locale === 'hi' ? liveTheme.heroHeadlineHi : liveTheme.heroHeadlineEn}
            locale={locale}
            onEnter={() => setShowIntro(false)}
          />
        )}

        <StorefrontHeader
          settings={liveTheme}
          locale={locale}
          onToggleLocale={(next) => void handleToggleLocale(next)}
          activeRoute={route}
          onNavigate={(nextRoute) => {
            setRoute(nextRoute);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          showAnnouncement={showAnnouncement}
          onDismissAnnouncement={() => setShowAnnouncement(false)}
        />

        {route === 'home' && (
          <StorefrontHome
            settings={liveTheme}
            locale={locale}
            products={products}
            categories={categories}
            collections={collections}
            reviews={reviews}
            onOpenProduct={(p) => {
              setSelectedProduct(p);
              setRoute('product');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigate={(r) => setRoute(r)}
            onFilterCollection={(colId) => {
              setCollectionFilterId(colId);
              setRoute('catalogue');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {route === 'catalogue' && (
          <CatalogueView
            locale={locale}
            products={products}
            categories={categories}
            collections={collections}
            initialCollectionId={collectionFilterId}
            onClearCollectionFilter={() => setCollectionFilterId(undefined)}
            onOpenProduct={(p) => {
              setSelectedProduct(p);
              setRoute('product');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {route === 'product' && selectedProduct && (
          <ProductDetailView
            product={products.find((p) => p.id === selectedProduct.id) ?? selectedProduct}
            categories={categories}
            reviews={reviews}
            locale={locale}
            whatsappNumber={liveTheme.whatsappNumber}
            isWishlisted={Boolean(profile?.wishlist.includes(selectedProduct.id))}
            isSignedIn={Boolean(firebaseUser)}
            existingCartQtyForSku={(sku) => cart.find((i) => i.variantSku === sku)?.quantity ?? 0}
            onBack={() => setRoute('catalogue')}
            onAddToCart={handleAddToCart}
            onToggleWishlist={(pid) => void handleToggleWishlist(pid)}
            onLogWhatsAppEnquiry={(prod, variantSummary, msg) =>
              void handleLogEnquiry({
                name: profile?.displayName || 'WhatsApp Visitor',
                phone: profile?.phone,
                productId: prod.id,
                productName: prod.nameEn,
                variantSummary,
                channel: 'whatsapp',
                message: msg,
              })
            }
            onSubmitReview={async (productId, rating, comment, city) => {
              if (!firebaseUser || !profile) return;
              const verifiedPurchase = userOrders.some((o) =>
                o.items.some((i) => i.productId === productId)
              );
              const rev: Review = {
                id: `rev_${Date.now()}`,
                productId,
                authorUid: firebaseUser.uid,
                authorName: profile.displayName,
                ...(city ? { authorCity: city } : {}),
                rating,
                comment,
                verifiedPurchase,
                moderationStatus: 'pending',
                reportedCount: 0,
                createdAt: new Date().toISOString(),
              };
              setReviews((prev) => [rev, ...prev]);
              await saveReviewDoc(rev);
            }}
            onReportReview={async (reviewId) => {
              const target = reviews.find((r) => r.id === reviewId);
              if (!target) return;
              const nextCount = target.reportedCount + 1;
              setReviews((prev) =>
                prev.map((r) => (r.id === reviewId ? { ...r, reportedCount: nextCount } : r))
              );
              if (firebaseUser) {
                await reportReviewAbuse(reviewId, nextCount).catch(() => undefined);
              }
            }}
          />
        )}

        {route === 'checkout' && (
          <CheckoutView
            items={cart}
            products={products}
            coupons={coupons}
            profile={profile}
            locale={locale}
            whatsappNumber={liveTheme.whatsappNumber}
            getIdToken={async () => (firebaseUser ? firebaseUser.getIdToken() : null)}
            onSignIn={async () => {
              await signInWithGooglePopup();
            }}
            onSubmitOrder={handlePlaceOrder}
            onClearCart={() => setCart([])}
            onContinueShopping={() => setRoute('catalogue')}
            onViewOrders={() => setRoute('account')}
          />
        )}

        {route === 'account' && (
          <AccountView
            profile={profile}
            orders={userOrders}
            products={products}
            myStaffApplications={myStaffApps}
            locale={locale}
            onSignIn={async () => {
              await signInWithGooglePopup();
            }}
            onSignOut={async () => {
              await signOutFirebase();
            }}
            onUpdateProfile={async (next) => {
              setProfile(next);
              await saveProfileDoc(next);
            }}
            onCancelOrder={async (orderId) => {
              const now = new Date().toISOString();
              setUserOrders((prev) =>
                prev.map((o) => (o.id === orderId ? { ...o, orderStatus: 'cancelled', updatedAt: now } : o))
              );
              await updateOrderStatusDoc(orderId, { orderStatus: 'cancelled', updatedAt: now });
            }}
            onSubmitStaffApplication={async (fullName, requestedRole: StaffRole, note) => {
              if (!firebaseUser || !profile) return;
              const now = new Date().toISOString();
              const appDoc: StaffApplication = {
                id: `staffapp_${firebaseUser.uid}_${Date.now()}`,
                uid: firebaseUser.uid,
                email: profile.email,
                fullName,
                requestedRole,
                note,
                status: 'pending',
                permissions: [],
                createdAt: now,
                updatedAt: now,
              };
              setMyStaffApps((prev) => [appDoc, ...prev]);
              setStaffApplications((prev) => [appDoc, ...prev]);
              await submitStaffApplicationDoc(appDoc);
            }}
            onOpenProduct={(p) => {
              setSelectedProduct(p);
              setRoute('product');
            }}
          />
        )}

        {route === 'about' && <AboutView locale={locale} />}

        {route === 'contact' && (
          <ContactView
            locale={locale}
            whatsappNumber={liveTheme.whatsappNumber}
            contactEmail={liveTheme.contactEmail}
            onSubmitEnquiry={async (name, phone, msg) => {
              await handleLogEnquiry({
                name,
                phone,
                channel: 'contact_form',
                message: msg,
              });
            }}
          />
        )}

        {route === 'tracking' && <OrderTrackingView orders={userOrders} locale={locale} />}

        {route === 'admin' && (
          <AdminDashboard
            profile={profile}
            staffAccount={staffAccount}
            isPrivilegedAdmin={isPrivilegedAdmin}
            products={products}
            categories={categories}
            collections={collections}
            orders={allOrders}
            profiles={allProfiles}
            staffApplications={staffApplications}
            staffAccounts={staffAccounts}
            inventoryMovements={inventoryMovements}
            coupons={coupons}
            reviews={reviews}
            enquiries={enquiries}
            draftTheme={draftTheme}
            liveTheme={liveTheme}
            publishedVersions={publishedVersions}
            auditLogs={auditLogs}
            notifications={notifications}
            getIdToken={async () => (firebaseUser ? firebaseUser.getIdToken() : null)}
            onSignIn={async () => {
              await signInWithGooglePopup();
            }}
            onNavigateAccount={() => setRoute('account')}
            onSaveProduct={async (prod) => {
              setProducts((prev) => {
                const exists = prev.some((p) => p.id === prod.id);
                return exists ? prev.map((p) => (p.id === prod.id ? prod : p)) : [prod, ...prev];
              });
              await saveProductDoc(prod);
              await appendAuditLog('save_product', 'product', prod.id, `${prod.nameEn} (${prod.status})`);
            }}
            onDeleteProduct={async (productId) => {
              setProducts((prev) => prev.filter((p) => p.id !== productId));
              await deleteProductDoc(productId);
              await appendAuditLog('delete_product', 'product', productId, 'Deleted product');
            }}
            onSaveCategory={async (cat) => {
              setCategories((prev) => {
                const exists = prev.some((c) => c.id === cat.id);
                return exists ? prev.map((c) => (c.id === cat.id ? cat : c)) : [...prev, cat];
              });
              await saveCategoryDoc(cat);
              await appendAuditLog('save_category', 'category', cat.id, cat.nameEn);
            }}
            onSaveCollection={async (colItem) => {
              setCollections((prev) => {
                const exists = prev.some((c) => c.id === colItem.id);
                return exists ? prev.map((c) => (c.id === colItem.id ? colItem : c)) : [...prev, colItem];
              });
              await saveCollectionDoc(colItem);
              await appendAuditLog('save_collection', 'collection', colItem.id, colItem.titleEn);
            }}
            onAdjustInventory={async (prod, sku, delta, reason, note) => {
              if (!firebaseUser || !profile) return;
              const { updatedProduct, movement } = await recordInventoryAdjustment(
                prod,
                sku,
                delta,
                reason,
                note,
                firebaseUser.uid,
                profile.email
              );
              setProducts((prev) => prev.map((p) => (p.id === prod.id ? updatedProduct : p)));
              setInventoryMovements((prev) => [movement, ...prev]);
              await appendAuditLog('inventory_adjustment', 'product', prod.id, `${sku} delta ${delta} (${reason})`);
            }}
            onUpdateOrderStatus={async (orderId, orderStatus, paymentStatus, trackingCode) => {
              const now = new Date().toISOString();
              setAllOrders((prev) =>
                prev.map((o) =>
                  o.id === orderId ? { ...o, orderStatus, paymentStatus, updatedAt: now } : o
                )
              );
              await updateOrderStatusDoc(orderId, {
                orderStatus,
                paymentStatus,
                ...(trackingCode ? { trackingCode } : {}),
                updatedAt: now,
              });
              await appendAuditLog('update_order', 'order', orderId, `Order ${orderStatus}, Payment ${paymentStatus}`);
            }}
            onReviewStaff={async (appItem, decision, permissions: StaffPermission[]) => {
              if (!profile) return;
              const now = new Date().toISOString();
              const updatedApp: StaffApplication = {
                ...appItem,
                status: decision,
                permissions,
                reviewedBy: profile.email,
                updatedAt: now,
              };
              const staffAcct: StaffAccount = {
                uid: appItem.uid,
                email: appItem.email,
                role: appItem.requestedRole,
                status: decision === 'approved' ? 'approved' : decision === 'suspended' ? 'suspended' : 'revoked',
                permissions: decision === 'approved' ? permissions : [],
                updatedAt: now,
              };
              setStaffApplications((prev) => prev.map((a) => (a.id === appItem.id ? updatedApp : a)));
              setStaffAccounts((prev) => {
                const exists = prev.some((s) => s.uid === staffAcct.uid);
                return exists
                  ? prev.map((s) => (s.uid === staffAcct.uid ? staffAcct : s))
                  : [...prev, staffAcct];
              });
              await saveStaffApplicationAndAccount(updatedApp, staffAcct);
              await appendAuditLog('review_staff', 'staff', appItem.uid, `${appItem.email} -> ${decision}`);
            }}
            onSaveCoupon={async (coupon) => {
              setCoupons((prev) => {
                const exists = prev.some((c) => c.id === coupon.id);
                return exists ? prev.map((c) => (c.id === coupon.id ? coupon : c)) : [coupon, ...prev];
              });
              await saveCouponDoc(coupon);
              await appendAuditLog('save_coupon', 'coupon', coupon.id, coupon.code);
            }}
            onDeleteCoupon={async (couponId) => {
              setCoupons((prev) => prev.filter((c) => c.id !== couponId));
              await deleteCouponDoc(couponId);
            }}
            onModerateReview={async (reviewId, moderationStatus) => {
              setReviews((prev) =>
                prev.map((r) => (r.id === reviewId ? { ...r, moderationStatus } : r))
              );
              await updateReviewModeration(reviewId, moderationStatus);
              await appendAuditLog('moderate_review', 'review', reviewId, moderationStatus);
            }}
            onUpdateEnquiryStatus={async (enquiryId, status) => {
              setEnquiries((prev) =>
                prev.map((e) => (e.id === enquiryId ? { ...e, status } : e))
              );
              await updateEnquiryStatusDoc(enquiryId, status);
            }}
            onSaveDraftTheme={async (draft) => {
              setDraftTheme(draft);
              await saveWebsiteSettingDoc(draft);
              await appendAuditLog('save_theme_draft', 'websiteSettings', 'draft', 'Updated theme draft');
            }}
            onPublishLive={async (summary) => {
              if (!isPrivilegedAdmin || !firebaseUser || !profile) return;
              const now = new Date().toISOString();
              const nextVersionNum = liveTheme.versionNumber + 1;
              const nextLive: WebsiteSetting = {
                ...draftTheme,
                id: 'live',
                versionNumber: nextVersionNum,
                updatedAt: now,
              };
              const versionDoc: PublishedVersion = {
                id: `ver_${nextVersionNum}_${Date.now()}`,
                versionNumber: nextVersionNum,
                summary: summary || `Published v${nextVersionNum}`,
                themeSnapshot: nextLive,
                publishedProductCount: products.filter((p) => p.status === 'published').length,
                publishedByUid: firebaseUser.uid,
                publishedByEmail: profile.email,
                createdAt: now,
              };
              setLiveTheme(nextLive);
              setPublishedVersions((prev) => [versionDoc, ...prev]);
              await saveWebsiteSettingDoc(nextLive);
              await savePublishedVersionDoc(versionDoc);
              await appendAuditLog('publish_live', 'publishedVersions', versionDoc.id, versionDoc.summary);
            }}
            onRollbackVersion={async (version) => {
              if (!isPrivilegedAdmin || !firebaseUser || !profile) return;
              const now = new Date().toISOString();
              const nextVersionNum = liveTheme.versionNumber + 1;
              const restoredLive: WebsiteSetting = {
                ...version.themeSnapshot,
                id: 'live',
                versionNumber: nextVersionNum,
                updatedAt: now,
              };
              const rollbackDoc: PublishedVersion = {
                id: `ver_${nextVersionNum}_${Date.now()}`,
                versionNumber: nextVersionNum,
                summary: `Rollback to v${version.versionNumber}`,
                themeSnapshot: restoredLive,
                publishedProductCount: products.filter((p) => p.status === 'published').length,
                publishedByUid: firebaseUser.uid,
                publishedByEmail: profile.email,
                createdAt: now,
              };
              setLiveTheme(restoredLive);
              setDraftTheme({ ...restoredLive, id: 'draft' });
              setPublishedVersions((prev) => [rollbackDoc, ...prev]);
              await saveWebsiteSettingDoc(restoredLive);
              await saveWebsiteSettingDoc({ ...restoredLive, id: 'draft' });
              await savePublishedVersionDoc(rollbackDoc);
              await appendAuditLog('rollback_version', 'publishedVersions', rollbackDoc.id, rollbackDoc.summary);
            }}
            onSeedFirestore={handleSeedFirestore}
          />
        )}

        <CartDrawer
          open={cartOpen}
          items={cart}
          products={products}
          locale={locale}
          whatsappNumber={liveTheme.whatsappNumber}
          onClose={() => setCartOpen(false)}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={(sku) => setCart((prev) => prev.filter((i) => i.variantSku !== sku))}
          onProceedCheckout={() => {
            setCartOpen(false);
            setRoute('checkout');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onLogWhatsAppCartEnquiry={(msg) =>
            void handleLogEnquiry({
              name: profile?.displayName || 'WhatsApp Visitor',
              phone: profile?.phone,
              channel: 'whatsapp',
              message: msg,
            })
          }
        />
      </div>
    </ErrorBoundary>
  );
}

import { CheckCircle2, MessageCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  Address,
  CartItem,
  Coupon,
  Locale,
  Order,
  Product,
  UserProfile,
} from '../types';
import {
  buildWhatsAppUrl,
  calculateOrderTotals,
  checkVariantAvailability,
  formatCartEnquiryMessage,
  formatINR,
  generateOrderNumber,
} from '../lib/commerce';
import { t } from '../lib/i18n';

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  coupons: Coupon[];
  profile: UserProfile | null;
  locale: Locale;
  whatsappNumber: string;
  getIdToken: () => Promise<string | null>;
  onSignIn: () => Promise<void>;
  onSubmitOrder: (order: Order) => Promise<void>;
  onClearCart: () => void;
  onContinueShopping: () => void;
  onViewOrders: () => void;
}

export function CheckoutView({
  items,
  products,
  coupons,
  profile,
  locale,
  whatsappNumber,
  getIdToken,
  onSignIn,
  onSubmitOrder,
  onClearCart,
  onContinueShopping,
  onViewOrders,
}: CheckoutViewProps) {
  const defaultAddr = profile?.addresses?.[0];
  const [recipientName, setRecipientName] = useState(defaultAddr?.recipientName || profile?.displayName || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || profile?.phone || '');
  const [line1, setLine1] = useState(defaultAddr?.line1 || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [stateName, setStateName] = useState(defaultAddr?.state || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [deliveryOption, setDeliveryOption] = useState<'standard' | 'express'>('standard');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | undefined>(undefined);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [confirmedWhatsAppUrl, setConfirmedWhatsAppUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    const addr = profile.addresses?.[0];
    setRecipientName((prev) => prev || addr?.recipientName || profile.displayName || '');
    setPhone((prev) => prev || addr?.phone || profile.phone || '');
    if (addr) {
      setLine1((prev) => prev || addr.line1 || '');
      setCity((prev) => prev || addr.city || '');
      setStateName((prev) => prev || addr.state || '');
      setPostalCode((prev) => prev || addr.postalCode || '');
    }
  }, [profile]);

  const totals = useMemo(
    () => calculateOrderTotals(items, appliedCoupon, deliveryOption),
    [items, appliedCoupon, deliveryOption]
  );

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    const match = coupons.find((c) => c.code.toUpperCase() === code);
    if (!match) {
      setAppliedCoupon(undefined);
      setCouponMsg('Coupon code not found.');
      return;
    }
    const preview = calculateOrderTotals(items, match, deliveryOption);
    if (preview.couponError) {
      setAppliedCoupon(undefined);
      setCouponMsg(preview.couponError);
      return;
    }
    setAppliedCoupon(match);
    setCouponMsg(`Applied ${match.code}: saving ${formatINR(preview.discountInr, locale)}.`);
  };

  const validateBeforeOrder = (): Address | null => {
    if (!profile) {
      setErrorMsg('Please sign in with Google before completing checkout.');
      return null;
    }
    if (items.length === 0) {
      setErrorMsg('Your bag is empty.');
      return null;
    }
    if (!recipientName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !stateName.trim() || !postalCode.trim()) {
      setErrorMsg('Please fill in all required shipping address fields.');
      return null;
    }
    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) {
        setErrorMsg(`${item.productName} is no longer available.`);
        return null;
      }
      const stockCheck = checkVariantAvailability(product, item.variantSku, item.quantity, 0);
      if (!stockCheck.available) {
        setErrorMsg(stockCheck.reason || `Insufficient stock for ${item.productName}.`);
        return null;
      }
    }
    return {
      id: `addr_${Date.now()}`,
      label: 'Checkout Address',
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      line1: line1.trim(),
      city: city.trim(),
      state: stateName.trim(),
      postalCode: postalCode.trim(),
    };
  };

  const handleOnlineCheckout = async () => {
    setErrorMsg(null);
    const addr = validateBeforeOrder();
    if (!addr || !profile) return;

    setProcessing(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication token unavailable. Please sign in again.');

      const orderNumber = generateOrderNumber();
      const createRes = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amountInr: totals.totalInr,
          receipt: orderNumber,
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok) throw new Error(createJson.error || 'Could not initiate payment.');

      let paymentId = '';
      if (createJson.mode === 'test_simulation' && createJson.simulationToken) {
        const verifyRes = await fetch('/api/payments/razorpay/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            razorpayOrderId: createJson.razorpayOrderId,
            razorpayPaymentId: createJson.simulationToken.razorpayPaymentId,
            razorpaySignature: createJson.simulationToken.razorpaySignature,
            mode: 'test_simulation',
          }),
        });
        const verifyJson = await verifyRes.json();
        if (!verifyRes.ok || !verifyJson.verified) {
          throw new Error(verifyJson.error || 'Server payment verification failed.');
        }
        paymentId = verifyJson.paymentId;
      } else {
        const loaded = await loadRazorpayCheckoutScript();
        const RazorpayCtor = (window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }).Razorpay;
        if (!loaded || !RazorpayCtor) {
          throw new Error('Could not load Razorpay checkout script. Please verify network connectivity.');
        }

        const rzpSuccess = await new Promise<RazorpaySuccessResponse>((resolve, reject) => {
          const rzp = new RazorpayCtor({
            key: createJson.keyId,
            amount: createJson.amountPaise,
            currency: createJson.currency || 'INR',
            name: 'Vastra Atelier',
            description: `Order ${orderNumber}`,
            order_id: createJson.razorpayOrderId,
            prefill: {
              name: addr.recipientName,
              email: profile.email,
              contact: addr.phone,
            },
            modal: {
              ondismiss: () => reject(new Error('Payment modal dismissed before completion.')),
            },
            handler: (response: RazorpaySuccessResponse) => resolve(response),
          });
          rzp.open();
        });

        const verifyRes = await fetch('/api/payments/razorpay/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            razorpayOrderId: rzpSuccess.razorpay_order_id,
            razorpayPaymentId: rzpSuccess.razorpay_payment_id,
            razorpaySignature: rzpSuccess.razorpay_signature,
            mode: 'live',
          }),
        });
        const verifyJson = await verifyRes.json();
        if (!verifyRes.ok || !verifyJson.verified) {
          throw new Error(verifyJson.error || 'Server payment verification failed.');
        }
        paymentId = verifyJson.paymentId;
      }

      const now = new Date().toISOString();
      const order: Order = {
        id: `ord_${Date.now()}`,
        orderNumber,
        customerUid: profile.uid,
        customerEmail: profile.email,
        customerName: addr.recipientName,
        customerPhone: addr.phone,
        shippingAddress: addr,
        deliveryOption,
        items: items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          variantSku: i.variantSku,
          size: i.size,
          color: i.color,
          unitPriceInr: i.unitPriceInr,
          quantity: i.quantity,
          imageUrl: i.imageUrl,
        })),
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        taxInr: totals.taxInr,
        shippingInr: totals.shippingInr,
        totalInr: totals.totalInr,
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        paymentChannel: 'razorpay_online',
        paymentStatus: 'verified',
        razorpayOrderId: createJson.razorpayOrderId,
        razorpayPaymentId: paymentId,
        orderStatus: 'confirmed',
        trackingCode: `TRK-${orderNumber}`,
        createdAt: now,
        updatedAt: now,
      };

      await onSubmitOrder(order);
      onClearCart();
      setConfirmedOrder(order);
      setConfirmedWhatsAppUrl(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleWhatsAppOrder = async () => {
    setErrorMsg(null);
    const addr = validateBeforeOrder();
    if (!addr || !profile) return;

    setProcessing(true);
    try {
      const now = new Date().toISOString();
      const orderNumber = generateOrderNumber();
      const order: Order = {
        id: `ord_${Date.now()}`,
        orderNumber,
        customerUid: profile.uid,
        customerEmail: profile.email,
        customerName: addr.recipientName,
        customerPhone: addr.phone,
        shippingAddress: addr,
        deliveryOption,
        items: items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          variantSku: i.variantSku,
          size: i.size,
          color: i.color,
          unitPriceInr: i.unitPriceInr,
          quantity: i.quantity,
          imageUrl: i.imageUrl,
        })),
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        taxInr: totals.taxInr,
        shippingInr: totals.shippingInr,
        totalInr: totals.totalInr,
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        paymentChannel: 'whatsapp_cod',
        paymentStatus: 'pending',
        orderStatus: 'placed',
        trackingCode: `TRK-${orderNumber}`,
        createdAt: now,
        updatedAt: now,
      };

      await onSubmitOrder(order);
      const waMsg = `${formatCartEnquiryMessage(items, totals.totalInr, locale)}\nOrder #: ${orderNumber}\nShip to: ${addr.line1}, ${addr.city} ${addr.postalCode}`;
      onClearCart();
      setConfirmedWhatsAppUrl(buildWhatsAppUrl(whatsappNumber, waMsg));
      setConfirmedOrder(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not place WhatsApp order.');
    } finally {
      setProcessing(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 md:px-10 py-14">
        <div className="border border-[#E5E3DC] bg-white p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#141413]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            <h1 className="font-editorial text-2xl">{t(locale, 'orderConfirmed')}</h1>
          </div>
          <div className="space-y-2 text-sm text-[#5E5C56]">
            <p>
              Order Number: <span className="font-mono font-medium text-[#141413]">{confirmedOrder.orderNumber}</span>
            </p>
            <p>
              Tracking Reference: <span className="font-mono text-[#141413]">{confirmedOrder.trackingCode}</span>
            </p>
            <p>
              Total: <span className="font-semibold text-[#141413] tabular-nums">{formatINR(confirmedOrder.totalInr, locale)}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            {confirmedWhatsAppUrl && (
              <a
                href={confirmedWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide inline-flex items-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send Summary on WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={onViewOrders}
              className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide"
            >
              {t(locale, 'myOrders')}
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-5 py-2.5 border border-[#E5E3DC] text-xs font-medium text-[#141413]"
            >
              {t(locale, 'continueShopping')}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-10 py-10">
      <h1 className="font-editorial text-3xl mb-8">{t(locale, 'checkoutTitle')}</h1>

      {!profile && (
        <div className="mb-8 border border-[#E5E3DC] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#141413]">Sign in required for order persistence</p>
            <p className="text-xs text-[#5E5C56]">Sign in with your Google account to reserve inventory and track your order.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              void onSignIn().catch((err) => {
                setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In could not be completed.');
              });
            }}
            className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium whitespace-nowrap"
          >
            {t(locale, 'signInGoogle')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="border border-[#E5E3DC] bg-white p-6 space-y-4">
            <h2 className="font-editorial text-xl">{t(locale, 'shippingAddress')}</h2>
            {profile && profile.addresses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {profile.addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setRecipientName(addr.recipientName);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPostalCode(addr.postalCode);
                    }}
                    className="px-3 py-1.5 text-xs border border-[#E5E3DC] hover:border-[#141413]"
                  >
                    Use {addr.label} ({addr.city})
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-medium mb-1">Full Name</label>
                <input id="chk-name" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
              <div>
                <label htmlFor="chk-phone" className="block text-xs font-medium mb-1">Phone</label>
                <input id="chk-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="chk-line1" className="block text-xs font-medium mb-1">Street Address</label>
                <input id="chk-line1" value={line1} onChange={(e) => setLine1(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
              <div>
                <label htmlFor="chk-city" className="block text-xs font-medium mb-1">City</label>
                <input id="chk-city" value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
              <div>
                <label htmlFor="chk-state" className="block text-xs font-medium mb-1">State</label>
                <input id="chk-state" value={stateName} onChange={(e) => setStateName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
              <div>
                <label htmlFor="chk-pin" className="block text-xs font-medium mb-1">PIN Code</label>
                <input id="chk-pin" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5E3DC] bg-[#FAF9F6]" required />
              </div>
            </div>
          </section>

          <section className="border border-[#E5E3DC] bg-white p-6 space-y-3">
            <h2 className="font-editorial text-xl">{t(locale, 'deliveryMethod')}</h2>
            <label className="flex items-center justify-between p-3 border border-[#E5E3DC] cursor-pointer">
              <span className="flex items-center gap-3 text-sm">
                <input
                  type="radio"
                  name="delivery"
                  checked={deliveryOption === 'standard'}
                  onChange={() => setDeliveryOption('standard')}
                />
                <span>{t(locale, 'standardDelivery')}</span>
              </span>
              <span className="text-xs font-medium tabular-nums">
                {totals.subtotalInr - totals.discountInr >= 5000 ? t(locale, 'free') : formatINR(150, locale)}
              </span>
            </label>
            <label className="flex items-center justify-between p-3 border border-[#E5E3DC] cursor-pointer">
              <span className="flex items-center gap-3 text-sm">
                <input
                  type="radio"
                  name="delivery"
                  checked={deliveryOption === 'express'}
                  onChange={() => setDeliveryOption('express')}
                />
                <span>{t(locale, 'expressDelivery')}</span>
              </span>
              <span className="text-xs font-medium tabular-nums">{formatINR(250, locale)}</span>
            </label>
          </section>
        </div>

        <aside className="lg:col-span-5 border border-[#E5E3DC] bg-white p-6 space-y-5">
          <h2 className="font-editorial text-xl">Order Summary</h2>
          <div className="space-y-3 max-h-56 overflow-y-auto border-b border-[#EFECE5] pb-4">
            {items.map((item) => (
              <div key={item.variantSku} className="flex justify-between text-xs gap-3">
                <span className="text-[#141413]">
                  {item.productName} ({item.size}, x{item.quantity})
                </span>
                <span className="tabular-nums font-medium shrink-0">
                  {formatINR(item.unitPriceInr * item.quantity, locale)}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleApplyCoupon} className="flex gap-2">
            <label htmlFor="coupon-input" className="sr-only">{t(locale, 'couponCode')}</label>
            <input
              id="coupon-input"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder={`${t(locale, 'couponCode')} (e.g. ATELIER10)`}
              className="flex-1 px-3 py-2 text-xs border border-[#E5E3DC] bg-[#FAF9F6] uppercase"
            />
            <button type="submit" className="px-4 py-2 border border-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-white transition-colors">
              {t(locale, 'applyCoupon')}
            </button>
          </form>
          {couponMsg && <p className="text-xs text-[#5E5C56]">{couponMsg}</p>}

          <div className="space-y-2 text-sm border-t border-[#EFECE5] pt-4 tabular-nums">
            <div className="flex justify-between text-[#5E5C56]">
              <span>{t(locale, 'subtotal')}</span>
              <span>{formatINR(totals.subtotalInr, locale)}</span>
            </div>
            {totals.discountInr > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>{t(locale, 'discount')}</span>
                <span>-{formatINR(totals.discountInr, locale)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5E5C56]">
              <span>{t(locale, 'gstTax')}</span>
              <span>{formatINR(totals.taxInr, locale)}</span>
            </div>
            <div className="flex justify-between text-[#5E5C56]">
              <span>{t(locale, 'shipping')}</span>
              <span>{totals.shippingInr === 0 ? t(locale, 'free') : formatINR(totals.shippingInr, locale)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold border-t border-[#E5E3DC] pt-3">
              <span>{t(locale, 'totalPayable')}</span>
              <span>{formatINR(totals.totalInr, locale)}</span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={processing || items.length === 0}
              onClick={() => void handleOnlineCheckout()}
              className="w-full py-3.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#2A2A28] disabled:opacity-40 inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{processing ? 'Processing...' : t(locale, 'payOnline')}</span>
            </button>

            <button
              type="button"
              disabled={processing || items.length === 0}
              onClick={() => void handleWhatsAppOrder()}
              className="w-full py-3 border border-[#E5E3DC] text-xs font-medium text-[#141413] hover:border-[#141413] disabled:opacity-40 inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(locale, 'placeWhatsAppOrder')}</span>
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  CartItem,
  Order,
  PaymentGatewayId,
  PublicGatewayInfo,
  UserProfile,
} from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  gateways: PublicGatewayInfo[];
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  storeAddress?: string;
  authToken: string;
  currentUser: UserProfile | null;
  onUpdateQty: (sareeId: string, delta: number) => void;
  onRemoveItem: (sareeId: string) => void;
  onOrderComplete: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
}

type CheckoutStep = 'bag' | 'shipping' | 'payment' | 'confirmed';

export function CartCheckoutDrawer({
  open,
  onClose,
  items,
  gateways,
  freeShippingThresholdInr,
  standardShippingInr,
  storeAddress = 'Subhash Bazaar, Tonk',
  authToken,
  currentUser,
  onUpdateQty,
  onRemoveItem,
  onOrderComplete,
  onTrackOrder,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>('bag');
  const [customerName, setCustomerName] = useState(currentUser?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone ?? '');
  const [line1, setLine1] = useState(
    currentUser?.personalSettings.defaultShippingAddress.line1 ?? ''
  );
  const [city, setCity] = useState(
    currentUser?.personalSettings.defaultShippingAddress.city ?? ''
  );
  const [stateName, setStateName] = useState(
    currentUser?.personalSettings.defaultShippingAddress.state ?? ''
  );
  const [postalCode, setPostalCode] = useState(
    currentUser?.personalSettings.defaultShippingAddress.postalCode ?? ''
  );

  useEffect(() => {
    if (currentUser) {
      setCustomerName((prev) => prev || currentUser.fullName);
      setCustomerEmail((prev) => prev || currentUser.email);
      setCustomerPhone((prev) => prev || currentUser.phone);
      const addr = currentUser.personalSettings.defaultShippingAddress;
      setLine1((prev) => prev || addr.line1);
      setCity((prev) => prev || addr.city);
      setStateName((prev) => prev || addr.state);
      setPostalCode((prev) => prev || addr.postalCode);
    }
  }, [currentUser]);

  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayId>('razorpay');
  const [razorpayMethod, setRazorpayMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('patron@okaxis');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvc, setCardCvc] = useState('424');
  const [bankName, setBankName] = useState('HDFC Bank');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotalInr = items.reduce((sum, i) => sum + i.saree.priceInr * i.quantity, 0);
  const shippingInr =
    items.length === 0 || subtotalInr >= freeShippingThresholdInr ? 0 : standardShippingInr;
  const totalInr = subtotalInr + shippingInr;
  const remainingForFreeShipping = Math.max(0, freeShippingThresholdInr - subtotalInr);

  const enabledGateways = gateways.filter((g) => g.enabled);

  function resetAndClose() {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setErrorMsg('');
    onClose();
  }

  function handleShippingNext(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (
      customerName.trim().length < 2 ||
      !customerEmail.includes('@') ||
      customerPhone.replace(/\D/g, '').length < 8 ||
      line1.trim().length < 4 ||
      city.trim().length < 2 ||
      stateName.trim().length < 2 ||
      postalCode.trim().length < 4
    ) {
      setErrorMsg('Please fill in all shipping and contact fields accurately.');
      return;
    }

    const firstAvailable = enabledGateways.find((g) => {
      if (g.id === 'cod' && g.maxOrderInr && totalInr > g.maxOrderInr) return false;
      return true;
    });
    if (firstAvailable && !enabledGateways.some((g) => g.id === selectedGateway)) {
      setSelectedGateway(firstAvailable.id);
    }
    setStep('payment');
  }

  async function handleCompletePayment(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const cartPayload = items.map((i) => ({
        sareeId: i.saree.id,
        quantity: i.quantity,
      }));

      let intentToken: string | undefined;
      let paymentMethodDetail = 'Doorstep COD';

      if (selectedGateway === 'razorpay' || selectedGateway === 'stripe') {
        const intentRes = await fetch('/api/payments/create-intent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            gateway: selectedGateway,
            items: cartPayload,
          }),
        });
        const intentData = (await intentRes.json()) as {
          intentToken?: string;
          error?: string;
        };
        if (!intentRes.ok || !intentData.intentToken) {
          throw new Error(intentData.error || 'Unable to initialize payment gateway.');
        }
        intentToken = intentData.intentToken;

        if (selectedGateway === 'razorpay') {
          paymentMethodDetail =
            razorpayMethod === 'upi'
              ? `UPI ${upiId.trim() || 'verified'}`
              : razorpayMethod === 'netbanking'
                ? `${bankName} NetBanking`
                : `Card ending ${cardNumber.slice(-4)}`;
        } else {
          paymentMethodDetail = `Stripe Card ending ${cardNumber.slice(-4)}`;
        }
      }

      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: {
            line1,
            city,
            state: stateName,
            postalCode,
            country: 'India',
          },
          items: cartPayload,
          paymentGateway: selectedGateway,
          intentToken,
          paymentMethodDetail,
        }),
      });

      const orderData = (await orderRes.json()) as { order?: Order; error?: string };
      if (!orderRes.ok || !orderData.order) {
        throw new Error(orderData.error || 'Order placement failed.');
      }

      setConfirmedOrder(orderData.order);
      setStep('confirmed');
      onOrderComplete(orderData.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#1F171A]/15 bg-[#FAF6F0] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F171A]/10 px-6 py-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
              {step === 'bag' && 'Your Saree Bag'}
              {step === 'shipping' && 'Delivery Details'}
              {step === 'payment' && 'Payment Gateway'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
            {step !== 'confirmed' && (
              <p className="mt-0.5 text-xs text-[#5C4D52]">
                Step {step === 'bag' ? '1' : step === 'shipping' ? '2' : '3'} of 3 · Insured Vintage Dispatch
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close checkout drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#1F171A]/15 bg-white text-[#1F171A] hover:bg-[#F3ECE2]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {errorMsg ? (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[#6E1428]/30 bg-[#6E1428]/5 px-4 py-3 text-sm text-[#6E1428]"
            >
              {errorMsg}
            </div>
          ) : null}

          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-serif text-2xl font-semibold text-[#1F171A]">
                    Your saree bag is empty
                  </p>
                  <p className="mt-2 text-sm text-[#5C4D52]">
                    Explore our curated vault of vintage Banarasi, Kanjeevaram, Patola, and Paithani sarees.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="mt-6 inline-flex min-h-[42px] items-center rounded-md bg-[#6E1428] px-5 py-2 text-xs font-semibold text-white hover:bg-[#560E1E]"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-md border border-[#1F171A]/10 bg-white px-4 py-3 text-xs text-[#5C4D52]">
                    {remainingForFreeShipping === 0 ? (
                      <span className="font-medium text-[#1F171A]">
                        Complimentary insured heirloom shipping unlocked.
                      </span>
                    ) : (
                      <span>
                        Add{' '}
                        <strong className="font-mono text-[#1F171A] tabular-nums">
                          {formatInr(remainingForFreeShipping)}
                        </strong>{' '}
                        more for complimentary insured shipping.
                      </span>
                    )}
                  </div>

                  {items.map(({ saree, quantity }) => (
                    <div
                      key={saree.id}
                      className="flex gap-4 rounded-lg border border-[#1F171A]/10 bg-white p-4"
                    >
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded bg-[#F3ECE2]">
                        <ImageWithFallback
                          src={saree.imageUrl}
                          alt={saree.name}
                          aspectClassName="h-full w-full"
                        />
                      </div>
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-[#5C4D52]">
                              {saree.era} · {saree.weave}
                            </p>
                            <h3 className="font-serif text-base font-semibold text-[#1F171A]">
                              {saree.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(saree.id)}
                            aria-label={`Remove ${saree.name}`}
                            className="p-1.5 text-[#5C4D52] hover:text-[#6E1428]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded border border-[#1F171A]/15">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(saree.id, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#1F171A] hover:bg-[#F3ECE2]"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center font-mono text-xs tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              disabled={quantity >= saree.stock}
                              onClick={() => onUpdateQty(saree.id, 1)}
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#1F171A] hover:bg-[#F3ECE2] disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <p className="font-mono text-sm font-medium text-[#1F171A] tabular-nums">
                            {formatInr(saree.priceInr * quantity)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'shipping' && (
            <form id="shipping-form" onSubmit={handleShippingNext} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">Full Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Gayatri Singh"
                  className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Email Address</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98290 12345"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">Street Address</label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat, Street, Landmark"
                  className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jaipur"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">State</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="Rajasthan"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">PIN / Postal</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="302001"
                    className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                  />
                </div>
              </div>
            </form>
          )}

          {step === 'payment' && (
            <form id="payment-form" onSubmit={handleCompletePayment} className="space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#5C4D52]">Select Payment Gateway</p>
                {enabledGateways.map((gw) => {
                  const codBlocked =
                    gw.id === 'cod' && gw.maxOrderInr !== undefined && totalInr > gw.maxOrderInr;
                  const active = selectedGateway === gw.id;
                  return (
                    <label
                      key={gw.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                        codBlocked
                          ? 'cursor-not-allowed border-[#1F171A]/10 bg-[#F3ECE2]/50 opacity-60'
                          : active
                            ? 'border-[#6E1428] bg-white'
                            : 'border-[#1F171A]/15 bg-white hover:border-[#1F171A]/35'
                      }`}
                    >
                      <input
                        type="radio"
                        name="gateway"
                        value={gw.id}
                        disabled={codBlocked}
                        checked={active}
                        onChange={() => setSelectedGateway(gw.id)}
                        className="mt-1 accent-[#6E1428]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#1F171A]">{gw.name}</span>
                          <span className="text-xs text-[#5C4D52]">
                            {gw.mode === 'live'
                              ? 'Live Gateway'
                              : gw.mode === 'sandbox'
                                ? 'Test Terminal'
                                : 'Doorstep'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5C4D52]">{gw.subtitle}</p>
                        {codBlocked ? (
                          <p className="mt-1 text-xs font-medium text-[#6E1428]">
                            Unavailable for orders above {formatInr(gw.maxOrderInr!)}
                          </p>
                        ) : null}
                      </div>
                    </label>
                  );
                })}
              </div>

              {selectedGateway === 'razorpay' && (
                <div className="rounded-lg border border-[#1F171A]/15 bg-white p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1F171A]/10 pb-3">
                    <span className="text-xs font-semibold text-[#1F171A]">
                      Razorpay Checkout Terminal
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#5C4D52]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      256-bit TLS
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 rounded-md bg-[#F3ECE2] p-1">
                    {(['upi', 'card', 'netbanking'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRazorpayMethod(m)}
                        className={`min-h-[34px] rounded text-xs font-medium transition-colors ${
                          razorpayMethod === m
                            ? 'bg-white text-[#1F171A] shadow-xs'
                            : 'text-[#5C4D52] hover:text-[#1F171A]'
                        }`}
                      >
                        {m === 'upi' ? 'UPI / QR' : m === 'card' ? 'Indian Card' : 'NetBanking'}
                      </button>
                    ))}
                  </div>

                  {razorpayMethod === 'upi' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 rounded border border-[#1F171A]/10 bg-[#FAF6F0] p-3">
                        <QrCode className="h-10 w-10 shrink-0 text-[#1F171A]" aria-hidden="true" />
                        <div className="text-xs text-[#5C4D52]">
                          <p className="font-medium text-[#1F171A]">Instant UPI Authorization</p>
                          <p>Enter your UPI VPA (GPay, PhonePe, Paytm, BHIM) below.</p>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#5C4D52]">UPI ID / VPA</label>
                        <input
                          type="text"
                          required
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="name@okaxis"
                          className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {razorpayMethod === 'card' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-[#5C4D52]">Card Number</label>
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#5C4D52]">Expiry</label>
                          <input
                            type="text"
                            required
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#5C4D52]">CVV</label>
                          <input
                            type="password"
                            required
                            maxLength={4}
                            value={cardCvc}
                            onChange={(e) => setCardCvc(e.target.value)}
                            className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {razorpayMethod === 'netbanking' && (
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">Select Bank</label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 text-sm focus:border-[#6E1428] focus:outline-none"
                      >
                        <option>HDFC Bank</option>
                        <option>ICICI Bank</option>
                        <option>State Bank of India</option>
                        <option>Axis Bank</option>
                        <option>Kotak Mahindra Bank</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {selectedGateway === 'stripe' && (
                <div className="rounded-lg border border-[#1F171A]/15 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#1F171A]/10 pb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F171A]">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Stripe Card Terminal
                    </span>
                    <span className="text-xs text-[#5C4D52]">Visa · Mastercard · Amex</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">Card Number</label>
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">MM / YY</label>
                      <input
                        type="text"
                        required
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">CVC</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 font-mono text-sm focus:border-[#6E1428] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedGateway === 'cod' && (
                <div className="rounded-lg border border-[#1F171A]/15 bg-white p-4 space-y-2 text-xs text-[#5C4D52]">
                  <div className="flex items-center gap-2 font-semibold text-[#1F171A]">
                    <Truck className="h-4 w-4 text-[#6E1428]" aria-hidden="true" />
                    <span>Insured Cash on Delivery Verification</span>
                  </div>
                  <p>
                    Total payable on doorstep delivery:{' '}
                    <strong className="font-mono text-[#1F171A] tabular-nums">
                      {formatInr(totalInr)}
                    </strong>
                    . You may inspect the archival seal before paying via cash or UPI at the door.
                  </p>
                  <p>
                    Delivery contact: <span className="font-mono text-[#1F171A]">{customerPhone}</span>
                  </p>
                </div>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-6 py-4">
              <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6">
                <div className="flex items-center gap-2.5 text-[#6E1428]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Order Confirmed
                  </span>
                </div>
                <h3 className="mt-2 font-serif text-2xl font-semibold text-[#1F171A]">
                  Thank you, {confirmedOrder.customerName}
                </h3>
                <p className="mt-1 text-sm text-[#5C4D52]">
                  Your vintage saree order has been reserved in our {storeAddress} vault.
                </p>

                <dl className="mt-5 space-y-2 border-t border-[#1F171A]/10 pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#5C4D52]">Order ID</dt>
                    <dd className="font-mono font-semibold text-[#1F171A]">
                      {confirmedOrder.id}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5C4D52]">Payment Reference</dt>
                    <dd className="font-mono text-xs text-[#1F171A]">
                      {confirmedOrder.paymentReference}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5C4D52]">Amount</dt>
                    <dd className="font-mono font-semibold text-[#1F171A] tabular-nums">
                      {formatInr(confirmedOrder.totalInr)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5C4D52]">Estimated Delivery</dt>
                    <dd className="font-medium text-[#1F171A]">
                      {confirmedOrder.estimatedDelivery}
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => {
                  const target = confirmedOrder;
                  resetAndClose();
                  onTrackOrder(target);
                }}
                className="min-h-[44px] w-full rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#560E1E]"
              >
                Track Order {confirmedOrder.id} Live
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && step !== 'confirmed' && (
          <div className="border-t border-[#1F171A]/10 bg-white px-6 py-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5C4D52]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatInr(subtotalInr)}</span>
              </div>
              <div className="flex justify-between text-[#5C4D52]">
                <span>Insured Heirloom Shipping</span>
                <span className="font-mono tabular-nums">
                  {shippingInr === 0 ? 'Complimentary' : formatInr(shippingInr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#1F171A]/10 pt-2 text-base font-semibold text-[#1F171A]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatInr(totalInr)}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
              {step !== 'bag' && (
                <button
                  type="button"
                  onClick={() => setStep(step === 'payment' ? 'shipping' : 'bag')}
                  className="min-h-[44px] rounded-md border border-[#1F171A]/20 px-4 py-2 text-sm font-medium text-[#1F171A] hover:bg-[#F3ECE2]"
                >
                  Back
                </button>
              )}

              {step === 'bag' && (
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className="min-h-[44px] flex-1 rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#560E1E]"
                >
                  Proceed to Delivery
                </button>
              )}

              {step === 'shipping' && (
                <button
                  type="submit"
                  form="shipping-form"
                  className="min-h-[44px] flex-1 rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#560E1E]"
                >
                  Continue to Payment
                </button>
              )}

              {step === 'payment' && (
                <button
                  type="submit"
                  form="payment-form"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Authorizing...'
                      : selectedGateway === 'cod'
                        ? `Confirm COD Order (${formatInr(totalInr)})`
                        : `Pay ${formatInr(totalInr)}`}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

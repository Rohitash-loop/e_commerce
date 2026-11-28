import { useEffect, useState } from 'react';
import { Check, MapPin, Package, Printer, Search, ShieldCheck, Truck } from 'lucide-react';
import type { FulfillmentStage, Order } from '../types.ts';
import {
  formatDateTime,
  formatInr,
  getGatewayLabel,
  getPaymentStatusLabel,
  getStageLabel,
} from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface OrderTrackingPageProps {
  initialLookup: { orderId: string; contact: string } | null;
  recentOrders: Order[];
  authToken: string;
}

const PROGRESS_STEPS: Array<{ stage: FulfillmentStage; label: string }> = [
  { stage: 'confirmed', label: 'Confirmed' },
  { stage: 'inspection', label: 'Zari Inspection' },
  { stage: 'packaging', label: 'Heirloom Box' },
  { stage: 'shipped', label: 'In Transit' },
  { stage: 'delivered', label: 'Delivered' },
];

const SAMPLE_LOOKUPS = [
  { orderId: 'SWK-2026-1041', contact: 'ananya.rathore@example.com', note: 'In Transit' },
  { orderId: 'SWK-2026-1042', contact: 'meera.deshmukh@example.com', note: 'Packaging' },
];

export function OrderTrackingPage({
  initialLookup,
  recentOrders,
  authToken,
}: OrderTrackingPageProps) {
  const [orderId, setOrderId] = useState(initialLookup?.orderId ?? '');
  const [contact, setContact] = useState(initialLookup?.contact ?? '');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function lookupOrder(idValue: string, contactValue: string) {
    const cleanId = idValue.trim().toUpperCase();
    const cleanContact = contactValue.trim();
    if (!cleanId || !cleanContact) {
      setErrorMsg('Enter both your Order ID and registered email or mobile number.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/orders/track?orderId=${encodeURIComponent(cleanId)}&contact=${encodeURIComponent(cleanContact)}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        setTrackedOrder(null);
        throw new Error(data.error || 'Order not found.');
      }
      setTrackedOrder(data.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialLookup) {
      setOrderId(initialLookup.orderId);
      setContact(initialLookup.contact);
      void lookupOrder(initialLookup.orderId, initialLookup.contact);
    }
  }, [initialLookup]);

  const currentStepIdx = trackedOrder
    ? PROGRESS_STEPS.findIndex((s) => s.stage === trackedOrder.fulfillmentStage)
    : -1;

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="border-b border-[#1F171A]/10 pb-8">
        <p className="text-xs font-medium text-[#9A7228]">Live Dispatch &amp; Provenance Tracker</p>
        <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#1F171A] sm:text-4xl">
          Track Your Vintage Saree Order
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5C4D52]">
          Monitor zari inspection, archival packaging, and insured courier transit using your Order ID and registered email or phone number.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupOrder(orderId, contact);
          }}
          className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label htmlFor="track-order-id" className="block text-xs font-medium text-[#5C4D52]">
              Order Number
            </label>
            <input
              id="track-order-id"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="e.g., SWK-2026-1041"
              className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3.5 font-mono text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="track-contact" className="block text-xs font-medium text-[#5C4D52]">
              Email or Mobile Number
            </label>
            <input
              id="track-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or phone used at checkout"
              className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3.5 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-[#6E1428] px-4 py-2 text-sm font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? 'Checking...' : 'Track'}</span>
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#5C4D52]">
          <span>Sample orders:</span>
          {SAMPLE_LOOKUPS.map((sample) => (
            <button
              key={sample.orderId}
              type="button"
              onClick={() => {
                setOrderId(sample.orderId);
                setContact(sample.contact);
                void lookupOrder(sample.orderId, sample.contact);
              }}
              className="rounded border border-[#1F171A]/15 bg-white px-2.5 py-1 font-mono text-xs text-[#1F171A] transition-colors hover:border-[#6E1428]"
            >
              {sample.orderId} · {sample.note}
            </button>
          ))}
          {recentOrders.map((ro) => (
            <button
              key={ro.id}
              type="button"
              onClick={() => {
                setOrderId(ro.id);
                setContact(ro.customerEmail);
                void lookupOrder(ro.id, ro.customerEmail);
              }}
              className="rounded border border-[#6E1428]/30 bg-white px-2.5 py-1 font-mono text-xs text-[#6E1428] transition-colors hover:bg-[#6E1428]/5"
            >
              {ro.id} · Your Recent Order
            </button>
          ))}
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mt-6 rounded-md border border-[#6E1428]/30 bg-[#6E1428]/5 px-4 py-3 text-sm text-[#6E1428]"
        >
          {errorMsg}
        </div>
      ) : null}

      {trackedOrder ? (
        <div className="mt-8 space-y-8">
          <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-[#1F171A]/10 pb-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs text-[#5C4D52]">
                  Order <span className="font-mono font-semibold text-[#1F171A]">{trackedOrder.id}</span>
                  {' · '}
                  Placed {formatDateTime(trackedOrder.createdAt)}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1F171A]">
                  {getStageLabel(trackedOrder.fulfillmentStage)}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-[#5C4D52]">
                  Est. Delivery:{' '}
                  <strong className="font-medium text-[#1F171A]">
                    {trackedOrder.estimatedDelivery}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#1F171A]/15 px-3 py-1.5 text-xs font-medium text-[#1F171A] hover:bg-[#F3ECE2]"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </div>

            {trackedOrder.fulfillmentStage === 'cancelled' ? (
              <div className="mt-5 rounded border border-[#6E1428]/30 bg-[#6E1428]/5 p-4 text-sm text-[#6E1428]">
                This order has been cancelled. Contact our Subhash Bazaar desk for refund or vault re-allocation assistance.
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIdx;
                  const current = idx === currentStepIdx;
                  return (
                    <div
                      key={step.stage}
                      className={`rounded-md border p-3 ${
                        current
                          ? 'border-[#6E1428] bg-[#6E1428]/5'
                          : completed
                            ? 'border-[#1F171A]/20 bg-[#FAF6F0]'
                            : 'border-[#1F171A]/10 bg-white opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-[#5C4D52] tabular-nums">
                          0{idx + 1}
                        </span>
                        {completed ? (
                          <Check className="h-4 w-4 text-[#6E1428]" aria-hidden="true" />
                        ) : null}
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[#1F171A]">{step.label}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#1F171A]/10 pt-5 md:grid-cols-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#5C4D52]">
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  Courier &amp; AWB
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1F171A]">
                  {trackedOrder.courierName}
                </p>
                <p className="font-mono text-xs text-[#5C4D52]">
                  {trackedOrder.trackingNumber}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#5C4D52]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Shipping Destination
                </p>
                <p className="mt-1 text-sm font-medium text-[#1F171A]">
                  {trackedOrder.customerName}
                </p>
                <p className="text-xs text-[#5C4D52]">
                  {trackedOrder.shippingAddress.line1}, {trackedOrder.shippingAddress.city},{' '}
                  {trackedOrder.shippingAddress.state} {trackedOrder.shippingAddress.postalCode}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#5C4D52]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Payment Gateway
                </p>
                <p className="mt-1 text-sm font-medium text-[#1F171A]">
                  {getGatewayLabel(trackedOrder.paymentGateway)} ·{' '}
                  {getPaymentStatusLabel(trackedOrder.paymentStatus)}
                </p>
                <p className="font-mono text-xs text-[#5C4D52]">
                  Ref: {trackedOrder.paymentReference}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6 lg:col-span-7">
              <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                Transit &amp; Inspection Log
              </h3>
              <ol className="mt-5 space-y-5">
                {[...trackedOrder.trackingEvents].reverse().map((ev, idx) => (
                  <li
                    key={`${ev.timestamp}-${idx}`}
                    className="border-b border-[#1F171A]/10 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[#1F171A]">{ev.title}</p>
                      <span className="font-mono text-xs text-[#5C4D52] tabular-nums">
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#5C4D52]">{ev.detail}</p>
                    <p className="mt-1 text-xs text-[#9A7228]">{ev.location}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#6E1428]" aria-hidden="true" />
                <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                  Sarees in Shipment
                </h3>
              </div>

              <div className="mt-4 space-y-4">
                {trackedOrder.items.map((item) => (
                  <div
                    key={item.sku}
                    className="flex gap-3 border-b border-[#1F171A]/10 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded bg-[#F3ECE2]">
                      <ImageWithFallback
                        src={item.imageUrl}
                        alt={item.name}
                        aspectClassName="h-full w-full"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-[#5C4D52]">
                        {item.era} · {item.weave} · {item.sku}
                      </p>
                      <p className="font-serif text-base font-semibold text-[#1F171A]">
                        {item.name}
                      </p>
                      <div className="mt-1 flex justify-between font-mono text-xs text-[#5C4D52] tabular-nums">
                        <span>Qty: {item.quantity}</span>
                        <span className="text-[#1F171A]">
                          {formatInr(item.priceInr * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <dl className="mt-5 space-y-2 border-t border-[#1F171A]/10 pt-4 text-sm">
                <div className="flex justify-between text-[#5C4D52]">
                  <dt>Subtotal</dt>
                  <dd className="font-mono tabular-nums">{formatInr(trackedOrder.subtotalInr)}</dd>
                </div>
                <div className="flex justify-between text-[#5C4D52]">
                  <dt>Insured Shipping</dt>
                  <dd className="font-mono tabular-nums">
                    {trackedOrder.shippingInr === 0
                      ? 'Complimentary'
                      : formatInr(trackedOrder.shippingInr)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[#1F171A]/10 pt-2 font-semibold text-[#1F171A]">
                  <dt>Total</dt>
                  <dd className="font-mono tabular-nums">{formatInr(trackedOrder.totalInr)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 rounded-lg border border-[#1F171A]/10 bg-white px-6 py-12 text-center">
          <p className="font-serif text-2xl font-semibold text-[#1F171A]">
            Enter your Order ID above to view live dispatch status
          </p>
          <p className="mt-2 text-sm text-[#5C4D52]">
            Or click one of the sample orders above to inspect an active shipment timeline.
          </p>
        </div>
      )}
    </main>
  );
}

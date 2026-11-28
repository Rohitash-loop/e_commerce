import type { FulfillmentStage, PaymentGatewayId, PaymentStatus } from '../types.ts';

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStageLabel(stage: FulfillmentStage): string {
  switch (stage) {
    case 'confirmed':
      return 'Order Confirmed';
    case 'inspection':
      return 'Zari & Weave Inspection';
    case 'packaging':
      return 'Archival Packaging';
    case 'shipped':
      return 'In Transit';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function getGatewayLabel(gateway: PaymentGatewayId): string {
  switch (gateway) {
    case 'razorpay':
      return 'Razorpay (UPI / Card)';
    case 'stripe':
      return 'Stripe Card Gateway';
    case 'cod':
      return 'Cash on Delivery';
  }
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid & Settled';
    case 'pending_cod':
      return 'Pay on Delivery';
    case 'failed':
      return 'Payment Failed';
    case 'refunded':
      return 'Refunded';
  }
}

export function isSafeDisplayUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

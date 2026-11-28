export const SAREE_WEAVES = [
  'Banarasi',
  'Kanjeevaram',
  'Patola',
  'Chanderi',
  'Paithani',
  'Bandhani',
  'Tussar',
  'Baluchari',
] as const;

export type SareeWeave = (typeof SAREE_WEAVES)[number];

export const SAREE_CONDITIONS = [
  'Mint Archival',
  'Excellent Vintage',
  'Restored Heirloom',
] as const;

export type SareeCondition = (typeof SAREE_CONDITIONS)[number];

export type PaymentGatewayId = 'razorpay' | 'stripe' | 'cod';

export type PaymentStatus = 'paid' | 'pending_cod' | 'failed' | 'refunded';

export type FulfillmentStage =
  | 'confirmed'
  | 'inspection'
  | 'packaging'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface SareeProduct {
  id: string;
  sku: string;
  name: string;
  weave: SareeWeave;
  era: string;
  origin: string;
  fabric: string;
  condition: SareeCondition;
  lengthMeters: string;
  priceInr: number;
  compareAtInr?: number;
  stock: number;
  featured: boolean;
  imageUrl: string;
  provenance: string;
  careNote: string;
  createdAt: string;
}

export interface CartItem {
  saree: SareeProduct;
  quantity: number;
}

export interface ShippingAddress {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItem {
  sareeId: string;
  sku: string;
  name: string;
  weave: string;
  era: string;
  priceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface TrackingEvent {
  stage: FulfillmentStage;
  title: string;
  detail: string;
  location: string;
  timestamp: string;
}

export interface Order {
  id: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  items: OrderItem[];
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  paymentGateway: PaymentGatewayId;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  fulfillmentStage: FulfillmentStage;
  courierName: string;
  trackingNumber: string;
  estimatedDelivery: string;
  trackingEvents: TrackingEvent[];
  createdAt: string;
  updatedAt: string;
}

export type AccountRole = 'admin' | 'user';
export type AccountStatus = 'active' | 'suspended';

export interface PersonalSettings {
  preferredWeave: DefaultWeaveFilter;
  preferredSort: DefaultSortOption;
  orderAlertsEnabled: boolean;
  defaultShippingAddress: ShippingAddress;
}

export interface UserProfile {
  id: string;
  role: 'user';
  status: AccountStatus;
  fullName: string;
  email: string;
  phone: string;
  personalSettings: PersonalSettings;
  createdAt: string;
}

export interface ManagedUserSummary extends UserProfile {
  ordersCount: number;
  totalSpentInr: number;
}

export interface PublicGatewayInfo {
  id: PaymentGatewayId;
  name: string;
  subtitle: string;
  enabled: boolean;
  mode: 'live' | 'sandbox' | 'direct';
  supportedMethods: string[];
  maxOrderInr?: number;
}

export interface GatewaySettings {
  stripeEnabled: boolean;
  razorpayEnabled: boolean;
  codEnabled: boolean;
  codMaxOrderInr: number;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
}

export interface GatewayOverview extends GatewaySettings {
  stripeLiveConfigured: boolean;
  razorpayLiveConfigured: boolean;
}

export type DefaultSortOption = 'featured' | 'price-asc' | 'price-desc';
export type DefaultWeaveFilter = 'All' | SareeWeave;

export interface SiteSettings {
  storeName: string;
  locationTagline: string;
  heroHeadline: string;
  heroSubheading: string;
  shopkeeperName: string;
  supportEmail: string;
  supportPhone: string;
  storeAddress: string;
  heritageHeading: string;
  footerNote: string;
  defaultWeave: DefaultWeaveFilter;
  defaultSort: DefaultSortOption;
  sareesPerPage: 6 | 9 | 12 | 18;
  showCompareAtPrice: boolean;
  defaultEstimatedDeliveryDays: number;
}

export interface AdminDashboardData {
  metrics: {
    totalRevenueInr: number;
    paidOrdersCount: number;
    pendingFulfillmentCount: number;
    activeSareesCount: number;
    totalUnitsInStock: number;
  };
  sarees: SareeProduct[];
  orders: Order[];
  gateways: GatewayOverview;
  siteSettings: SiteSettings;
}

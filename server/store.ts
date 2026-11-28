import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AccountStatus,
  GatewaySettings,
  Order,
  PersonalSettings,
  SareeProduct,
  SareeWeave,
  SiteSettings,
} from '../src/types.ts';
import { SAREE_CONDITIONS, SAREE_WEAVES } from '../src/types.ts';
import { buildSeedSarees } from './seedSarees.ts';

export interface UserRecord {
  id: string;
  role: 'user';
  status: AccountStatus;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  salt: string;
  personalSettings: PersonalSettings;
  createdAt: string;
}

export interface StoreData {
  sarees: SareeProduct[];
  orders: Order[];
  users: UserRecord[];
  gateways: GatewaySettings;
  siteSettings: SiteSettings;
  adminAuth: {
    passwordHash: string | null;
    salt: string | null;
    claimedAt: string | null;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const SEED_ORDERS: Order[] = [
  {
    id: 'SWK-2026-1041',
    customerName: 'Ananya Rathore',
    customerEmail: 'ananya.rathore@example.com',
    customerPhone: '+91 98290 44112',
    shippingAddress: {
      line1: '18 Civil Lines, Near Raj Bhavan Road',
      city: 'Jaipur',
      state: 'Rajasthan',
      postalCode: '302006',
      country: 'India',
    },
    items: [
      {
        sareeId: 'saree-banarasi-01',
        sku: 'SWK-BAN-1970-01',
        name: '1974 Kadwa Floral Zari Banarasi Saree',
        weave: 'Banarasi',
        era: '1970s',
        priceInr: 4450,
        quantity: 1,
        imageUrl: '/src/assets/images/saree_banarasi_crimson_1795775962673.jpg',
      },
    ],
    subtotalInr: 4450,
    shippingInr: 0,
    totalInr: 4450,
    paymentGateway: 'razorpay',
    paymentStatus: 'paid',
    paymentReference: 'pay_Rzp9812478201',
    fulfillmentStage: 'shipped',
    courierName: 'BlueDart Insured Air',
    trackingNumber: 'BD-784190221IN',
    estimatedDelivery: 'Nov 29, 2026',
    trackingEvents: [
      {
        stage: 'confirmed',
        title: 'Order Confirmed & Zari Verified',
        detail: 'Payment authorized via Razorpay UPI. Saree reserved from vault.',
        location: 'Subhash Bazaar, Tonk',
        timestamp: '2026-11-24T09:15:00.000Z',
      },
      {
        stage: 'inspection',
        title: 'Quality & Zari Inspection Passed',
        detail: 'Completed 14-point vintage weave, border, and pallu integrity check.',
        location: 'Sawastik Conservation Desk, Tonk',
        timestamp: '2026-11-24T15:40:00.000Z',
      },
      {
        stage: 'packaging',
        title: 'Packed in Archival Mulmul & Cedar Box',
        detail: 'Sealed in breathable unbleached muslin wrap with provenance certificate.',
        location: 'Subhash Bazaar, Tonk',
        timestamp: '2026-11-25T11:20:00.000Z',
      },
      {
        stage: 'shipped',
        title: 'Dispatched via BlueDart Insured Air',
        detail: 'Handed over to insured carrier. In transit to Jaipur Hub.',
        location: 'Jaipur Regional Sort Facility',
        timestamp: '2026-11-26T08:05:00.000Z',
      },
    ],
    createdAt: '2026-11-24T09:15:00.000Z',
    updatedAt: '2026-11-26T08:05:00.000Z',
  },
  {
    id: 'SWK-2026-1042',
    customerName: 'Meera Deshmukh',
    customerEmail: 'meera.deshmukh@example.com',
    customerPhone: '+91 98201 77345',
    shippingAddress: {
      line1: '402 Prabhat Road, Deccan Gymkhana',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411004',
      country: 'India',
    },
    items: [
      {
        sareeId: 'saree-paithani-01',
        sku: 'SWK-PAI-1980-01',
        name: '1985 Mor-Bangadi Plum Paithani Silk Saree',
        weave: 'Paithani',
        era: '1980s',
        priceInr: 4650,
        quantity: 1,
        imageUrl: '/src/assets/images/saree_paithani_peacock_1795775965994.jpg',
      },
    ],
    subtotalInr: 4650,
    shippingInr: 0,
    totalInr: 4650,
    paymentGateway: 'stripe',
    paymentStatus: 'paid',
    paymentReference: 'pi_3QSwk9821048291',
    fulfillmentStage: 'packaging',
    courierName: 'DHL Express Insured',
    trackingNumber: 'PENDING-AWB-1042',
    estimatedDelivery: 'Dec 02, 2026',
    trackingEvents: [
      {
        stage: 'confirmed',
        title: 'Order Confirmed via Stripe Card',
        detail: 'Card authorization settled. Heirloom saree allocated.',
        location: 'Subhash Bazaar, Tonk',
        timestamp: '2026-11-26T10:00:00.000Z',
      },
      {
        stage: 'inspection',
        title: 'Zari & Silk Lustre Inspection Complete',
        detail: 'Verified authentic Yeola tapestry peacock pallu.',
        location: 'Sawastik Conservation Desk, Tonk',
        timestamp: '2026-11-26T16:15:00.000Z',
      },
      {
        stage: 'packaging',
        title: 'Preparing Heirloom Gift Box',
        detail: 'Steamed, folded with acid-free tissue, awaiting courier pickup.',
        location: 'Subhash Bazaar, Tonk',
        timestamp: '2026-11-27T07:30:00.000Z',
      },
    ],
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-27T07:30:00.000Z',
  },
];

const DEFAULT_GATEWAYS: GatewaySettings = {
  stripeEnabled: true,
  razorpayEnabled: true,
  codEnabled: true,
  codMaxOrderInr: 50000,
  freeShippingThresholdInr: 1999,
  standardShippingInr: 150,
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  storeName: 'Sawastik Saree',
  locationTagline: 'Subhash Bazaar, Tonk · Archival Saree Vault',
  heroHeadline: 'Heirloom Vintage Sarees, Authenticated for Today.',
  heroSubheading:
    'Every piece in our vault is a genuine handloom vintage saree—from 1960s Chanderi tissues to Kadwa Banarasis and double-ikat Patan Patolas. Exclusively sarees, verified thread by thread.',
  shopkeeperName: 'Sawastik Saree Proprietor',
  supportEmail: 'atelier@sawastiksaree.in',
  supportPhone: '+91 98290 55410',
  storeAddress: 'Subhash Bazaar, Tonk, Rajasthan',
  heritageHeading: 'Preserving Handloom Sarees Across Generations',
  footerNote: 'Exclusively Curated Vintage Sarees',
  defaultWeave: 'All',
  defaultSort: 'featured',
  sareesPerPage: 12,
  showCompareAtPrice: true,
  defaultEstimatedDeliveryDays: 5,
};

export const DEFAULT_PERSONAL_SETTINGS: PersonalSettings = {
  preferredWeave: 'All',
  preferredSort: 'featured',
  orderAlertsEnabled: true,
  defaultShippingAddress: {
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  },
};

function createInitialStore(): StoreData {
  return {
    sarees: buildSeedSarees(),
    orders: SEED_ORDERS,
    users: [],
    gateways: DEFAULT_GATEWAYS,
    siteSettings: { ...DEFAULT_SITE_SETTINGS },
    adminAuth: {
      passwordHash: null,
      salt: null,
      claimedAt: null,
    },
  };
}

export function loadStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialStore();
      saveStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;

    const fullCatalog = buildSeedSarees();
    // Upgrade legacy 6-item seed cleanly while preserving orders & adminAuth
    const isLegacySmallSeed =
      Array.isArray(parsed.sarees) &&
      parsed.sarees.length <= 6 &&
      parsed.sarees.some((s) => s.id === 'saree-banarasi-1974');

    const sarees = isLegacySmallSeed
      ? fullCatalog
      : Array.isArray(parsed.sarees)
        ? parsed.sarees
        : fullCatalog;

    const gateways = isLegacySmallSeed
      ? DEFAULT_GATEWAYS
      : parsed.gateways
        ? { ...DEFAULT_GATEWAYS, ...parsed.gateways }
        : DEFAULT_GATEWAYS;

    const orders = isLegacySmallSeed
      ? SEED_ORDERS
      : Array.isArray(parsed.orders)
        ? parsed.orders
        : SEED_ORDERS;

    const siteSettings: SiteSettings = parsed.siteSettings
      ? { ...DEFAULT_SITE_SETTINGS, ...parsed.siteSettings }
      : { ...DEFAULT_SITE_SETTINGS };

    const rawUsers = Array.isArray(parsed.users) ? parsed.users : [];
    const users: UserRecord[] = rawUsers.map((u) => ({
      ...u,
      role: 'user',
      status: u.status === 'suspended' ? 'suspended' : 'active',
      personalSettings: u.personalSettings
        ? {
            ...DEFAULT_PERSONAL_SETTINGS,
            ...u.personalSettings,
            defaultShippingAddress: {
              ...DEFAULT_PERSONAL_SETTINGS.defaultShippingAddress,
              ...(u.personalSettings.defaultShippingAddress ?? {}),
            },
          }
        : {
            ...DEFAULT_PERSONAL_SETTINGS,
            defaultShippingAddress: { ...DEFAULT_PERSONAL_SETTINGS.defaultShippingAddress },
          },
    }));

    const data: StoreData = {
      sarees,
      orders,
      users,
      gateways,
      siteSettings,
      adminAuth: parsed.adminAuth ?? {
        passwordHash: null,
        salt: null,
        claimedAt: null,
      },
    };

    if (isLegacySmallSeed) {
      saveStore(data);
    }
    return data;
  } catch {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }
}

export function saveStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isValidWeave(weave: unknown): weave is SareeWeave {
  return typeof weave === 'string' && (SAREE_WEAVES as readonly string[]).includes(weave);
}

export function isValidCondition(condition: unknown): boolean {
  return typeof condition === 'string' && (SAREE_CONDITIONS as readonly string[]).includes(condition);
}

export function isSafeImageUrl(url: unknown): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

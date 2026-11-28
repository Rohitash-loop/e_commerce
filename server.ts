import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AccountStatus,
  DefaultSortOption,
  DefaultWeaveFilter,
  FulfillmentStage,
  ManagedUserSummary,
  Order,
  OrderItem,
  PaymentGatewayId,
  PaymentStatus,
  PersonalSettings,
  PublicGatewayInfo,
  SareeProduct,
  SareeWeave,
  SiteSettings,
  UserProfile,
} from './src/types.ts';
import type { UserRecord } from './server/store.ts';
import {
  DEFAULT_PERSONAL_SETTINGS,
  UPLOADS_DIR,
  hashPassword,
  isSafeImageUrl,
  isValidCondition,
  isValidWeave,
  loadStore,
  saveStore,
  verifyPassword,
} from './server/store.ts';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const FULFILLMENT_STAGES: readonly FulfillmentStage[] = [
  'confirmed',
  'inspection',
  'packaging',
  'shipped',
  'delivered',
  'cancelled',
];

const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'paid',
  'pending_cod',
  'failed',
  'refunded',
];

const NON_SAREE_KEYWORDS = [
  'kurta',
  'lehenga',
  'sherwani',
  'trouser',
  'jeans',
  'shirt',
  't-shirt',
  'jacket',
  'dress',
  'gown',
  'salwar',
  'kameez',
  'dupatta',
  'shoe',
  'bag',
];

function containsNonSareeGarment(text: string): boolean {
  const lower = text.toLowerCase();
  return NON_SAREE_KEYWORDS.some((kw) => new RegExp(`\\b${kw}s?\\b`, 'i').test(lower));
}

interface TokenPayload {
  role: 'admin' | 'user';
  userId?: string;
  email?: string;
  iat: number;
  exp: number;
}

function signHmacToken(payload: TokenPayload): { token: string; expiresAt: number } {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return { token: `${encoded}.${sig}`, expiresAt: payload.exp };
}

function verifyHmacToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function signAdminToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  return signHmacToken({ role: 'admin', iat: now, exp: now + 1000 * 60 * 60 * 12 });
}

function verifyAdminToken(token: string): boolean {
  const payload = verifyHmacToken(token);
  return payload !== null && payload.role === 'admin';
}

function signUserToken(user: UserRecord): { token: string; expiresAt: number } {
  const now = Date.now();
  return signHmacToken({
    role: 'user',
    userId: user.id,
    email: user.email,
    iat: now,
    exp: now + 1000 * 60 * 60 * 12,
  });
}

function toPublicUser(user: UserRecord): UserProfile {
  return {
    id: user.id,
    role: 'user',
    status: user.status === 'suspended' ? 'suspended' : 'active',
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    personalSettings: user.personalSettings,
    createdAt: user.createdAt,
  };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyHmacToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  if (payload.role !== 'admin') {
    res.status(403).json({
      error: 'Access denied: Administrator privileges are required for this action.',
    });
    return;
  }
  next();
}

function requireSiteAccess(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to access this store.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyHmacToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  if (payload.role === 'admin') {
    res.locals.authUser = { role: 'admin' };
    next();
    return;
  }
  if (payload.role === 'user' && payload.userId) {
    const store = loadStore();
    const user = store.users.find((u) => u.id === payload.userId);
    if (!user) {
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'This account has been suspended by the administrator.' });
      return;
    }
    res.locals.authUser = { role: 'user', user };
    next();
    return;
  }
  res.status(401).json({ error: 'Please sign in to continue.' });
}

function requireNormalUser(req: Request, res: Response, next: NextFunction): void {
  requireSiteAccess(req, res, () => {
    const authUser = res.locals.authUser as { role: string; user?: UserRecord } | undefined;
    if (!authUser || authUser.role !== 'user' || !authUser.user) {
      res.status(403).json({ error: 'Member account required for personal user actions.' });
      return;
    }
    next();
  });
}

function signIntentToken(data: {
  intentId: string;
  gateway: PaymentGatewayId;
  amountInr: number;
}): string {
  const payload = Buffer.from(
    JSON.stringify({ ...data, exp: Date.now() + 1000 * 60 * 30 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyIntentToken(
  token: string,
  expectedGateway: PaymentGatewayId,
  expectedAmountInr: number
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      gateway: string;
      amountInr: number;
      exp: number;
    };
    return (
      parsed.gateway === expectedGateway &&
      parsed.amountInr === expectedAmountInr &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function stageLabel(stage: FulfillmentStage): string {
  switch (stage) {
    case 'confirmed':
      return 'Order Confirmed';
    case 'inspection':
      return 'Quality & Zari Inspection';
    case 'packaging':
      return 'Heirloom Packaging';
    case 'shipped':
      return 'Dispatched via Insured Courier';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Order Cancelled';
  }
}

function sanitizeShortText(value: unknown, minLen: number, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return null;
  return trimmed;
}

function validateImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  const defaultJsonParser = express.json({ limit: '1mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/admin/upload-image') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      dotfiles: 'deny',
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Public: site settings & storefront branding (needed for Login / Sign-In page)
  app.get('/api/settings', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      siteSettings: store.siteSettings,
      shipping: {
        freeShippingThresholdInr: store.gateways.freeShippingThresholdInr,
        standardShippingInr: store.gateways.standardShippingInr,
        codMaxOrderInr: store.gateways.codMaxOrderInr,
      },
    });
  });

  // Public: register a new member account
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      password?: unknown;
    };

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body.password === 'string' ? body.password.trim() : '';

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Enter your full name (2 to 80 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Provide a valid email address.' });
      return;
    }
    if (normalizePhone(phone).length < 8 || phone.length > 24) {
      res.status(400).json({ error: 'Provide a valid mobile number (at least 8 digits).' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be between 6 and 100 characters.' });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newUser: UserRecord = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      role: 'user',
      status: 'active',
      fullName,
      email,
      phone,
      passwordHash: hash,
      salt,
      personalSettings: {
        ...DEFAULT_PERSONAL_SETTINGS,
        defaultShippingAddress: { ...DEFAULT_PERSONAL_SETTINGS.defaultShippingAddress },
      },
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    saveStore(store);

    const session = signUserToken(newUser);
    res.status(201).json({
      ...session,
      role: 'user',
      user: toPublicUser(newUser),
    });
  });

  // Public: member sign in
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password.trim() : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({
        error: 'This user account is suspended. Please contact the store administrator.',
      });
      return;
    }

    const session = signUserToken(user);
    res.json({
      ...session,
      role: 'user',
      user: toPublicUser(user),
    });
  });

  // Protected: verify active session & return role + permissions
  app.get('/api/auth/session', requireSiteAccess, (_req: Request, res: Response) => {
    const authUser = res.locals.authUser as { role: 'admin' | 'user'; user?: UserRecord };
    if (authUser.role === 'admin') {
      res.json({
        role: 'admin',
        permissions: {
          dashboard: 'admin',
          manageUsers: true,
          viewAllAccounts: true,
          editAllProfiles: true,
          deleteAccounts: true,
          manageWebsiteContent: true,
          accessAdminSettings: true,
        },
      });
      return;
    }
    res.json({
      role: 'user',
      user: authUser.user ? toPublicUser(authUser.user) : null,
      permissions: {
        dashboard: 'user',
        manageUsers: false,
        viewAllAccounts: false,
        editAllProfiles: false,
        deleteAccounts: false,
        manageWebsiteContent: false,
        accessAdminSettings: false,
      },
    });
  });

  // Protected: get current signed-in user profile
  app.get('/api/auth/me', requireNormalUser, (_req: Request, res: Response) => {
    const authUser = res.locals.authUser as { user: UserRecord };
    res.json({ user: toPublicUser(authUser.user) });
  });

  // Protected (Normal User): edit OWN profile only
  app.patch('/api/user/profile', requireNormalUser, (req: Request, res: Response) => {
    const authUser = res.locals.authUser as { user: UserRecord };
    const body = req.body as { fullName?: unknown; phone?: unknown };

    const store = loadStore();
    const user = store.users.find((u) => u.id === authUser.user.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (body.fullName !== undefined) {
      const cleanName = sanitizeShortText(body.fullName, 2, 80);
      if (!cleanName) {
        res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
        return;
      }
      user.fullName = cleanName;
    }

    if (body.phone !== undefined) {
      const cleanPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      if (normalizePhone(cleanPhone).length < 8 || cleanPhone.length > 24) {
        res.status(400).json({ error: 'Provide a valid mobile number (at least 8 digits).' });
        return;
      }
      user.phone = cleanPhone;
    }

    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  // Protected (Normal User): update OWN personal settings only
  app.patch('/api/user/settings', requireNormalUser, (req: Request, res: Response) => {
    const authUser = res.locals.authUser as { user: UserRecord };
    const body = req.body as Partial<PersonalSettings>;

    const store = loadStore();
    const user = store.users.find((u) => u.id === authUser.user.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const nextSettings: PersonalSettings = {
      ...user.personalSettings,
      defaultShippingAddress: { ...user.personalSettings.defaultShippingAddress },
    };

    if (body.preferredWeave !== undefined) {
      if (body.preferredWeave === 'All' || isValidWeave(body.preferredWeave)) {
        nextSettings.preferredWeave = body.preferredWeave;
      } else {
        res.status(400).json({ error: 'Invalid preferred saree weave.' });
        return;
      }
    }

    if (body.preferredSort !== undefined) {
      if (
        body.preferredSort === 'featured' ||
        body.preferredSort === 'price-asc' ||
        body.preferredSort === 'price-desc'
      ) {
        nextSettings.preferredSort = body.preferredSort;
      } else {
        res.status(400).json({ error: 'Invalid preferred sort order.' });
        return;
      }
    }

    if (typeof body.orderAlertsEnabled === 'boolean') {
      nextSettings.orderAlertsEnabled = body.orderAlertsEnabled;
    }

    if (body.defaultShippingAddress && typeof body.defaultShippingAddress === 'object') {
      const addr = body.defaultShippingAddress;
      nextSettings.defaultShippingAddress = {
        line1: typeof addr.line1 === 'string' ? addr.line1.trim().slice(0, 160) : '',
        city: typeof addr.city === 'string' ? addr.city.trim().slice(0, 60) : '',
        state: typeof addr.state === 'string' ? addr.state.trim().slice(0, 60) : '',
        postalCode: typeof addr.postalCode === 'string' ? addr.postalCode.trim().slice(0, 20) : '',
        country:
          typeof addr.country === 'string' && addr.country.trim()
            ? addr.country.trim().slice(0, 60)
            : 'India',
      };
    }

    user.personalSettings = nextSettings;
    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  // Protected (Normal User): change OWN password
  app.post('/api/user/change-password', requireNormalUser, (req: Request, res: Response) => {
    const authUser = res.locals.authUser as { user: UserRecord };
    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';

    if (!currentPassword || newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({
        error: 'Provide your current password and a new password (6 to 100 characters).',
      });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.id === authUser.user.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (!verifyPassword(currentPassword, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.salt = salt;
    saveStore(store);

    res.json({ updated: true });
  });

  // Protected: list signed-in user's own orders
  app.get('/api/user/orders', requireSiteAccess, (_req: Request, res: Response) => {
    const authUser = res.locals.authUser as { role: string; user?: UserRecord } | undefined;
    if (!authUser || authUser.role !== 'user' || !authUser.user) {
      res.json({ orders: [] });
      return;
    }
    const store = loadStore();
    const targetUser = authUser.user;
    const orders = store.orders.filter(
      (o) =>
        o.userId === targetUser.id ||
        o.customerEmail.toLowerCase() === targetUser.email.toLowerCase()
    );
    res.json({ orders });
  });

  // Protected: list sarees (filterable by weave, era, q)
  app.get('/api/sarees', requireSiteAccess, (req: Request, res: Response) => {
    const store = loadStore();
    const weave = typeof req.query.weave === 'string' ? req.query.weave : '';
    const era = typeof req.query.era === 'string' ? req.query.era : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let items = store.sarees.slice();
    if (weave && weave !== 'All') {
      items = items.filter((s) => s.weave === weave);
    }
    if (era && era !== 'All') {
      items = items.filter((s) => s.era === era);
    }
    if (q) {
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.weave.toLowerCase().includes(q) ||
          s.origin.toLowerCase().includes(q) ||
          s.fabric.toLowerCase().includes(q) ||
          s.sku.toLowerCase().includes(q)
      );
    }
    res.json({ sarees: items });
  });

  // Protected: available payment gateways & shipping rules
  app.get('/api/gateways', requireSiteAccess, (_req: Request, res: Response) => {
    const store = loadStore();
    const gw = store.gateways;
    const stripeLive = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const razorpayLive = Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
    );

    const gateways: PublicGatewayInfo[] = [
      {
        id: 'razorpay',
        name: 'Razorpay',
        subtitle: 'UPI (GPay, PhonePe, BHIM), Indian Cards & NetBanking',
        enabled: gw.razorpayEnabled,
        mode: razorpayLive ? 'live' : 'sandbox',
        supportedMethods: ['UPI QR & VPA', 'RuPay / Visa / Mastercard', 'NetBanking'],
      },
      {
        id: 'stripe',
        name: 'Stripe',
        subtitle: 'International Credit & Debit Cards',
        enabled: gw.stripeEnabled,
        mode: stripeLive ? 'live' : 'sandbox',
        supportedMethods: ['Visa', 'Mastercard', 'Amex'],
      },
      {
        id: 'cod',
        name: 'Cash on Delivery',
        subtitle: `Insured doorstep collection up to ₹${gw.codMaxOrderInr.toLocaleString('en-IN')}`,
        enabled: gw.codEnabled,
        mode: 'direct',
        supportedMethods: ['Cash or UPI at Doorstep'],
        maxOrderInr: gw.codMaxOrderInr,
      },
    ];

    res.json({
      gateways,
      shipping: {
        freeShippingThresholdInr: gw.freeShippingThresholdInr,
        standardShippingInr: gw.standardShippingInr,
      },
    });
  });

  // Protected: create server-validated payment intent for Stripe or Razorpay
  app.post('/api/payments/create-intent', requireSiteAccess, async (req: Request, res: Response) => {
    const body = req.body as {
      gateway?: unknown;
      items?: Array<{ sareeId?: unknown; quantity?: unknown }>;
    };

    const gateway = body.gateway;
    if (gateway !== 'stripe' && gateway !== 'razorpay') {
      res.status(400).json({ error: 'Unsupported payment gateway for intent creation.' });
      return;
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Cart items are required.' });
      return;
    }

    const store = loadStore();
    if (gateway === 'stripe' && !store.gateways.stripeEnabled) {
      res.status(400).json({ error: 'Stripe gateway is currently disabled.' });
      return;
    }
    if (gateway === 'razorpay' && !store.gateways.razorpayEnabled) {
      res.status(400).json({ error: 'Razorpay gateway is currently disabled.' });
      return;
    }

    let subtotalInr = 0;
    for (const reqItem of body.items) {
      const saree = store.sarees.find((s) => s.id === reqItem.sareeId);
      const qty = typeof reqItem.quantity === 'number' ? Math.floor(reqItem.quantity) : 0;
      if (!saree || qty < 1) {
        res.status(400).json({ error: 'One or more selected sarees are unavailable.' });
        return;
      }
      if (saree.stock < qty) {
        res.status(409).json({
          error: `Only ${saree.stock} piece(s) remaining for ${saree.name}.`,
        });
        return;
      }
      subtotalInr += saree.priceInr * qty;
    }

    const shippingInr =
      subtotalInr >= store.gateways.freeShippingThresholdInr
        ? 0
        : store.gateways.standardShippingInr;
    const totalInr = subtotalInr + shippingInr;

    // Attempt real gateway API call if merchant credentials exist on server
    if (gateway === 'stripe' && process.env.STRIPE_SECRET_KEY?.trim()) {
      try {
        const params = new URLSearchParams({
          amount: String(totalInr * 100),
          currency: 'inr',
          'automatic_payment_methods[enabled]': 'true',
        });
        const stripeResp = await fetch('https://api.stripe.com/v1/payment_intents', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY.trim()}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        if (stripeResp.ok) {
          const stripeData = (await stripeResp.json()) as { id: string; client_secret?: string };
          const intentToken = signIntentToken({
            intentId: stripeData.id,
            gateway: 'stripe',
            amountInr: totalInr,
          });
          res.json({
            intentId: stripeData.id,
            intentToken,
            gateway: 'stripe',
            mode: 'live',
            amountInr: totalInr,
            clientSecret: stripeData.client_secret,
          });
          return;
        }
      } catch (err) {
        console.error('Stripe live intent error:', err);
      }
    }

    if (
      gateway === 'razorpay' &&
      process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
    ) {
      try {
        const authBasic = Buffer.from(
          `${process.env.RAZORPAY_KEY_ID.trim()}:${process.env.RAZORPAY_KEY_SECRET.trim()}`
        ).toString('base64');
        const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: totalInr * 100,
            currency: 'INR',
            receipt: `swk_rcpt_${Date.now()}`,
          }),
        });
        if (rzpResp.ok) {
          const rzpData = (await rzpResp.json()) as { id: string };
          const intentToken = signIntentToken({
            intentId: rzpData.id,
            gateway: 'razorpay',
            amountInr: totalInr,
          });
          res.json({
            intentId: rzpData.id,
            intentToken,
            gateway: 'razorpay',
            mode: 'live',
            amountInr: totalInr,
            razorpayKeyId: process.env.RAZORPAY_KEY_ID.trim(),
          });
          return;
        }
      } catch (err) {
        console.error('Razorpay live order error:', err);
      }
    }

    // Server-signed sandbox checkout session when merchant keys are not configured
    const intentId =
      gateway === 'razorpay'
        ? `order_Rzp${crypto.randomBytes(6).toString('hex')}`
        : `pi_Strp${crypto.randomBytes(6).toString('hex')}`;
    const intentToken = signIntentToken({
      intentId,
      gateway,
      amountInr: totalInr,
    });

    res.json({
      intentId,
      intentToken,
      gateway,
      mode: 'sandbox',
      amountInr: totalInr,
    });
  });

  // Protected: place order (re-validates stock, pricing, gateway, and creates tracking timeline)
  app.post('/api/orders', requireSiteAccess, (req: Request, res: Response) => {
    const body = req.body as {
      customerName?: unknown;
      customerEmail?: unknown;
      customerPhone?: unknown;
      shippingAddress?: {
        line1?: unknown;
        city?: unknown;
        state?: unknown;
        postalCode?: unknown;
        country?: unknown;
      };
      items?: Array<{ sareeId?: unknown; quantity?: unknown }>;
      paymentGateway?: unknown;
      intentToken?: unknown;
      paymentMethodDetail?: unknown;
    };

    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const addr = body.shippingAddress;

    if (
      customerName.length < 2 ||
      !customerEmail.includes('@') ||
      normalizePhone(customerPhone).length < 8 ||
      !addr ||
      typeof addr.line1 !== 'string' ||
      addr.line1.trim().length < 4 ||
      typeof addr.city !== 'string' ||
      addr.city.trim().length < 2 ||
      typeof addr.state !== 'string' ||
      addr.state.trim().length < 2 ||
      typeof addr.postalCode !== 'string' ||
      addr.postalCode.trim().length < 4
    ) {
      res.status(400).json({ error: 'Please complete all customer and shipping address fields.' });
      return;
    }

    const gateway = body.paymentGateway;
    if (gateway !== 'razorpay' && gateway !== 'stripe' && gateway !== 'cod') {
      res.status(400).json({ error: 'Invalid payment gateway selected.' });
      return;
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Your bag is empty.' });
      return;
    }

    const store = loadStore();

    if (gateway === 'razorpay' && !store.gateways.razorpayEnabled) {
      res.status(400).json({ error: 'Razorpay is currently unavailable.' });
      return;
    }
    if (gateway === 'stripe' && !store.gateways.stripeEnabled) {
      res.status(400).json({ error: 'Stripe is currently unavailable.' });
      return;
    }
    if (gateway === 'cod' && !store.gateways.codEnabled) {
      res.status(400).json({ error: 'Cash on Delivery is currently unavailable.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    let subtotalInr = 0;

    for (const reqItem of body.items) {
      const saree = store.sarees.find((s) => s.id === reqItem.sareeId);
      const qty = typeof reqItem.quantity === 'number' ? Math.floor(reqItem.quantity) : 0;
      if (!saree || qty < 1) {
        res.status(400).json({ error: 'Invalid saree item in order.' });
        return;
      }
      if (saree.stock < qty) {
        res.status(409).json({
          error: `Insufficient stock for ${saree.name} (${saree.stock} left).`,
        });
        return;
      }
      subtotalInr += saree.priceInr * qty;
      orderItems.push({
        sareeId: saree.id,
        sku: saree.sku,
        name: saree.name,
        weave: saree.weave,
        era: saree.era,
        priceInr: saree.priceInr,
        quantity: qty,
        imageUrl: saree.imageUrl,
      });
    }

    const shippingInr =
      subtotalInr >= store.gateways.freeShippingThresholdInr
        ? 0
        : store.gateways.standardShippingInr;
    const totalInr = subtotalInr + shippingInr;

    if (gateway === 'cod' && totalInr > store.gateways.codMaxOrderInr) {
      res.status(400).json({
        error: `Cash on Delivery is limited to orders up to ₹${store.gateways.codMaxOrderInr.toLocaleString('en-IN')}. Please use Razorpay or Stripe.`,
      });
      return;
    }

    if (gateway === 'stripe' || gateway === 'razorpay') {
      const token = typeof body.intentToken === 'string' ? body.intentToken : '';
      if (!verifyIntentToken(token, gateway, totalInr)) {
        res.status(400).json({ error: 'Payment authorization could not be verified. Please retry.' });
        return;
      }
    }

    // Decrement stock
    for (const item of orderItems) {
      const target = store.sarees.find((s) => s.id === item.sareeId);
      if (target) {
        target.stock = Math.max(0, target.stock - item.quantity);
      }
    }

    const nextNum = 1043 + store.orders.length;
    const orderId = `SWK-2026-${nextNum}`;
    const nowIso = new Date().toISOString();
    const etaDays = Math.max(1, Math.min(30, store.siteSettings.defaultEstimatedDeliveryDays || 5));
    const deliveryDate = new Date(Date.now() + etaDays * 24 * 60 * 60 * 1000).toLocaleDateString(
      'en-US',
      { month: 'short', day: 'numeric', year: 'numeric' }
    );

    const detailNote =
      typeof body.paymentMethodDetail === 'string' && body.paymentMethodDetail.trim()
        ? body.paymentMethodDetail.trim().slice(0, 60)
        : '';

    const paymentReference =
      gateway === 'cod'
        ? `COD-VERIFIED-${nextNum}`
        : gateway === 'razorpay'
          ? `pay_Rzp${crypto.randomBytes(5).toString('hex')}`
          : `pi_Strp${crypto.randomBytes(5).toString('hex')}`;

    const dispatchLocation = store.siteSettings.storeAddress || 'Subhash Bazaar, Tonk';

    const authUser = res.locals.authUser as { role: string; user?: UserRecord } | undefined;

    const newOrder: Order = {
      id: orderId,
      ...(authUser?.role === 'user' && authUser.user ? { userId: authUser.user.id } : {}),
      customerName: customerName.slice(0, 80),
      customerEmail: customerEmail.slice(0, 120),
      customerPhone: customerPhone.slice(0, 30),
      shippingAddress: {
        line1: addr.line1.trim().slice(0, 160),
        city: addr.city.trim().slice(0, 60),
        state: addr.state.trim().slice(0, 60),
        postalCode: addr.postalCode.trim().slice(0, 20),
        country:
          typeof addr.country === 'string' && addr.country.trim()
            ? addr.country.trim().slice(0, 60)
            : 'India',
      },
      items: orderItems,
      subtotalInr,
      shippingInr,
      totalInr,
      paymentGateway: gateway,
      paymentStatus: gateway === 'cod' ? 'pending_cod' : 'paid',
      paymentReference,
      fulfillmentStage: 'confirmed',
      courierName: 'BlueDart Insured Air',
      trackingNumber: `PENDING-AWB-${nextNum}`,
      estimatedDelivery: deliveryDate,
      trackingEvents: [
        {
          stage: 'confirmed',
          title:
            gateway === 'cod'
              ? 'COD Order Confirmed'
              : `Payment Settled via ${gateway === 'razorpay' ? 'Razorpay' : 'Stripe'}`,
          detail:
            gateway === 'cod'
              ? 'Customer contact verified for insured Cash on Delivery dispatch.'
              : `Transaction ${paymentReference}${detailNote ? ` (${detailNote})` : ''} authorized. Vintage saree reserved in ${store.siteSettings.storeName} vault.`,
          location: dispatchLocation,
          timestamp: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.orders.unshift(newOrder);
    saveStore(store);

    res.status(201).json({ order: newOrder });
  });

  // Protected: secure order tracking lookup (requires matching Order ID + Email or Phone)
  app.get('/api/orders/track', requireSiteAccess, (req: Request, res: Response) => {
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId.trim().toUpperCase() : '';
    const contact = typeof req.query.contact === 'string' ? req.query.contact.trim() : '';

    if (!orderId || !contact) {
      res.status(400).json({ error: 'Order ID and registered email or phone are required.' });
      return;
    }

    const store = loadStore();
    const order = store.orders.find((o) => o.id.toUpperCase() === orderId);
    if (!order) {
      res.status(404).json({ error: 'No order found with those details.' });
      return;
    }

    const emailMatches = order.customerEmail.toLowerCase() === contact.toLowerCase();
    const phoneDigits = normalizePhone(contact);
    const phoneMatches =
      phoneDigits.length >= 8 && normalizePhone(order.customerPhone) === phoneDigits;

    if (!emailMatches && !phoneMatches) {
      res.status(404).json({ error: 'No order found matching that Order ID and contact.' });
      return;
    }

    res.json({ order });
  });

  // Admin Auth: status check
  app.get('/api/admin/auth/status', (req: Request, res: Response) => {
    const store = loadStore();
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const hasClaimedHash = Boolean(store.adminAuth.passwordHash && store.adminAuth.salt);
    const setupRequired = !envConfigured && !hasClaimedHash;

    const header = req.headers.authorization;
    const authenticated =
      Boolean(header && header.startsWith('Bearer ')) &&
      verifyAdminToken(header!.slice('Bearer '.length).trim());

    res.json({ authenticated, setupRequired, envConfigured });
  });

  // Admin Auth: one-time first-run password claim (locked once claimed or if ADMIN_PASSCODE is set)
  app.post('/api/admin/auth/bootstrap', (req: Request, res: Response) => {
    const store = loadStore();
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({ error: 'Admin passcode is already managed via environment secrets.' });
      return;
    }
    if (store.adminAuth.passwordHash) {
      res.status(409).json({ error: 'Admin password has already been claimed.' });
      return;
    }

    const passcode = typeof (req.body as { passcode?: unknown }).passcode === 'string'
      ? (req.body as { passcode: string }).passcode.trim()
      : '';
    if (passcode.length < 6 || passcode.length > 100) {
      res.status(400).json({ error: 'Choose an admin password between 6 and 100 characters.' });
      return;
    }

    const { hash, salt } = hashPassword(passcode);
    store.adminAuth = {
      passwordHash: hash,
      salt,
      claimedAt: new Date().toISOString(),
    };
    saveStore(store);

    const session = signAdminToken();
    res.status(201).json({ ...session, role: 'admin' });
  });

  // Admin Auth: login
  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const passcode = typeof (req.body as { passcode?: unknown }).passcode === 'string'
      ? (req.body as { passcode: string }).passcode.trim()
      : '';

    if (!passcode) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!timingSafeStringMatch(passcode, envPasscode)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      res.json({ ...signAdminToken(), role: 'admin' });
      return;
    }

    const store = loadStore();
    if (!store.adminAuth.passwordHash || !store.adminAuth.salt) {
      res.status(409).json({ error: 'Admin setup required first.' });
      return;
    }

    if (!verifyPassword(passcode, store.adminAuth.passwordHash, store.adminAuth.salt)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    res.json({ ...signAdminToken(), role: 'admin' });
  });

  // Admin Auth: shopkeeper password rotation (when not managed by ADMIN_PASSCODE env)
  app.post('/api/admin/auth/change-password', requireAdmin, (req: Request, res: Response) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({
        error: 'Shopkeeper passcode is managed by ADMIN_PASSCODE in environment secrets.',
      });
      return;
    }

    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';

    if (!currentPassword || newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({
        error: 'Provide your current password and a new password (6 to 100 characters).',
      });
      return;
    }

    const store = loadStore();
    if (!store.adminAuth.passwordHash || !store.adminAuth.salt) {
      res.status(409).json({ error: 'Shopkeeper password has not been claimed yet.' });
      return;
    }

    if (!verifyPassword(currentPassword, store.adminAuth.passwordHash, store.adminAuth.salt)) {
      res.status(401).json({ error: 'Current shopkeeper password is incorrect.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    store.adminAuth = {
      passwordHash: hash,
      salt,
      claimedAt: new Date().toISOString(),
    };
    saveStore(store);

    res.json({ updated: true });
  });

  // Admin: dashboard overview
  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const store = loadStore();
    const totalRevenueInr = store.orders
      .filter((o) => o.fulfillmentStage !== 'cancelled' && o.paymentStatus !== 'refunded')
      .reduce((sum, o) => sum + o.totalInr, 0);
    const paidOrdersCount = store.orders.filter((o) => o.paymentStatus === 'paid').length;
    const pendingFulfillmentCount = store.orders.filter(
      (o) => o.fulfillmentStage !== 'delivered' && o.fulfillmentStage !== 'cancelled'
    ).length;
    const activeSareesCount = store.sarees.length;
    const totalUnitsInStock = store.sarees.reduce((sum, s) => sum + s.stock, 0);

    res.json({
      metrics: {
        totalRevenueInr,
        paidOrdersCount,
        pendingFulfillmentCount,
        activeSareesCount,
        totalUnitsInStock,
      },
      sarees: store.sarees,
      orders: store.orders,
      gateways: {
        ...store.gateways,
        stripeLiveConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
        razorpayLiveConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
        ),
      },
      siteSettings: store.siteSettings,
    });
  });

  // Admin: view all user accounts with order totals
  app.get('/api/admin/users', requireAdmin, (_req: Request, res: Response) => {
    const store = loadStore();
    const users: ManagedUserSummary[] = store.users.map((u) => {
      const userOrders = store.orders.filter(
        (o) =>
          o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase()
      );
      const totalSpentInr = userOrders
        .filter((o) => o.fulfillmentStage !== 'cancelled' && o.paymentStatus !== 'refunded')
        .reduce((sum, o) => sum + o.totalInr, 0);
      return {
        ...toPublicUser(u),
        ordersCount: userOrders.length,
        totalSpentInr,
      };
    });
    res.json({ users });
  });

  // Admin: edit any user profile or account status
  app.patch('/api/admin/users/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const body = req.body as {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      status?: unknown;
    };

    if (body.fullName !== undefined) {
      const cleanName = sanitizeShortText(body.fullName, 2, 80);
      if (!cleanName) {
        res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
        return;
      }
      user.fullName = cleanName;
    }

    if (body.email !== undefined) {
      const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120) {
        res.status(400).json({ error: 'Provide a valid email address.' });
        return;
      }
      const duplicate = store.users.some(
        (u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail
      );
      if (duplicate) {
        res.status(409).json({ error: 'Another user account already uses this email.' });
        return;
      }
      user.email = cleanEmail;
    }

    if (body.phone !== undefined) {
      const cleanPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      if (normalizePhone(cleanPhone).length < 8 || cleanPhone.length > 24) {
        res.status(400).json({ error: 'Provide a valid mobile number (at least 8 digits).' });
        return;
      }
      user.phone = cleanPhone;
    }

    if (body.status !== undefined) {
      if (body.status !== 'active' && body.status !== 'suspended') {
        res.status(400).json({ error: 'Account status must be active or suspended.' });
        return;
      }
      user.status = body.status as AccountStatus;
    }

    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  // Admin: delete any user account
  app.delete('/api/admin/users/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const idx = store.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    store.users.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: true });
  });

  // Admin: upload vintage saree photograph from shopkeeper device
  app.post(
    '/api/admin/upload-image',
    requireAdmin,
    express.json({ limit: '8mb' }),
    (req: Request, res: Response) => {
      const body = req.body as { dataBase64?: unknown; mimeType?: unknown };
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const rawData = typeof body.dataBase64 === 'string' ? body.dataBase64.trim() : '';

      const extMap: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      };
      const ext = extMap[mimeType];
      if (!ext) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP saree photos are supported.' });
        return;
      }

      const cleanedBase64 = rawData.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      if (!cleanedBase64) {
        res.status(400).json({ error: 'Image payload is required.' });
        return;
      }

      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Photo size must be under 5 MB.' });
        return;
      }

      if (!validateImageMagicBytes(buffer, mimeType)) {
        res.status(400).json({ error: 'Uploaded file signature does not match declared image type.' });
        return;
      }

      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const filename = `saree-${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ imageUrl: `/uploads/${filename}` });
    }
  );

  // Admin: add vintage saree (enforces sarees-only weave & keyword guard)
  app.post('/api/admin/sarees', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const weave = body.weave;
    const era = typeof body.era === 'string' ? body.era.trim() : '';
    const origin = typeof body.origin === 'string' ? body.origin.trim() : '';
    const fabric = typeof body.fabric === 'string' ? body.fabric.trim() : '';
    const condition = body.condition;
    const lengthMeters =
      typeof body.lengthMeters === 'string' && body.lengthMeters.trim()
        ? body.lengthMeters.trim()
        : '5.5m Saree + 0.85m Unstitched Blouse';
    const priceInr = Number(body.priceInr);
    const compareAtInr = body.compareAtInr ? Number(body.compareAtInr) : undefined;
    const stock = Math.max(0, Math.floor(Number(body.stock ?? 1)));
    const featured = Boolean(body.featured);
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const provenance = typeof body.provenance === 'string' ? body.provenance.trim() : '';
    const careNote =
      typeof body.careNote === 'string' && body.careNote.trim()
        ? body.careNote.trim()
        : 'Dry clean only; store folded in unbleached cotton mulmul.';

    if (name.length < 4 || name.length > 120) {
      res.status(400).json({ error: 'Saree title must be between 4 and 120 characters.' });
      return;
    }
    if (!isValidWeave(weave)) {
      res.status(400).json({ error: 'Select a valid vintage saree weave category.' });
      return;
    }
    if (
      containsNonSareeGarment(name) ||
      containsNonSareeGarment(fabric) ||
      containsNonSareeGarment(provenance)
    ) {
      res.status(400).json({
        error: 'Store policy restricts inventory strictly to vintage sarees only.',
      });
      return;
    }
    if (!isValidCondition(condition)) {
      res.status(400).json({ error: 'Select a valid archival condition.' });
      return;
    }
    if (!Number.isFinite(priceInr) || priceInr < 100 || priceInr > 2000000) {
      res.status(400).json({ error: 'Price must be between ₹100 and ₹20,00,000.' });
      return;
    }
    if (!isSafeImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Provide a valid image path or https URL.' });
      return;
    }

    const store = loadStore();
    const id = `saree-${weave.toLowerCase()}-${crypto.randomBytes(3).toString('hex')}`;
    const sku = `SWK-${weave.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newSaree: SareeProduct = {
      id,
      sku,
      name,
      weave: weave as SareeWeave,
      era: era || '1970s',
      origin: origin || 'Varanasi, India',
      fabric: fabric || 'Pure Handloom Silk & Zari',
      condition: condition as SareeProduct['condition'],
      lengthMeters,
      priceInr: Math.round(priceInr),
      ...(compareAtInr && Number.isFinite(compareAtInr) && compareAtInr > priceInr
        ? { compareAtInr: Math.round(compareAtInr) }
        : {}),
      stock,
      featured,
      imageUrl,
      provenance:
        provenance ||
        `Authenticated vintage handloom saree inspected by ${store.siteSettings.storeName} archivists.`,
      careNote,
      createdAt: new Date().toISOString(),
    };

    store.sarees.unshift(newSaree);
    saveStore(store);

    res.status(201).json({ saree: newSaree });
  });

  // Admin: bulk update prices, compare-at MRP, and stock across sarees
  app.patch('/api/admin/sarees/bulk-prices', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as {
      updates?: Array<{
        id?: unknown;
        priceInr?: unknown;
        compareAtInr?: unknown;
        stock?: unknown;
      }>;
    };

    if (!Array.isArray(body.updates) || body.updates.length === 0 || body.updates.length > 500) {
      res.status(400).json({ error: 'Provide between 1 and 500 saree price updates.' });
      return;
    }

    const store = loadStore();
    const sareeMap = new Map(store.sarees.map((s) => [s.id, s]));

    // Validate all rows before mutating
    const validated: Array<{
      saree: SareeProduct;
      priceInr: number;
      compareAtInr?: number | null;
      stock?: number;
    }> = [];

    for (const row of body.updates) {
      if (typeof row.id !== 'string') {
        res.status(400).json({ error: 'Each update requires a valid saree ID.' });
        return;
      }
      const saree = sareeMap.get(row.id);
      if (!saree) {
        res.status(404).json({ error: `Saree ${row.id} not found.` });
        return;
      }
      const price = Number(row.priceInr);
      if (!Number.isFinite(price) || price < 100 || price > 2000000) {
        res.status(400).json({
          error: `Price for "${saree.name}" must be between ₹100 and ₹20,00,000.`,
        });
        return;
      }
      const roundedPrice = Math.round(price);

      let nextCompareAt: number | null | undefined = undefined;
      if (row.compareAtInr === null || row.compareAtInr === '' || row.compareAtInr === 0) {
        nextCompareAt = null;
      } else if (row.compareAtInr !== undefined) {
        const cmp = Number(row.compareAtInr);
        if (!Number.isFinite(cmp) || cmp < 0 || cmp > 5000000) {
          res.status(400).json({ error: `Invalid compare-at price for "${saree.name}".` });
          return;
        }
        nextCompareAt = cmp > roundedPrice ? Math.round(cmp) : null;
      }

      let nextStock: number | undefined = undefined;
      if (row.stock !== undefined) {
        const st = Math.floor(Number(row.stock));
        if (!Number.isFinite(st) || st < 0 || st > 10000) {
          res.status(400).json({ error: `Invalid stock count for "${saree.name}".` });
          return;
        }
        nextStock = st;
      }

      validated.push({
        saree,
        priceInr: roundedPrice,
        compareAtInr: nextCompareAt,
        stock: nextStock,
      });
    }

    for (const entry of validated) {
      entry.saree.priceInr = entry.priceInr;
      if (entry.compareAtInr === null) {
        delete entry.saree.compareAtInr;
      } else if (entry.compareAtInr !== undefined) {
        entry.saree.compareAtInr = entry.compareAtInr;
      } else if (entry.saree.compareAtInr && entry.saree.compareAtInr <= entry.priceInr) {
        delete entry.saree.compareAtInr;
      }
      if (entry.stock !== undefined) {
        entry.saree.stock = entry.stock;
      }
    }

    saveStore(store);
    res.json({ updatedCount: validated.length, sarees: store.sarees });
  });

  // Admin: update vintage saree
  app.patch('/api/admin/sarees/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const saree = store.sarees.find((s) => s.id === req.params.id);
    if (!saree) {
      res.status(404).json({ error: 'Saree not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (typeof body.name === 'string') {
      const trimmed = body.name.trim();
      if (trimmed.length < 4 || containsNonSareeGarment(trimmed)) {
        res.status(400).json({ error: 'Invalid saree title (sarees only).' });
        return;
      }
      saree.name = trimmed.slice(0, 120);
    }
    if (body.weave !== undefined) {
      if (!isValidWeave(body.weave)) {
        res.status(400).json({ error: 'Invalid saree weave.' });
        return;
      }
      saree.weave = body.weave;
    }
    if (typeof body.era === 'string' && body.era.trim()) {
      saree.era = body.era.trim().slice(0, 40);
    }
    if (typeof body.origin === 'string' && body.origin.trim()) {
      saree.origin = body.origin.trim().slice(0, 80);
    }
    if (typeof body.fabric === 'string' && body.fabric.trim()) {
      const trimmedFabric = body.fabric.trim();
      if (containsNonSareeGarment(trimmedFabric)) {
        res.status(400).json({ error: 'Fabric description violates sarees-only policy.' });
        return;
      }
      saree.fabric = trimmedFabric.slice(0, 120);
    }
    if (typeof body.lengthMeters === 'string' && body.lengthMeters.trim()) {
      saree.lengthMeters = body.lengthMeters.trim().slice(0, 80);
    }
    if (typeof body.careNote === 'string' && body.careNote.trim()) {
      saree.careNote = body.careNote.trim().slice(0, 240);
    }
    if (body.condition !== undefined && isValidCondition(body.condition)) {
      saree.condition = body.condition as SareeProduct['condition'];
    }
    if (body.priceInr !== undefined) {
      const price = Number(body.priceInr);
      if (!Number.isFinite(price) || price < 100 || price > 2000000) {
        res.status(400).json({ error: 'Price must be between ₹100 and ₹20,00,000.' });
        return;
      }
      saree.priceInr = Math.round(price);
    }
    if (body.compareAtInr !== undefined) {
      if (body.compareAtInr === null || body.compareAtInr === '' || Number(body.compareAtInr) === 0) {
        delete saree.compareAtInr;
      } else {
        const cmp = Number(body.compareAtInr);
        if (Number.isFinite(cmp) && cmp > saree.priceInr && cmp <= 5000000) {
          saree.compareAtInr = Math.round(cmp);
        } else {
          delete saree.compareAtInr;
        }
      }
    } else if (saree.compareAtInr && saree.compareAtInr <= saree.priceInr) {
      delete saree.compareAtInr;
    }
    if (body.stock !== undefined) {
      const stock = Math.floor(Number(body.stock));
      if (!Number.isFinite(stock) || stock < 0 || stock > 10000) {
        res.status(400).json({ error: 'Stock cannot be negative.' });
        return;
      }
      saree.stock = stock;
    }
    if (typeof body.featured === 'boolean') {
      saree.featured = body.featured;
    }
    if (typeof body.imageUrl === 'string' && isSafeImageUrl(body.imageUrl)) {
      saree.imageUrl = body.imageUrl.trim();
    }
    if (typeof body.provenance === 'string' && body.provenance.trim()) {
      const trimmedProv = body.provenance.trim();
      if (containsNonSareeGarment(trimmedProv)) {
        res.status(400).json({ error: 'Provenance notes violate sarees-only policy.' });
        return;
      }
      saree.provenance = trimmedProv.slice(0, 800);
    }

    saveStore(store);
    res.json({ saree });
  });

  // Admin: delete vintage saree
  app.delete('/api/admin/sarees/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const idx = store.sarees.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Saree not found.' });
      return;
    }
    store.sarees.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: true });
  });

  // Admin: update order fulfillment stage, courier, tracking ID, payment status
  app.patch('/api/admin/orders/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const body = req.body as {
      fulfillmentStage?: unknown;
      courierName?: unknown;
      trackingNumber?: unknown;
      estimatedDelivery?: unknown;
      paymentStatus?: unknown;
      eventNote?: unknown;
      eventLocation?: unknown;
    };

    const prevStage = order.fulfillmentStage;

    if (body.fulfillmentStage !== undefined) {
      if (
        typeof body.fulfillmentStage !== 'string' ||
        !(FULFILLMENT_STAGES as readonly string[]).includes(body.fulfillmentStage)
      ) {
        res.status(400).json({ error: 'Invalid fulfillment stage.' });
        return;
      }
      order.fulfillmentStage = body.fulfillmentStage as FulfillmentStage;
    }

    if (body.paymentStatus !== undefined) {
      if (
        typeof body.paymentStatus !== 'string' ||
        !(PAYMENT_STATUSES as readonly string[]).includes(body.paymentStatus)
      ) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      order.paymentStatus = body.paymentStatus as PaymentStatus;
    }

    if (typeof body.courierName === 'string' && body.courierName.trim()) {
      order.courierName = body.courierName.trim().slice(0, 80);
    }
    if (typeof body.trackingNumber === 'string' && body.trackingNumber.trim()) {
      order.trackingNumber = body.trackingNumber.trim().slice(0, 80);
    }
    if (typeof body.estimatedDelivery === 'string' && body.estimatedDelivery.trim()) {
      order.estimatedDelivery = body.estimatedDelivery.trim().slice(0, 40);
    }

    const customNote = typeof body.eventNote === 'string' ? body.eventNote.trim() : '';
    const customLocation =
      typeof body.eventLocation === 'string' && body.eventLocation.trim()
        ? body.eventLocation.trim().slice(0, 80)
        : 'Subhash Bazaar, Tonk';

    if (order.fulfillmentStage !== prevStage || customNote) {
      order.trackingEvents.push({
        stage: order.fulfillmentStage,
        title: stageLabel(order.fulfillmentStage),
        detail:
          customNote ||
          `Order moved to ${stageLabel(order.fulfillmentStage)} (${order.courierName} · ${order.trackingNumber}).`,
        location: customLocation,
        timestamp: new Date().toISOString(),
      });
    }

    order.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json({ order });
  });

  // Admin: update payment gateway settings
  app.patch('/api/admin/gateways', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const body = req.body as Record<string, unknown>;

    if (typeof body.stripeEnabled === 'boolean') {
      store.gateways.stripeEnabled = body.stripeEnabled;
    }
    if (typeof body.razorpayEnabled === 'boolean') {
      store.gateways.razorpayEnabled = body.razorpayEnabled;
    }
    if (typeof body.codEnabled === 'boolean') {
      store.gateways.codEnabled = body.codEnabled;
    }
    if (body.codMaxOrderInr !== undefined) {
      const val = Number(body.codMaxOrderInr);
      if (Number.isFinite(val) && val >= 5000 && val <= 200000) {
        store.gateways.codMaxOrderInr = Math.round(val);
      }
    }
    if (body.freeShippingThresholdInr !== undefined) {
      const val = Number(body.freeShippingThresholdInr);
      if (Number.isFinite(val) && val >= 0 && val <= 100000) {
        store.gateways.freeShippingThresholdInr = Math.round(val);
      }
    }
    if (body.standardShippingInr !== undefined) {
      const val = Number(body.standardShippingInr);
      if (Number.isFinite(val) && val >= 0 && val <= 5000) {
        store.gateways.standardShippingInr = Math.round(val);
      }
    }

    saveStore(store);
    res.json({
      gateways: {
        ...store.gateways,
        stripeLiveConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
        razorpayLiveConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
        ),
      },
    });
  });

  // Admin: update site default settings
  app.patch('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const body = req.body as Partial<Record<keyof SiteSettings, unknown>>;
    const next: SiteSettings = { ...store.siteSettings };

    const storeName = sanitizeShortText(body.storeName, 2, 60);
    if (body.storeName !== undefined) {
      if (!storeName) {
        res.status(400).json({ error: 'Store name must be 2 to 60 characters.' });
        return;
      }
      next.storeName = storeName;
    }
    const locationTagline = sanitizeShortText(body.locationTagline, 3, 100);
    if (body.locationTagline !== undefined) {
      if (!locationTagline) {
        res.status(400).json({ error: 'Location tagline must be 3 to 100 characters.' });
        return;
      }
      next.locationTagline = locationTagline;
    }
    const heroHeadline = sanitizeShortText(body.heroHeadline, 6, 140);
    if (body.heroHeadline !== undefined) {
      if (!heroHeadline) {
        res.status(400).json({ error: 'Hero headline must be 6 to 140 characters.' });
        return;
      }
      next.heroHeadline = heroHeadline;
    }
    const heroSubheading = sanitizeShortText(body.heroSubheading, 10, 400);
    if (body.heroSubheading !== undefined) {
      if (!heroSubheading) {
        res.status(400).json({ error: 'Hero subheading must be 10 to 400 characters.' });
        return;
      }
      next.heroSubheading = heroSubheading;
    }
    const shopkeeperName = sanitizeShortText(body.shopkeeperName, 2, 80);
    if (body.shopkeeperName !== undefined) {
      if (!shopkeeperName) {
        res.status(400).json({ error: 'Shopkeeper name must be 2 to 80 characters.' });
        return;
      }
      next.shopkeeperName = shopkeeperName;
    }
    const supportEmail = sanitizeShortText(body.supportEmail, 5, 120);
    if (body.supportEmail !== undefined) {
      if (!supportEmail || !supportEmail.includes('@')) {
        res.status(400).json({ error: 'Provide a valid support email address.' });
        return;
      }
      next.supportEmail = supportEmail;
    }
    const supportPhone = sanitizeShortText(body.supportPhone, 6, 30);
    if (body.supportPhone !== undefined) {
      if (!supportPhone) {
        res.status(400).json({ error: 'Provide a valid support phone number.' });
        return;
      }
      next.supportPhone = supportPhone;
    }
    const storeAddress = sanitizeShortText(body.storeAddress, 4, 160);
    if (body.storeAddress !== undefined) {
      if (!storeAddress) {
        res.status(400).json({ error: 'Store address must be 4 to 160 characters.' });
        return;
      }
      next.storeAddress = storeAddress;
    }
    const heritageHeading = sanitizeShortText(body.heritageHeading, 6, 120);
    if (body.heritageHeading !== undefined) {
      if (!heritageHeading) {
        res.status(400).json({ error: 'Heritage heading must be 6 to 120 characters.' });
        return;
      }
      next.heritageHeading = heritageHeading;
    }
    const footerNote = sanitizeShortText(body.footerNote, 3, 140);
    if (body.footerNote !== undefined) {
      if (!footerNote) {
        res.status(400).json({ error: 'Footer note must be 3 to 140 characters.' });
        return;
      }
      next.footerNote = footerNote;
    }
    if (body.defaultWeave !== undefined) {
      if (body.defaultWeave === 'All' || isValidWeave(body.defaultWeave)) {
        next.defaultWeave = body.defaultWeave as DefaultWeaveFilter;
      } else {
        res.status(400).json({ error: 'Invalid default weave selection.' });
        return;
      }
    }
    if (body.defaultSort !== undefined) {
      if (
        body.defaultSort === 'featured' ||
        body.defaultSort === 'price-asc' ||
        body.defaultSort === 'price-desc'
      ) {
        next.defaultSort = body.defaultSort as DefaultSortOption;
      } else {
        res.status(400).json({ error: 'Invalid default sort option.' });
        return;
      }
    }
    if (body.sareesPerPage !== undefined) {
      const perPage = Number(body.sareesPerPage);
      if (perPage === 6 || perPage === 9 || perPage === 12 || perPage === 18) {
        next.sareesPerPage = perPage;
      } else {
        res.status(400).json({ error: 'Sarees per page must be 6, 9, 12, or 18.' });
        return;
      }
    }
    if (typeof body.showCompareAtPrice === 'boolean') {
      next.showCompareAtPrice = body.showCompareAtPrice;
    }
    if (body.defaultEstimatedDeliveryDays !== undefined) {
      const days = Math.floor(Number(body.defaultEstimatedDeliveryDays));
      if (!Number.isFinite(days) || days < 1 || days > 30) {
        res.status(400).json({ error: 'Default delivery days must be between 1 and 30.' });
        return;
      }
      next.defaultEstimatedDeliveryDays = days;
    }

    store.siteSettings = next;
    saveStore(store);
    res.json({ siteSettings: store.siteSettings });
  });

  // Vite middleware in dev, static serving in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sawastik Saree server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

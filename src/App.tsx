import { useCallback, useEffect, useState } from 'react';
import type {
  CartItem,
  Order,
  PublicGatewayInfo,
  SareeProduct,
  SiteSettings,
  UserProfile,
} from './types.ts';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { SareeCatalog } from './components/SareeCatalog.tsx';
import { SareeDetailModal } from './components/SareeDetailModal.tsx';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer.tsx';
import { OrderTrackingPage } from './components/OrderTrackingPage.tsx';
import { AdminPage } from './components/AdminPage.tsx';
import { HeritageSection } from './components/HeritageSection.tsx';
import { Footer } from './components/Footer.tsx';
import {
  UserAuthPage,
  type AuthenticatedSession,
  type AuthMode,
} from './components/UserAuthPage.tsx';
import { UserDashboardPage } from './components/UserDashboardPage.tsx';

const FALLBACK_SITE_SETTINGS: SiteSettings = {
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

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'store';
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin' || path === '/shopkeeper') return 'admin';
  if (path === '/dashboard' || path === '/account') return 'dashboard';
  if (path === '/track') return 'tracking';
  return 'store';
}

function getInitialAuthMode(): AuthMode {
  if (typeof window === 'undefined') return 'login';
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin' || path === '/shopkeeper') return 'admin';
  return 'login';
}

export default function App() {
  // Hold verified role session token strictly in React memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthenticatedSession | null>(null);

  const [activeView, setActiveView] = useState<AppView>(getInitialView);
  const [sarees, setSarees] = useState<SareeProduct[]>([]);
  const [loadingSarees, setLoadingSarees] = useState(false);
  const [gateways, setGateways] = useState<PublicGatewayInfo[]>([]);
  const [freeShippingThresholdInr, setFreeShippingThresholdInr] = useState(1999);
  const [standardShippingInr, setStandardShippingInr] = useState(150);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(FALLBACK_SITE_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [selectedSaree, setSelectedSaree] = useState<SareeProduct | null>(null);

  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [trackingLookup, setTrackingLookup] = useState<{
    orderId: string;
    contact: string;
  } | null>(null);

  const sessionToken = session?.token ?? null;
  const sessionRole = session?.role ?? null;

  const loadPublicBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = (await res.json()) as {
          siteSettings?: SiteSettings;
          shipping?: {
            freeShippingThresholdInr: number;
            standardShippingInr: number;
          };
        };
        if (data.siteSettings) setSiteSettings(data.siteSettings);
        if (data.shipping) {
          setFreeShippingThresholdInr(data.shipping.freeShippingThresholdInr);
          setStandardShippingInr(data.shipping.standardShippingInr);
        }
      }
    } catch {
      // Fall back to default branding cleanly
    }
  }, []);

  const loadStorefrontData = useCallback(async () => {
    await loadPublicBranding();
    if (!sessionToken || !sessionRole) return;

    setLoadingSarees(true);
    try {
      const headers = { Authorization: `Bearer ${sessionToken}` };
      const [sessionRes, sareesRes, gatewaysRes, ordersRes] = await Promise.all([
        fetch('/api/auth/session', { headers }),
        fetch('/api/sarees', { headers }),
        fetch('/api/gateways', { headers }),
        sessionRole === 'user' ? fetch('/api/user/orders', { headers }) : Promise.resolve(null),
      ]);

      if (
        sessionRes.status === 401 ||
        sessionRes.status === 403 ||
        sareesRes.status === 401 ||
        sareesRes.status === 403 ||
        gatewaysRes.status === 401 ||
        gatewaysRes.status === 403
      ) {
        setSession(null);
        setSarees([]);
        setGateways([]);
        setRecentOrders([]);
        return;
      }

      if (sessionRes.ok) {
        const verified = (await sessionRes.json()) as { role?: 'admin' | 'user' };
        if (verified.role && verified.role !== sessionRole) {
          setSession(null);
          return;
        }
      }

      if (sareesRes.ok) {
        const sData = (await sareesRes.json()) as { sarees: SareeProduct[] };
        setSarees(sData.sarees);
      }
      if (gatewaysRes.ok) {
        const gData = (await gatewaysRes.json()) as {
          gateways: PublicGatewayInfo[];
          shipping: {
            freeShippingThresholdInr: number;
            standardShippingInr: number;
          };
        };
        setGateways(gData.gateways);
        setFreeShippingThresholdInr(gData.shipping.freeShippingThresholdInr);
        setStandardShippingInr(gData.shipping.standardShippingInr);
      }
      if (ordersRes && ordersRes.ok) {
        const oData = (await ordersRes.json()) as { orders: Order[] };
        setRecentOrders(oData.orders);
      } else if (sessionRole === 'admin') {
        setRecentOrders([]);
      }
    } finally {
      setLoadingSarees(false);
    }
  }, [loadPublicBranding, sessionRole, sessionToken]);

  useEffect(() => {
    void loadPublicBranding();
  }, [loadPublicBranding]);

  useEffect(() => {
    if (sessionToken) {
      void loadStorefrontData();
    }
  }, [sessionToken, loadStorefrontData]);

  useEffect(() => {
    document.title = `${siteSettings.storeName} — Vintage Heirloom Sarees`;
  }, [siteSettings.storeName]);

  const handleSignOut = useCallback(() => {
    setSession(null);
    setCart([]);
    setBagOpen(false);
    setSelectedSaree(null);
    setRecentOrders([]);
    setTrackingLookup(null);
    setSarees([]);
    setActiveView('store');
  }, []);

  function handleNavigate(view: AppView, sectionId?: string) {
    // Role-based view guard: never route normal users into admin or admins into user dashboard
    let safeView: AppView = view;
    if (session?.role === 'user' && view === 'admin') {
      safeView = 'dashboard';
    } else if (session?.role === 'admin' && view === 'dashboard') {
      safeView = 'admin';
    }

    setActiveView(safeView);
    if (safeView === 'store' && sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleAddToBag(saree: SareeProduct) {
    if (saree.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.saree.id === saree.id);
      if (existing) {
        if (existing.quantity >= saree.stock) return prev;
        return prev.map((i) =>
          i.saree.id === saree.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { saree, quantity: 1 }];
    });
    setBagOpen(true);
  }

  function handleBuyNow(saree: SareeProduct) {
    setSelectedSaree(null);
    handleAddToBag(saree);
  }

  function handleUpdateQty(sareeId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.saree.id !== sareeId) return item;
          const nextQty = Math.min(item.saree.stock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveItem(sareeId: string) {
    setCart((prev) => prev.filter((item) => item.saree.id !== sareeId));
  }

  function handleOrderComplete(order: Order) {
    setCart([]);
    setRecentOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
    void loadStorefrontData();
  }

  function handleTrackOrder(order: Order) {
    setTrackingLookup({ orderId: order.id, contact: order.customerEmail });
    setActiveView('tracking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleUserUpdated(updatedUser: UserProfile) {
    setSession((prev) =>
      prev && prev.role === 'user' ? { ...prev, user: updatedUser } : prev
    );
  }

  // Mandatory unified Sign-In / Registration gate for every visitor (Admin & Normal User)
  if (!session) {
    return (
      <UserAuthPage
        siteSettings={siteSettings}
        defaultMode={getInitialAuthMode()}
        onAuthenticated={(nextSession) => {
          setSession(nextSession);
          setActiveView(nextSession.role === 'admin' ? 'admin' : 'store');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  // Resolve safe view strictly against account role
  const effectiveView: AppView =
    session.role === 'user' && activeView === 'admin'
      ? 'dashboard'
      : session.role === 'admin' && activeView === 'dashboard'
        ? 'admin'
        : activeView;

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const catalogDefaultWeave =
    session.role === 'user' && session.user.personalSettings.preferredWeave !== 'All'
      ? session.user.personalSettings.preferredWeave
      : siteSettings.defaultWeave;
  const catalogDefaultSort =
    session.role === 'user'
      ? session.user.personalSettings.preferredSort
      : siteSettings.defaultSort;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF6F0] text-[#1F171A]">
      <TopBar
        activeView={effectiveView}
        onNavigate={handleNavigate}
        bagCount={totalBagCount}
        onOpenBag={() => setBagOpen(true)}
        storeName={siteSettings.storeName}
        userRole={session.role}
        userName={session.role === 'admin' ? siteSettings.shopkeeperName : session.user.fullName}
        onSignOut={handleSignOut}
      />

      <div className="flex-1">
        {effectiveView === 'store' && (
          <>
            <HeroSection
              onExploreCollection={() => handleNavigate('store', 'collection')}
              onOpenTracking={() => handleNavigate('tracking')}
              freeShippingThresholdInr={freeShippingThresholdInr}
              siteSettings={siteSettings}
            />
            <SareeCatalog
              sarees={sarees}
              loading={loadingSarees}
              onSelectSaree={(saree) => setSelectedSaree(saree)}
              onAddToBag={handleAddToBag}
              defaultWeave={catalogDefaultWeave}
              defaultSort={catalogDefaultSort}
              sareesPerPage={siteSettings.sareesPerPage}
              showCompareAtPrice={siteSettings.showCompareAtPrice}
            />
            <HeritageSection siteSettings={siteSettings} />
          </>
        )}

        {effectiveView === 'tracking' && (
          <OrderTrackingPage
            initialLookup={trackingLookup}
            recentOrders={recentOrders}
            authToken={session.token}
          />
        )}

        {effectiveView === 'dashboard' && session.role === 'user' && (
          <UserDashboardPage
            user={session.user}
            authToken={session.token}
            orders={recentOrders}
            siteSettings={siteSettings}
            onUserUpdated={handleUserUpdated}
            onTrackOrder={handleTrackOrder}
          />
        )}

        {effectiveView === 'admin' && session.role === 'admin' && (
          <AdminPage
            initialToken={session.token}
            onCatalogMutated={loadStorefrontData}
            onSignOut={handleSignOut}
          />
        )}
      </div>

      <Footer
        onNavigate={handleNavigate}
        siteSettings={siteSettings}
        userRole={session.role}
      />

      <SareeDetailModal
        saree={selectedSaree}
        onClose={() => setSelectedSaree(null)}
        onAddToBag={(saree) => {
          setSelectedSaree(null);
          handleAddToBag(saree);
        }}
        onBuyNow={handleBuyNow}
      />

      <CartCheckoutDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={cart}
        gateways={gateways}
        freeShippingThresholdInr={freeShippingThresholdInr}
        standardShippingInr={standardShippingInr}
        storeAddress={siteSettings.storeAddress}
        authToken={session.token}
        currentUser={session.role === 'user' ? session.user : null}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderComplete={handleOrderComplete}
        onTrackOrder={handleTrackOrder}
      />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ImagePlus,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type {
  AccountStatus,
  AdminDashboardData,
  DefaultSortOption,
  DefaultWeaveFilter,
  FulfillmentStage,
  ManagedUserSummary,
  Order,
  PaymentStatus,
  SareeCondition,
  SareeProduct,
  SareeWeave,
  SiteSettings,
} from '../types.ts';
import { SAREE_CONDITIONS, SAREE_WEAVES } from '../types.ts';
import {
  formatDateTime,
  formatInr,
  getGatewayLabel,
  getPaymentStatusLabel,
  getStageLabel,
} from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface AdminPageProps {
  initialToken?: string | null;
  onCatalogMutated: () => void;
  onSignOut?: () => void;
}

type AdminTab = 'inventory' | 'users' | 'orders' | 'settings' | 'gateways';

interface PriceDraft {
  priceInr: string;
  compareAtInr: string;
  stock: string;
}

const IMAGE_PRESETS = [
  {
    label: 'Banarasi Crimson Zari',
    url: '/src/assets/images/saree_banarasi_crimson_1795775962673.jpg',
  },
  {
    label: 'Banarasi Emerald Organza',
    url: '/src/assets/images/saree_banarasi_emerald_1795776693104.jpg',
  },
  {
    label: 'Kanjeevaram Ochre Temple',
    url: '/src/assets/images/saree_kanjeevaram_ochre_1795775965001.jpg',
  },
  {
    label: 'Patan Patola Emerald',
    url: '/src/assets/images/saree_patola_emerald_1795775964967.jpg',
  },
  {
    label: 'Chanderi Ivory Tissue',
    url: '/src/assets/images/saree_chanderi_ivory_1795775964948.jpg',
  },
  {
    label: 'Paithani Peacock Plum',
    url: '/src/assets/images/saree_paithani_peacock_1795775965994.jpg',
  },
  {
    label: 'Bandhani Crimson Tie-Dye',
    url: '/src/assets/images/saree_bandhani_red_1795776692373.jpg',
  },
  {
    label: 'Tussar Champagne Madhubani',
    url: '/src/assets/images/saree_tussar_gold_1795776692989.jpg',
  },
  {
    label: 'Baluchari Midnight Indigo',
    url: '/src/assets/images/saree_baluchari_indigo_1795776692930.jpg',
  },
  {
    label: 'Atelier Vault Table',
    url: '/src/assets/images/hero_vintage_saree_1795775964127.jpg',
  },
];

export function AdminPage({
  initialToken = null,
  onCatalogMutated,
  onSignOut,
}: AdminPageProps) {
  // Hold bearer token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(initialToken);
  const [authStatus, setAuthStatus] = useState<{
    setupRequired: boolean;
    envConfigured: boolean;
    loading: boolean;
  }>({ setupRequired: false, envConfigured: false, loading: true });

  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('inventory');
  const [statusNotice, setStatusNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // User account management state (Admin only)
  const [users, setUsers] = useState<ManagedUserSummary[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | AccountStatus>('all');
  const [editingUser, setEditingUser] = useState<ManagedUserSummary | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserStatus, setEditUserStatus] = useState<AccountStatus>('active');
  const [savingUserEdit, setSavingUserEdit] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  // Order editing state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderStage, setOrderStage] = useState<FulfillmentStage>('confirmed');
  const [orderPaymentStatus, setOrderPaymentStatus] = useState<PaymentStatus>('paid');
  const [orderCourier, setOrderCourier] = useState('');
  const [orderTracking, setOrderTracking] = useState('');
  const [orderEta, setOrderEta] = useState('');
  const [orderEventNote, setOrderEventNote] = useState('');
  const [orderEventLocation, setOrderEventLocation] = useState('Subhash Bazaar, Tonk');

  // Saree upload / modal state
  const [showSareeModal, setShowSareeModal] = useState(false);
  const [editingSaree, setEditingSaree] = useState<SareeProduct | null>(null);
  const [sareeName, setSareeName] = useState('');
  const [sareeWeave, setSareeWeave] = useState<SareeWeave>('Banarasi');
  const [sareeEra, setSareeEra] = useState('1970s');
  const [sareeOrigin, setSareeOrigin] = useState('Varanasi, Uttar Pradesh');
  const [sareeFabric, setSareeFabric] = useState('Pure Katan Silk & Zari');
  const [sareeCondition, setSareeCondition] = useState<SareeCondition>('Mint Archival');
  const [sareeLength, setSareeLength] = useState('5.5m Saree + 0.85m Unstitched Blouse');
  const [sareePrice, setSareePrice] = useState('2950');
  const [sareeCompareAt, setSareeCompareAt] = useState('');
  const [sareeStock, setSareeStock] = useState('1');
  const [sareeFeatured, setSareeFeatured] = useState(true);
  const [sareeImageUrl, setSareeImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [sareeProvenance, setSareeProvenance] = useState('');
  const [sareeCareNote, setSareeCareNote] = useState(
    'Dry clean only; store folded in unbleached cotton mulmul.'
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Inventory filter & inline pricing state
  const [inventoryWeaveFilter, setInventoryWeaveFilter] = useState<string>('All');
  const [inventoryQuery, setInventoryQuery] = useState<string>('');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, PriceDraft>>({});
  const [savingBulkPrices, setSavingBulkPrices] = useState(false);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [batchMode, setBatchMode] = useState<'percent' | 'flat'>('percent');
  const [batchValue, setBatchValue] = useState<string>('0');

  // Site default settings form state
  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);
  const [freeShipInput, setFreeShipInput] = useState('1999');
  const [standardShipInput, setStandardShipInput] = useState('150');
  const [codCapInput, setCodCapInput] = useState('50000');
  const [savingSettings, setSavingSettings] = useState(false);

  // Shopkeeper password rotation state
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status');
      const data = (await res.json()) as {
        setupRequired: boolean;
        envConfigured: boolean;
      };
      setAuthStatus({
        setupRequired: data.setupRequired,
        envConfigured: data.envConfigured,
        loading: false,
      });
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  const syncFormStateFromDashboard = useCallback((data: AdminDashboardData) => {
    setSettingsForm(data.siteSettings);
    setFreeShipInput(String(data.gateways.freeShippingThresholdInr));
    setStandardShipInput(String(data.gateways.standardShippingInr));
    setCodCapInput(String(data.gateways.codMaxOrderInr));
    const initialDrafts: Record<string, PriceDraft> = {};
    for (const s of data.sarees) {
      initialDrafts[s.id] = {
        priceInr: String(s.priceInr),
        compareAtInr: s.compareAtInr ? String(s.compareAtInr) : '',
        stock: String(s.stock),
      };
    }
    setPriceDrafts(initialDrafts);
  }, []);

  const fetchUsers = useCallback(async (authToken: string) => {
    setLoadingUsers(true);
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { users: ManagedUserSummary[] };
        setUsers(data.users);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const fetchDashboard = useCallback(
    async (authToken: string) => {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        setToken(null);
        setDashboard(null);
        setUsers([]);
        onSignOut?.();
        return;
      }
      const data = (await res.json()) as AdminDashboardData;
      setDashboard(data);
      syncFormStateFromDashboard(data);
    },
    [onSignOut, syncFormStateFromDashboard]
  );

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (initialToken) {
      setToken(initialToken);
    }
  }, [initialToken]);

  useEffect(() => {
    if (token) {
      void fetchDashboard(token);
      void fetchUsers(token);
    }
  }, [token, fetchDashboard, fetchUsers]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = authStatus.setupRequired
        ? '/api/admin/auth/bootstrap'
        : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      setToken(data.token);
      setPasscodeInput('');
      setAuthStatus((prev) => ({ ...prev, setupRequired: false }));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  function openOrderEditor(order: Order) {
    setEditingOrder(order);
    setOrderStage(order.fulfillmentStage);
    setOrderPaymentStatus(order.paymentStatus);
    setOrderCourier(order.courierName);
    setOrderTracking(order.trackingNumber);
    setOrderEta(order.estimatedDelivery);
    setOrderEventNote('');
    setOrderEventLocation(dashboard?.siteSettings.storeAddress || 'Subhash Bazaar, Tonk');
    setErrorNotice('');
  }

  async function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !editingOrder) return;
    setErrorNotice('');
    try {
      const res = await fetch(`/api/admin/orders/${editingOrder.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fulfillmentStage: orderStage,
          paymentStatus: orderPaymentStatus,
          courierName: orderCourier,
          trackingNumber: orderTracking,
          estimatedDelivery: orderEta,
          eventNote: orderEventNote,
          eventLocation: orderEventLocation,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to update order.');
      setEditingOrder(null);
      setStatusNotice(`Updated order ${editingOrder.id} tracking and fulfillment.`);
      await fetchDashboard(token);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Failed to save order.');
    }
  }

  function openCreateSaree() {
    setEditingSaree(null);
    setSareeName('');
    setSareeWeave('Banarasi');
    setSareeEra('1970s');
    setSareeOrigin('Varanasi, Uttar Pradesh');
    setSareeFabric('Pure Katan Silk & Tested Zari');
    setSareeCondition('Mint Archival');
    setSareeLength('5.5m Saree + 0.85m Unstitched Blouse');
    setSareePrice('2450');
    setSareeCompareAt('');
    setSareeStock('1');
    setSareeFeatured(true);
    setSareeImageUrl(IMAGE_PRESETS[0].url);
    setSareeProvenance('');
    setSareeCareNote('Dry clean only; store folded in unbleached cotton mulmul.');
    setUploadError('');
    setErrorNotice('');
    setShowSareeModal(true);
  }

  function openEditSaree(saree: SareeProduct) {
    setEditingSaree(saree);
    setSareeName(saree.name);
    setSareeWeave(saree.weave);
    setSareeEra(saree.era);
    setSareeOrigin(saree.origin);
    setSareeFabric(saree.fabric);
    setSareeCondition(saree.condition);
    setSareeLength(saree.lengthMeters);
    setSareePrice(String(saree.priceInr));
    setSareeCompareAt(saree.compareAtInr ? String(saree.compareAtInr) : '');
    setSareeStock(String(saree.stock));
    setSareeFeatured(saree.featured);
    setSareeImageUrl(saree.imageUrl);
    setSareeProvenance(saree.provenance);
    setSareeCareNote(saree.careNote);
    setUploadError('');
    setErrorNotice('');
    setShowSareeModal(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadError('');

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setUploadError('Please choose a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image must be smaller than 5 MB.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected photo.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mimeType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Could not upload saree photograph.');
      }
      setSareeImageUrl(data.imageUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleSaveSaree(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorNotice('');
    try {
      const parsedCompareAt = sareeCompareAt.trim() ? Number(sareeCompareAt) : null;
      const payload = {
        name: sareeName,
        weave: sareeWeave,
        era: sareeEra,
        origin: sareeOrigin,
        fabric: sareeFabric,
        condition: sareeCondition,
        lengthMeters: sareeLength,
        priceInr: Number(sareePrice),
        compareAtInr: parsedCompareAt,
        stock: Number(sareeStock),
        featured: sareeFeatured,
        imageUrl: sareeImageUrl,
        provenance: sareeProvenance,
        careNote: sareeCareNote,
      };
      const url = editingSaree
        ? `/api/admin/sarees/${editingSaree.id}`
        : '/api/admin/sarees';
      const res = await fetch(url, {
        method: editingSaree ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not save vintage saree.');
      setShowSareeModal(false);
      setStatusNotice(
        editingSaree ? `Updated "${sareeName}".` : `Uploaded "${sareeName}" to the vintage saree catalog.`
      );
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  async function handleDeleteSaree(saree: SareeProduct) {
    if (!token) return;
    setErrorNotice('');
    try {
      const res = await fetch(`/api/admin/sarees/${saree.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to remove saree.');
      setStatusNotice(`Removed "${saree.name}" from catalog.`);
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  const filteredSarees = useMemo(() => {
    if (!dashboard) return [];
    const q = inventoryQuery.trim().toLowerCase();
    return dashboard.sarees.filter((s) => {
      if (inventoryWeaveFilter !== 'All' && s.weave !== inventoryWeaveFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.sku.toLowerCase().includes(q) ||
        s.origin.toLowerCase().includes(q)
      );
    });
  }, [dashboard, inventoryWeaveFilter, inventoryQuery]);

  const dirtyRows = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.sarees.filter((s) => {
      const draft = priceDrafts[s.id];
      if (!draft) return false;
      const currentCmp = s.compareAtInr ? String(s.compareAtInr) : '';
      return (
        draft.priceInr !== String(s.priceInr) ||
        draft.compareAtInr !== currentCmp ||
        draft.stock !== String(s.stock)
      );
    });
  }, [dashboard, priceDrafts]);

  function updateDraftField(id: string, field: keyof PriceDraft, value: string) {
    setPriceDrafts((prev) => {
      const current = prev[id] ?? { priceInr: '0', compareAtInr: '', stock: '0' };
      return {
        ...prev,
        [id]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  function handleApplyBatchToFiltered() {
    const delta = Number(batchValue);
    if (!Number.isFinite(delta) || delta === 0 || filteredSarees.length === 0) return;

    setPriceDrafts((prev) => {
      const next = { ...prev };
      for (const s of filteredSarees) {
        const current = next[s.id] ?? {
          priceInr: String(s.priceInr),
          compareAtInr: s.compareAtInr ? String(s.compareAtInr) : '',
          stock: String(s.stock),
        };
        const basePrice = Number(current.priceInr) || s.priceInr;
        const computed =
          batchMode === 'percent'
            ? Math.round((basePrice * (1 + delta / 100)) / 10) * 10
            : Math.round(basePrice + delta);
        const clamped = Math.max(100, Math.min(2000000, computed));
        next[s.id] = {
          ...current,
          priceInr: String(clamped),
        };
      }
      return next;
    });
    setStatusNotice(
      `Previewed batch price update across ${filteredSarees.length} filtered sarees. Click "Save All Price Changes" to publish.`
    );
  }

  async function handleSaveSingleRowPrice(saree: SareeProduct) {
    if (!token) return;
    const draft = priceDrafts[saree.id];
    if (!draft) return;

    setSavingRowId(saree.id);
    setErrorNotice('');
    try {
      const res = await fetch('/api/admin/sarees/bulk-prices', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          updates: [
            {
              id: saree.id,
              priceInr: Number(draft.priceInr),
              compareAtInr: draft.compareAtInr.trim() ? Number(draft.compareAtInr) : null,
              stock: Number(draft.stock),
            },
          ],
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update saree price.');
      setStatusNotice(`Saved pricing for "${saree.name}".`);
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Price update failed.');
    } finally {
      setSavingRowId(null);
    }
  }

  async function handleSaveAllDirtyPrices() {
    if (!token || dirtyRows.length === 0) return;
    setSavingBulkPrices(true);
    setErrorNotice('');
    try {
      const updates = dirtyRows.map((s) => {
        const draft = priceDrafts[s.id];
        return {
          id: s.id,
          priceInr: Number(draft.priceInr),
          compareAtInr: draft.compareAtInr.trim() ? Number(draft.compareAtInr) : null,
          stock: Number(draft.stock),
        };
      });
      const res = await fetch('/api/admin/sarees/bulk-prices', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ updates }),
      });
      const data = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not save batch price changes.');
      setStatusNotice(`Updated pricing & stock for ${data.updatedCount ?? updates.length} vintage sarees.`);
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Bulk price update failed.');
    } finally {
      setSavingBulkPrices(false);
    }
  }

  async function handleSaveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !settingsForm) return;
    setSavingSettings(true);
    setErrorNotice('');
    try {
      const [settingsRes, gatewaysRes] = await Promise.all([
        fetch('/api/admin/settings', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(settingsForm),
        }),
        fetch('/api/admin/gateways', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            freeShippingThresholdInr: Number(freeShipInput),
            standardShippingInr: Number(standardShipInput),
            codMaxOrderInr: Number(codCapInput),
          }),
        }),
      ]);

      const settingsData = (await settingsRes.json()) as { error?: string };
      if (!settingsRes.ok) {
        throw new Error(settingsData.error || 'Failed to update site default settings.');
      }
      const gatewaysData = (await gatewaysRes.json()) as { error?: string };
      if (!gatewaysRes.ok) {
        throw new Error(gatewaysData.error || 'Failed to update shipping defaults.');
      }

      setStatusNotice('Saved site default settings and storefront preferences.');
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Could not save site settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleChangeShopkeeperPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setChangingPassword(true);
    setErrorNotice('');
    try {
      const res = await fetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: currentPasswordInput,
          newPassword: newPasswordInput,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update password.');
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setStatusNotice('Shopkeeper password updated successfully.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleUpdateGateways(patch: Record<string, unknown>) {
    if (!token) return;
    setErrorNotice('');
    try {
      const res = await fetch('/api/admin/gateways', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Gateway update failed.');
      setStatusNotice('Payment gateway configuration updated.');
      await fetchDashboard(token);
      onCatalogMutated();
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Gateway update failed.');
    }
  }

  function openEditUserModal(user: ManagedUserSummary) {
    setEditingUser(user);
    setEditUserName(user.fullName);
    setEditUserEmail(user.email);
    setEditUserPhone(user.phone);
    setEditUserStatus(user.status);
    setErrorNotice('');
  }

  async function handleSaveUserEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !editingUser) return;
    setSavingUserEdit(true);
    setErrorNotice('');
    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: editUserName,
          email: editUserEmail,
          phone: editUserPhone,
          status: editUserStatus,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update user profile.');
      setStatusNotice(`Updated user account for ${editUserName}.`);
      setEditingUser(null);
      await fetchUsers(token);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Failed to update user account.');
    } finally {
      setSavingUserEdit(false);
    }
  }

  async function handleToggleUserStatus(user: ManagedUserSummary) {
    if (!token) return;
    const nextStatus: AccountStatus = user.status === 'active' ? 'suspended' : 'active';
    setErrorNotice('');
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not change account status.');
      setStatusNotice(
        `${user.fullName}'s account is now ${nextStatus === 'active' ? 'active' : 'suspended'}.`
      );
      await fetchUsers(token);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Status update failed.');
    }
  }

  async function handleDeleteUser(user: ManagedUserSummary) {
    if (!token) return;
    setDeletingUserId(user.id);
    setErrorNotice('');
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not delete user account.');
      setConfirmDeleteUserId(null);
      setStatusNotice(`Deleted user account ${user.email}.`);
      await fetchUsers(token);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Delete user failed.');
    } finally {
      setDeletingUserId(null);
    }
  }

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
      );
    });
  }, [users, userQuery, userStatusFilter]);

  if (authStatus.loading) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-sm text-[#5C4D52]">Verifying shopkeeper portal status...</p>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-lg border border-[#1F171A]/15 bg-white p-7 shadow-xs">
          <div className="flex items-center gap-2 text-[#6E1428]">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              {authStatus.setupRequired
                ? 'First-Run Shopkeeper Setup'
                : 'Single Shopkeeper Access Only'}
            </span>
          </div>

          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1F171A]">
            {authStatus.setupRequired
              ? 'Claim Shopkeeper Portal'
              : 'Shopkeeper Vault Sign In'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C4D52]">
            {authStatus.setupRequired
              ? 'Set the private shopkeeper password once to upload sarees, manage pricing for every saree, and configure site default settings.'
              : 'Private portal reserved exclusively for the shopkeeper to upload vintage sarees, adjust saree prices, fulfill orders, and edit site defaults.'}
          </p>

          {authError ? (
            <div
              role="alert"
              className="mt-4 rounded border border-[#6E1428]/30 bg-[#6E1428]/5 px-3 py-2 text-xs text-[#6E1428]"
            >
              {authError}
            </div>
          ) : null}

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#5C4D52]">
                {authStatus.setupRequired
                  ? 'Create Shopkeeper Password (min 6 chars)'
                  : 'Shopkeeper Password'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={authStatus.setupRequired ? 6 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter shopkeeper password"
                className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 px-3.5 text-sm focus:border-[#6E1428] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="min-h-[44px] w-full rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
            >
              {authSubmitting
                ? 'Verifying...'
                : authStatus.setupRequired
                  ? 'Claim Shopkeeper Access'
                  : 'Enter Shopkeeper Portal'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1F171A]/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#9A7228]">
            Single-Owner Console · {dashboard?.siteSettings.shopkeeperName || 'Shopkeeper'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1F171A] sm:text-4xl">
            {dashboard?.siteSettings.storeName || 'Sawastik Saree'} Shopkeeper Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateSaree}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#6E1428] px-4 py-2 text-xs font-semibold text-white hover:bg-[#560E1E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload New Saree</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setToken(null);
              setDashboard(null);
              setUsers([]);
              onSignOut?.();
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#1F171A]/15 bg-white px-4 py-2 text-xs font-medium text-[#1F171A] hover:bg-[#F3ECE2]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {statusNotice ? (
        <div className="mt-5 flex items-center justify-between rounded-md border border-[#1F171A]/15 bg-white px-4 py-3 text-sm text-[#1F171A]">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            aria-label="Dismiss notice"
            className="text-[#5C4D52] hover:text-[#1F171A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {errorNotice ? (
        <div
          role="alert"
          className="mt-5 rounded-md border border-[#6E1428]/30 bg-[#6E1428]/5 px-4 py-3 text-sm text-[#6E1428]"
        >
          {errorNotice}
        </div>
      ) : null}

      {dashboard ? (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
              <p className="text-xs text-[#5C4D52]">Gross Order Volume</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
                {formatInr(dashboard.metrics.totalRevenueInr)}
              </p>
            </div>
            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
              <p className="text-xs text-[#5C4D52]">Catalog Sarees</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
                {dashboard.metrics.activeSareesCount}{' '}
                <span className="text-xs font-normal text-[#5C4D52]">
                  ({dashboard.metrics.totalUnitsInStock} pcs)
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
              <p className="text-xs text-[#5C4D52]">Open Fulfillments</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
                {dashboard.metrics.pendingFulfillmentCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
              <p className="text-xs text-[#5C4D52]">Settled Gateway Orders</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
                {dashboard.metrics.paidOrdersCount} / {dashboard.orders.length}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#1F171A]/10 pb-3">
            <div role="tablist" className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'inventory'}
                onClick={() => setActiveTab('inventory')}
                className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'inventory'
                    ? 'bg-[#6E1428] text-white'
                    : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
                }`}
              >
                Upload &amp; Price Sarees ({dashboard.sarees.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'users'}
                onClick={() => setActiveTab('users')}
                className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'users'
                    ? 'bg-[#6E1428] text-white'
                    : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
                }`}
              >
                Manage Users ({users.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'settings'}
                onClick={() => setActiveTab('settings')}
                className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-[#6E1428] text-white'
                    : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
                }`}
              >
                Site Default Settings
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                onClick={() => setActiveTab('orders')}
                className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'orders'
                    ? 'bg-[#6E1428] text-white'
                    : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
                }`}
              >
                Orders &amp; Tracking ({dashboard.orders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'gateways'}
                onClick={() => setActiveTab('gateways')}
                className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'gateways'
                    ? 'bg-[#6E1428] text-white'
                    : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
                }`}
              >
                Payment Gateways
              </button>
            </div>

            {activeTab === 'inventory' && dirtyRows.length > 0 && (
              <button
                type="button"
                disabled={savingBulkPrices}
                onClick={handleSaveAllDirtyPrices}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#6E1428] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {savingBulkPrices
                    ? 'Saving...'
                    : `Save All Price Changes (${dirtyRows.length})`}
                </span>
              </button>
            )}
          </div>

          {activeTab === 'inventory' && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={inventoryQuery}
                  onChange={(e) => setInventoryQuery(e.target.value)}
                  placeholder="Search saree by title, SKU, or origin..."
                  aria-label="Search saree inventory"
                  className="min-h-[38px] min-w-[220px] flex-1 rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs text-[#1F171A]"
                />
                <select
                  value={inventoryWeaveFilter}
                  onChange={(e) => setInventoryWeaveFilter(e.target.value)}
                  aria-label="Filter inventory by weave"
                  className="min-h-[38px] rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs text-[#1F171A]"
                >
                  <option value="All">All Weaves ({dashboard.sarees.length})</option>
                  {SAREE_WEAVES.map((w) => (
                    <option key={w} value={w}>
                      {w} ({dashboard.sarees.filter((s) => s.weave === w).length})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1F171A]/10 bg-white px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-[#5C4D52]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#9A7228]" aria-hidden="true" />
                  <span>
                    Quick price adjuster for{' '}
                    <strong className="font-semibold text-[#1F171A]">
                      {filteredSarees.length} shown sarees
                    </strong>
                    :
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={batchMode}
                    onChange={(e) => setBatchMode(e.target.value as 'percent' | 'flat')}
                    aria-label="Batch price adjustment mode"
                    className="min-h-[34px] rounded border border-[#1F171A]/15 bg-[#FAF6F0] px-2.5 text-xs text-[#1F171A]"
                  >
                    <option value="percent">% Adjustment</option>
                    <option value="flat">Flat ₹ Adjustment</option>
                  </select>
                  <input
                    type="number"
                    value={batchValue}
                    onChange={(e) => setBatchValue(e.target.value)}
                    placeholder={batchMode === 'percent' ? '+10 or -10' : '+250 or -200'}
                    aria-label="Batch adjustment amount"
                    className="min-h-[34px] w-28 rounded border border-[#1F171A]/15 bg-white px-2.5 font-mono text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleApplyBatchToFiltered}
                    className="min-h-[34px] rounded border border-[#1F171A]/20 bg-[#FAF6F0] px-3 text-xs font-medium text-[#1F171A] hover:border-[#6E1428]"
                  >
                    Preview on Rows
                  </button>
                  {dirtyRows.length > 0 && (
                    <button
                      type="button"
                      disabled={savingBulkPrices}
                      onClick={handleSaveAllDirtyPrices}
                      className="min-h-[34px] rounded bg-[#6E1428] px-3 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                    >
                      Publish ({dirtyRows.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#1F171A]/10 bg-white">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-[#1F171A]/10 bg-[#FAF6F0] text-xs font-medium text-[#5C4D52]">
                    <tr>
                      <th className="px-4 py-3">Vintage Saree</th>
                      <th className="px-4 py-3">Weave &amp; Era</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Selling Price (₹)</th>
                      <th className="px-4 py-3 text-right">Compare-At MRP (₹)</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F171A]/10">
                    {filteredSarees.map((saree) => {
                      const draft = priceDrafts[saree.id] ?? {
                        priceInr: String(saree.priceInr),
                        compareAtInr: saree.compareAtInr ? String(saree.compareAtInr) : '',
                        stock: String(saree.stock),
                      };
                      const currentCmp = saree.compareAtInr ? String(saree.compareAtInr) : '';
                      const isDirty =
                        draft.priceInr !== String(saree.priceInr) ||
                        draft.compareAtInr !== currentCmp ||
                        draft.stock !== String(saree.stock);

                      return (
                        <tr
                          key={saree.id}
                          className={isDirty ? 'bg-[#FAF6F0]/90' : 'hover:bg-[#FAF6F0]/60'}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-12 w-16 shrink-0 overflow-hidden rounded bg-[#F3ECE2]">
                                <ImageWithFallback
                                  src={saree.imageUrl}
                                  alt={saree.name}
                                  aspectClassName="h-full w-full"
                                />
                              </div>
                              <div>
                                <p className="font-serif text-base font-semibold text-[#1F171A]">
                                  {saree.name}
                                </p>
                                <p className="font-mono text-xs text-[#5C4D52]">
                                  {saree.sku} · {saree.condition}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5C4D52]">
                            <span className="font-medium text-[#1F171A]">{saree.weave}</span> ·{' '}
                            {saree.era}
                            <p className="mt-0.5">{saree.origin}</p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              aria-label={`Stock for ${saree.name}`}
                              value={draft.stock}
                              onChange={(e) =>
                                updateDraftField(saree.id, 'stock', e.target.value)
                              }
                              className="min-h-[34px] w-16 rounded border border-[#1F171A]/15 bg-white px-2 text-right font-mono text-xs tabular-nums focus:border-[#6E1428] focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              type="number"
                              min={100}
                              max={2000000}
                              aria-label={`Price in INR for ${saree.name}`}
                              value={draft.priceInr}
                              onChange={(e) =>
                                updateDraftField(saree.id, 'priceInr', e.target.value)
                              }
                              className="min-h-[34px] w-24 rounded border border-[#1F171A]/15 bg-white px-2 text-right font-mono text-xs font-medium tabular-nums focus:border-[#6E1428] focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              type="number"
                              min={0}
                              max={5000000}
                              placeholder="Optional"
                              aria-label={`Compare-at MRP for ${saree.name}`}
                              value={draft.compareAtInr}
                              onChange={(e) =>
                                updateDraftField(saree.id, 'compareAtInr', e.target.value)
                              }
                              className="min-h-[34px] w-24 rounded border border-[#1F171A]/15 bg-white px-2 text-right font-mono text-xs tabular-nums focus:border-[#6E1428] focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isDirty && (
                                <button
                                  type="button"
                                  disabled={savingRowId === saree.id}
                                  onClick={() => handleSaveSingleRowPrice(saree)}
                                  className="inline-flex h-8 items-center gap-1 rounded bg-[#6E1428] px-2.5 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Save</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditSaree(saree)}
                                aria-label={`Edit ${saree.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#1F171A]/15 text-[#1F171A] hover:border-[#6E1428]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSaree(saree)}
                                aria-label={`Delete ${saree.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#1F171A]/15 text-[#5C4D52] hover:border-[#6E1428] hover:text-[#6E1428]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search registered users by name, email, or phone..."
                    aria-label="Search registered users"
                    className="min-h-[38px] min-w-[240px] flex-1 rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs text-[#1F171A]"
                  />
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value as 'all' | AccountStatus)}
                    aria-label="Filter users by account status"
                    className="min-h-[38px] rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs text-[#1F171A]"
                  >
                    <option value="all">All Accounts ({users.length})</option>
                    <option value="active">
                      Active ({users.filter((u) => u.status === 'active').length})
                    </option>
                    <option value="suspended">
                      Suspended ({users.filter((u) => u.status === 'suspended').length})
                    </option>
                  </select>
                </div>
                <p className="text-xs text-[#5C4D52]">
                  {loadingUsers
                    ? 'Refreshing user directory...'
                    : `Showing ${filteredUsers.length} of ${users.length} member accounts`}
                </p>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#1F171A]/10 bg-white">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-[#1F171A]/10 bg-[#FAF6F0] text-xs font-medium text-[#5C4D52]">
                    <tr>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Email &amp; Phone</th>
                      <th className="px-4 py-3">Role &amp; Access</th>
                      <th className="px-4 py-3 text-right">Orders &amp; Spend</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F171A]/10">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#5C4D52]">
                          No registered user accounts match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => (
                        <tr key={user.id} className="hover:bg-[#FAF6F0]/60">
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-serif text-base font-semibold text-[#1F171A]">
                              {user.fullName}
                            </p>
                            <p className="mt-0.5 text-xs text-[#5C4D52]">
                              Joined {formatDateTime(user.createdAt)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="text-xs font-medium text-[#1F171A]">{user.email}</p>
                            <p className="mt-0.5 font-mono text-xs text-[#5C4D52]">{user.phone}</p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs">
                            <span className="inline-block rounded border border-[#1F171A]/15 bg-[#FAF6F0] px-2 py-0.5 font-medium text-[#1F171A]">
                              Normal User
                            </span>
                            <p className="mt-1 text-[11px] text-[#5C4D52]">
                              Limited · Own profile &amp; personal settings
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <p className="font-mono text-xs font-semibold text-[#1F171A] tabular-nums">
                              {user.ordersCount} {user.ordersCount === 1 ? 'order' : 'orders'}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-[#5C4D52] tabular-nums">
                              {formatInr(user.totalSpentInr)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                                user.status === 'active'
                                  ? 'border-[#1F171A]/15 bg-[#F3ECE2] text-[#1F171A]'
                                  : 'border-[#6E1428]/30 bg-[#6E1428]/10 text-[#6E1428]'
                              }`}
                            >
                              {user.status === 'active' ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditUserModal(user)}
                                className="inline-flex h-8 items-center gap-1 rounded border border-[#1F171A]/15 px-2.5 text-xs font-medium text-[#1F171A] hover:border-[#6E1428]"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(user)}
                                title={
                                  user.status === 'active'
                                    ? 'Suspend user login access'
                                    : 'Restore user login access'
                                }
                                className="inline-flex h-8 items-center gap-1 rounded border border-[#1F171A]/15 px-2.5 text-xs font-medium text-[#5C4D52] hover:border-[#6E1428] hover:text-[#6E1428]"
                              >
                                {user.status === 'active' ? (
                                  <>
                                    <UserX className="h-3 w-3" aria-hidden="true" />
                                    <span>Suspend</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>
                              {confirmDeleteUserId === user.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={deletingUserId === user.id}
                                    onClick={() => handleDeleteUser(user)}
                                    className="inline-flex h-8 items-center rounded bg-[#6E1428] px-2.5 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                                  >
                                    {deletingUserId === user.id ? 'Deleting...' : 'Confirm Delete'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="inline-flex h-8 items-center rounded border border-[#1F171A]/15 px-2 text-xs text-[#5C4D52] hover:text-[#1F171A]"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(user.id)}
                                  aria-label={`Delete ${user.fullName}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#1F171A]/15 text-[#5C4D52] hover:border-[#6E1428] hover:text-[#6E1428]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'settings' && settingsForm && (
            <div className="mt-6 space-y-8">
              <form
                onSubmit={handleSaveSiteSettings}
                className="rounded-lg border border-[#1F171A]/10 bg-white p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F171A]/10 pb-4">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                      Storefront &amp; Site Default Settings
                    </h2>
                    <p className="mt-1 text-xs text-[#5C4D52]">
                      Changes saved here update the live storefront header, hero, catalog defaults, shipping rules, and footer immediately.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6E1428] px-5 py-2 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{savingSettings ? 'Saving Defaults...' : 'Save Site Defaults'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">Store Name</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.storeName}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, storeName: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Shopkeeper / Proprietor Name
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.shopkeeperName}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, shopkeeperName: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Location Tagline
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.locationTagline}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, locationTagline: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Shop / Dispatch Address
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.storeAddress}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, storeAddress: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Homepage Hero Headline
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.heroHeadline}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroHeadline: e.target.value })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Homepage Hero Description
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={settingsForm.heroSubheading}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroSubheading: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 p-3 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Heritage Section Heading
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.heritageHeading}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, heritageHeading: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">Footer Note</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.footerNote}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, footerNote: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Support Email
                    </label>
                    <input
                      type="email"
                      required
                      value={settingsForm.supportEmail}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, supportEmail: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Support Phone
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.supportPhone}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, supportPhone: e.target.value })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C4D52]">
                      Default Dispatch ETA (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      required
                      value={settingsForm.defaultEstimatedDeliveryDays}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          defaultEstimatedDeliveryDays: Number(e.target.value) || 5,
                        })
                      }
                      className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="border-t border-[#1F171A]/10 pt-5">
                  <h3 className="font-serif text-lg font-semibold text-[#1F171A]">
                    Default Catalog &amp; Shipping Behavior
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Default Weave Tab
                      </label>
                      <select
                        value={settingsForm.defaultWeave}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            defaultWeave: e.target.value as DefaultWeaveFilter,
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                      >
                        <option value="All">All Saree Weaves</option>
                        {SAREE_WEAVES.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Default Sort Order
                      </label>
                      <select
                        value={settingsForm.defaultSort}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            defaultSort: e.target.value as DefaultSortOption,
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                      >
                        <option value="featured">Curated Order</option>
                        <option value="price-asc">Price: Low to High</option>
                        <option value="price-desc">Price: High to Low</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Sarees Per Page
                      </label>
                      <select
                        value={settingsForm.sareesPerPage}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            sareesPerPage: Number(e.target.value) as 6 | 9 | 12 | 18,
                          })
                        }
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                      >
                        <option value={6}>6</option>
                        <option value={9}>9</option>
                        <option value={12}>12</option>
                        <option value={18}>18</option>
                      </select>
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F171A]">
                        <input
                          type="checkbox"
                          checked={settingsForm.showCompareAtPrice}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              showCompareAtPrice: e.target.checked,
                            })
                          }
                          className="accent-[#6E1428]"
                        />
                        Show Compare-At MRP Prices
                      </label>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Free Shipping Above (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={freeShipInput}
                        onChange={(e) => setFreeShipInput(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Standard Shipping Fee (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={standardShipInput}
                        onChange={(e) => setStandardShipInput(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        COD Maximum Order Cap (₹)
                      </label>
                      <input
                        type="number"
                        min={5000}
                        max={200000}
                        value={codCapInput}
                        onChange={(e) => setCodCapInput(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-[#FAF6F0]/40 px-3 font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>
              </form>

              {!authStatus.envConfigured && (
                <form
                  onSubmit={handleChangeShopkeeperPassword}
                  className="rounded-lg border border-[#1F171A]/10 bg-white p-6"
                >
                  <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                    Shopkeeper Password Security
                  </h3>
                  <p className="mt-1 text-xs text-[#5C4D52]">
                    Update the private password used by the shopkeeper to sign into this console.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        Current Password
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPasswordInput}
                        onChange={(e) => setCurrentPasswordInput(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C4D52]">
                        New Password (min 6 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 text-sm"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={changingPassword}
                        className="min-h-[40px] w-full rounded-md border border-[#1F171A]/20 bg-[#FAF6F0] px-4 text-xs font-semibold text-[#1F171A] hover:border-[#6E1428] disabled:opacity-60"
                      >
                        {changingPassword ? 'Updating...' : 'Update Shopkeeper Password'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="mt-6 overflow-x-auto rounded-lg border border-[#1F171A]/10 bg-white">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-[#1F171A]/10 bg-[#FAF6F0] text-xs font-medium text-[#5C4D52]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Sarees</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Fulfillment &amp; AWB</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F171A]/10">
                  {dashboard.orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAF6F0]/60">
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-mono text-xs font-semibold text-[#1F171A]">{order.id}</p>
                        <p className="mt-0.5 text-xs text-[#5C4D52]">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-[#1F171A]">{order.customerName}</p>
                        <p className="text-xs text-[#5C4D52]">{order.customerEmail}</p>
                        <p className="text-xs text-[#5C4D52]">
                          {order.shippingAddress.city}, {order.shippingAddress.state}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {order.items.map((item) => (
                          <p key={item.sku} className="text-xs text-[#1F171A]">
                            {item.quantity}x {item.name}
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-[#1F171A]">
                          {getGatewayLabel(order.paymentGateway)}
                        </p>
                        <p className="text-xs text-[#5C4D52]">
                          {getPaymentStatusLabel(order.paymentStatus)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-semibold text-[#6E1428]">
                          {getStageLabel(order.fulfillmentStage)}
                        </p>
                        <p className="font-mono text-xs text-[#5C4D52]">
                          {order.courierName} · {order.trackingNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right align-top font-mono font-medium text-[#1F171A] tabular-nums">
                        {formatInr(order.totalInr)}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <button
                          type="button"
                          onClick={() => openOrderEditor(order)}
                          className="min-h-[34px] rounded border border-[#1F171A]/15 px-3 py-1 text-xs font-medium text-[#1F171A] hover:border-[#6E1428] hover:text-[#6E1428]"
                        >
                          Update Tracking
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'gateways' && (
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                      Razorpay (UPI &amp; Domestic)
                    </h3>
                    <p className="mt-1 text-xs text-[#5C4D52]">
                      {dashboard.gateways.razorpayLiveConfigured
                        ? 'Live API Keys Detected'
                        : 'Sandbox Mode (Set RAZORPAY_KEY_ID & SECRET in Secrets for live)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateGateways({
                        razorpayEnabled: !dashboard.gateways.razorpayEnabled,
                      })
                    }
                    className={`min-h-[34px] rounded px-3 py-1 text-xs font-semibold ${
                      dashboard.gateways.razorpayEnabled
                        ? 'bg-[#6E1428] text-white'
                        : 'bg-[#F3ECE2] text-[#5C4D52]'
                    }`}
                  >
                    {dashboard.gateways.razorpayEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                      Stripe (Global Cards)
                    </h3>
                    <p className="mt-1 text-xs text-[#5C4D52]">
                      {dashboard.gateways.stripeLiveConfigured
                        ? 'Live Stripe Secret Detected'
                        : 'Sandbox Mode (Set STRIPE_SECRET_KEY in Secrets for live)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateGateways({
                        stripeEnabled: !dashboard.gateways.stripeEnabled,
                      })
                    }
                    className={`min-h-[34px] rounded px-3 py-1 text-xs font-semibold ${
                      dashboard.gateways.stripeEnabled
                        ? 'bg-[#6E1428] text-white'
                        : 'bg-[#F3ECE2] text-[#5C4D52]'
                    }`}
                  >
                    {dashboard.gateways.stripeEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#1F171A]/10 bg-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                      Cash on Delivery (COD)
                    </h3>
                    <p className="mt-1 text-xs text-[#5C4D52]">
                      Cap: {formatInr(dashboard.gateways.codMaxOrderInr)} · Free ship above{' '}
                      {formatInr(dashboard.gateways.freeShippingThresholdInr)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateGateways({
                        codEnabled: !dashboard.gateways.codEnabled,
                      })
                    }
                    className={`min-h-[34px] rounded px-3 py-1 text-xs font-semibold ${
                      dashboard.gateways.codEnabled
                        ? 'bg-[#6E1428] text-white'
                        : 'bg-[#F3ECE2] text-[#5C4D52]'
                    }`}
                  >
                    {dashboard.gateways.codEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}

      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Update Order Tracking"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#1F171A]/15 bg-[#FAF6F0] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#1F171A]/10 pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                Update {editingOrder.id}
              </h2>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Close order modal"
                className="p-1.5 text-[#5C4D52] hover:text-[#1F171A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Fulfillment Stage
                  </label>
                  <select
                    value={orderStage}
                    onChange={(e) => setOrderStage(e.target.value as FulfillmentStage)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  >
                    <option value="confirmed">Order Confirmed</option>
                    <option value="inspection">Zari &amp; Weave Inspection</option>
                    <option value="packaging">Archival Packaging</option>
                    <option value="shipped">In Transit / Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Payment Status
                  </label>
                  <select
                    value={orderPaymentStatus}
                    onChange={(e) => setOrderPaymentStatus(e.target.value as PaymentStatus)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  >
                    <option value="paid">Paid &amp; Settled</option>
                    <option value="pending_cod">Pending COD</option>
                    <option value="failed">Failed</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Courier Partner</label>
                  <input
                    type="text"
                    value={orderCourier}
                    onChange={(e) => setOrderCourier(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">AWB Tracking ID</label>
                  <input
                    type="text"
                    value={orderTracking}
                    onChange={(e) => setOrderTracking(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Estimated Delivery
                  </label>
                  <input
                    type="text"
                    value={orderEta}
                    onChange={(e) => setOrderEta(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Scan Location
                  </label>
                  <input
                    type="text"
                    value={orderEventLocation}
                    onChange={(e) => setOrderEventLocation(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">
                  Timeline Note (visible to customer)
                </label>
                <input
                  type="text"
                  value={orderEventNote}
                  onChange={(e) => setOrderEventNote(e.target.value)}
                  placeholder="e.g., Dispatched via BlueDart Insured Air"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="min-h-[40px] rounded-md border border-[#1F171A]/15 bg-white px-4 text-xs font-medium text-[#1F171A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-md bg-[#6E1428] px-5 text-xs font-semibold text-white hover:bg-[#560E1E]"
                >
                  Save Fulfillment Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSareeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingSaree ? 'Edit Vintage Saree' : 'Upload Vintage Saree'}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#1F171A]/15 bg-[#FAF6F0] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#1F171A]/10 pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                  {editingSaree ? 'Edit Vintage Saree' : 'Upload Vintage Saree'}
                </h2>
                <p className="text-xs text-[#5C4D52]">
                  Catalog policy: vintage sarees only. Upload a photo from your device or choose a studio shot.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSareeModal(false)}
                aria-label="Close saree modal"
                className="p-1.5 text-[#5C4D52] hover:text-[#1F171A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSaree} className="mt-4 space-y-4">
              <div className="rounded-lg border border-[#1F171A]/15 bg-white p-4">
                <p className="text-xs font-medium text-[#5C4D52]">Saree Photograph</p>
                <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="h-28 w-36 shrink-0 overflow-hidden rounded border border-[#1F171A]/10 bg-[#F3ECE2]">
                    <ImageWithFallback
                      src={sareeImageUrl}
                      alt="Selected saree preview"
                      aspectClassName="h-full w-full"
                    />
                  </div>

                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-md bg-[#6E1428] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#560E1E]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{uploadingPhoto ? 'Uploading Photo...' : 'Upload Photo from Device'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingPhoto}
                          onChange={handlePhotoUpload}
                          className="sr-only"
                        />
                      </label>
                      <span className="text-xs text-[#5C4D52]">JPEG, PNG, or WebP up to 5 MB</span>
                    </div>

                    {uploadError ? (
                      <p role="alert" className="text-xs text-[#6E1428]">
                        {uploadError}
                      </p>
                    ) : null}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[#5C4D52]">
                          Or Pick Studio Preset
                        </label>
                        <select
                          value={
                            IMAGE_PRESETS.some((p) => p.url === sareeImageUrl)
                              ? sareeImageUrl
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) setSareeImageUrl(e.target.value);
                          }}
                          className="mt-1 min-h-[36px] w-full rounded border border-[#1F171A]/15 bg-[#FAF6F0]/50 px-2.5 text-xs"
                        >
                          <option value="">Custom Uploaded / URL</option>
                          {IMAGE_PRESETS.map((preset) => (
                            <option key={preset.url} value={preset.url}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#5C4D52]">
                          Image Path or HTTPS URL
                        </label>
                        <input
                          type="text"
                          required
                          value={sareeImageUrl}
                          onChange={(e) => setSareeImageUrl(e.target.value)}
                          className="mt-1 min-h-[36px] w-full rounded border border-[#1F171A]/15 bg-white px-2.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">Saree Title</label>
                <input
                  type="text"
                  required
                  value={sareeName}
                  onChange={(e) => setSareeName(e.target.value)}
                  placeholder="e.g., 1976 Zari Korvai Kanjeevaram Saree"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Saree Weave</label>
                  <select
                    value={sareeWeave}
                    onChange={(e) => setSareeWeave(e.target.value as SareeWeave)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  >
                    {SAREE_WEAVES.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Era</label>
                  <input
                    type="text"
                    required
                    value={sareeEra}
                    onChange={(e) => setSareeEra(e.target.value)}
                    placeholder="1970s"
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Condition</label>
                  <select
                    value={sareeCondition}
                    onChange={(e) => setSareeCondition(e.target.value as SareeCondition)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  >
                    {SAREE_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Origin</label>
                  <input
                    type="text"
                    required
                    value={sareeOrigin}
                    onChange={(e) => setSareeOrigin(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Fabric &amp; Zari</label>
                  <input
                    type="text"
                    required
                    value={sareeFabric}
                    onChange={(e) => setSareeFabric(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    max={2000000}
                    value={sareePrice}
                    onChange={(e) => setSareePrice(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">
                    Compare-At MRP (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000000}
                    placeholder="Optional"
                    value={sareeCompareAt}
                    onChange={(e) => setSareeCompareAt(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Stock Pieces</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={sareeStock}
                    onChange={(e) => setSareeStock(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F171A]">
                    <input
                      type="checkbox"
                      checked={sareeFeatured}
                      onChange={(e) => setSareeFeatured(e.target.checked)}
                      className="accent-[#6E1428]"
                    />
                    Featured Saree
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Drape Length</label>
                  <input
                    type="text"
                    value={sareeLength}
                    onChange={(e) => setSareeLength(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Archival Care</label>
                  <input
                    type="text"
                    value={sareeCareNote}
                    onChange={(e) => setSareeCareNote(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">
                  Provenance &amp; Weave Notes
                </label>
                <textarea
                  rows={3}
                  value={sareeProvenance}
                  onChange={(e) => setSareeProvenance(e.target.value)}
                  placeholder="Describe loom technique, zari purity, and estate provenance..."
                  className="mt-1 w-full rounded-md border border-[#1F171A]/15 bg-white p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSareeModal(false)}
                  className="min-h-[40px] rounded-md border border-[#1F171A]/15 bg-white px-4 text-xs font-medium text-[#1F171A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingPhoto}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#6E1428] px-5 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{editingSaree ? 'Save Changes' : 'Publish Vintage Saree'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit User Profile"
        >
          <div className="w-full max-w-md rounded-lg border border-[#1F171A]/15 bg-[#FAF6F0] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#1F171A]/10 pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                  Edit User Profile
                </h2>
                <p className="text-xs text-[#5C4D52]">
                  Admin privilege: update account details or suspension state.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close user modal"
                className="p-1.5 text-[#5C4D52] hover:text-[#1F171A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">Email Address</label>
                <input
                  type="email"
                  required
                  value={editUserEmail}
                  onChange={(e) => setEditUserEmail(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={editUserPhone}
                    onChange={(e) => setEditUserPhone(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C4D52]">Account Status</label>
                  <select
                    value={editUserStatus}
                    onChange={(e) => setEditUserStatus(e.target.value as AccountStatus)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="min-h-[40px] rounded-md border border-[#1F171A]/15 bg-white px-4 text-xs font-medium text-[#1F171A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUserEdit}
                  className="min-h-[40px] rounded-md bg-[#6E1428] px-5 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
                >
                  {savingUserEdit ? 'Saving...' : 'Save User Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

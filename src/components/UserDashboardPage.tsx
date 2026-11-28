import { useEffect, useMemo, useState } from 'react';
import { Lock, Package, Save, Settings, Shield, User } from 'lucide-react';
import type {
  DefaultSortOption,
  DefaultWeaveFilter,
  Order,
  SiteSettings,
  UserProfile,
} from '../types.ts';
import { SAREE_WEAVES } from '../types.ts';
import { formatDateTime, formatInr, getStageLabel } from '../utils/format.ts';

interface UserDashboardPageProps {
  user: UserProfile;
  authToken: string;
  orders: Order[];
  siteSettings: SiteSettings;
  onUserUpdated: (user: UserProfile) => void;
  onTrackOrder: (order: Order) => void;
}

type UserTab = 'orders' | 'profile' | 'settings';

export function UserDashboardPage({
  user,
  authToken,
  orders,
  siteSettings,
  onUserUpdated,
  onTrackOrder,
}: UserDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<UserTab>('orders');
  const [statusNotice, setStatusNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Own profile edit state
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [savingProfile, setSavingProfile] = useState(false);

  // Personal settings edit state
  const [preferredWeave, setPreferredWeave] = useState<DefaultWeaveFilter>(
    user.personalSettings.preferredWeave
  );
  const [preferredSort, setPreferredSort] = useState<DefaultSortOption>(
    user.personalSettings.preferredSort
  );
  const [orderAlertsEnabled, setOrderAlertsEnabled] = useState(
    user.personalSettings.orderAlertsEnabled
  );
  const [line1, setLine1] = useState(user.personalSettings.defaultShippingAddress.line1);
  const [city, setCity] = useState(user.personalSettings.defaultShippingAddress.city);
  const [stateName, setStateName] = useState(user.personalSettings.defaultShippingAddress.state);
  const [postalCode, setPostalCode] = useState(
    user.personalSettings.defaultShippingAddress.postalCode
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Own password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setFullName(user.fullName);
    setPhone(user.phone);
    setPreferredWeave(user.personalSettings.preferredWeave);
    setPreferredSort(user.personalSettings.preferredSort);
    setOrderAlertsEnabled(user.personalSettings.orderAlertsEnabled);
    setLine1(user.personalSettings.defaultShippingAddress.line1);
    setCity(user.personalSettings.defaultShippingAddress.city);
    setStateName(user.personalSettings.defaultShippingAddress.state);
    setPostalCode(user.personalSettings.defaultShippingAddress.postalCode);
  }, [user]);

  const stats = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.fulfillmentStage !== 'delivered' && o.fulfillmentStage !== 'cancelled'
    ).length;
    const totalSpent = orders
      .filter((o) => o.fulfillmentStage !== 'cancelled' && o.paymentStatus !== 'refunded')
      .reduce((sum, o) => sum + o.totalInr, 0);
    return { activeOrders, totalSpent };
  }, [orders]);

  async function handleSaveOwnProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusNotice('');
    setErrorNotice('');
    setSavingProfile(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ fullName, phone }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not update your profile.');
      }
      onUserUpdated(data.user);
      setStatusNotice('Your profile details have been updated.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePersonalSettings(e: React.FormEvent) {
    e.preventDefault();
    setStatusNotice('');
    setErrorNotice('');
    setSavingSettings(true);
    try {
      const res = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          preferredWeave,
          preferredSort,
          orderAlertsEnabled,
          defaultShippingAddress: {
            line1,
            city,
            state: stateName,
            postalCode,
            country: 'India',
          },
        }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not save personal settings.');
      }
      onUserUpdated(data.user);
      setStatusNotice('Saved your personal catalog preferences and default shipping address.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Settings update failed.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleChangeOwnPassword(e: React.FormEvent) {
    e.preventDefault();
    setStatusNotice('');
    setErrorNotice('');
    setChangingPassword(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not change password.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setStatusNotice('Your account password has been updated.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Password change failed.');
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1F171A]/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#9A7228]">
            User Dashboard · Standard Member Account
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1F171A] sm:text-4xl">
            Welcome, {user.fullName}
          </h1>
          <p className="mt-1 text-xs text-[#5C4D52]">
            {user.email} · {user.phone}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#5C4D52]">
          <Shield className="h-3.5 w-3.5 text-[#9A7228]" aria-hidden="true" />
          <span>Role: Normal User (Own Profile &amp; Personal Settings)</span>
        </div>
      </div>

      {statusNotice ? (
        <div className="mt-5 rounded-md border border-[#1F171A]/15 bg-white px-4 py-3 text-sm text-[#1F171A]">
          {statusNotice}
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

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
          <p className="text-xs text-[#5C4D52]">My Orders</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
          <p className="text-xs text-[#5C4D52]">Active Shipments</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
            {stats.activeOrders}
          </p>
        </div>
        <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
          <p className="text-xs text-[#5C4D52]">Total Spent</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1F171A] tabular-nums">
            {formatInr(stats.totalSpent)}
          </p>
        </div>
        <div className="rounded-lg border border-[#1F171A]/10 bg-white p-5">
          <p className="text-xs text-[#5C4D52]">Preferred Weave</p>
          <p className="mt-2 font-serif text-xl font-semibold text-[#1F171A]">
            {user.personalSettings.preferredWeave}
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-1.5 border-b border-[#1F171A]/10 pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('orders');
            setStatusNotice('');
            setErrorNotice('');
          }}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'orders'
              ? 'bg-[#6E1428] text-white'
              : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
          }`}
        >
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          <span>My Orders ({orders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setStatusNotice('');
            setErrorNotice('');
          }}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'profile'
              ? 'bg-[#6E1428] text-white'
              : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
          }`}
        >
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          <span>My Profile</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('settings');
            setStatusNotice('');
            setErrorNotice('');
          }}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'settings'
              ? 'bg-[#6E1428] text-white'
              : 'bg-[#F3ECE2] text-[#5C4D52] hover:text-[#1F171A]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Personal Settings</span>
        </button>
      </div>

      {activeTab === 'orders' && (
        <div className="mt-6">
          {orders.length === 0 ? (
            <div className="rounded-lg border border-[#1F171A]/10 bg-white px-6 py-12 text-center">
              <p className="font-serif text-2xl font-semibold text-[#1F171A]">
                No vintage saree orders placed yet
              </p>
              <p className="mt-2 text-sm text-[#5C4D52]">
                Explore the {siteSettings.storeName} collection to reserve your first handloom drape.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-4 rounded-lg border border-[#1F171A]/10 bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#1F171A]">
                      {order.id} · {formatDateTime(order.createdAt)}
                    </p>
                    <p className="mt-1 font-serif text-lg font-semibold text-[#1F171A]">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-[#5C4D52]">
                      Stage:{' '}
                      <span className="font-semibold text-[#6E1428]">
                        {getStageLabel(order.fulfillmentStage)}
                      </span>{' '}
                      · Est. Delivery: {order.estimatedDelivery}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-base font-semibold text-[#1F171A] tabular-nums">
                      {formatInr(order.totalInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order)}
                      className="min-h-[38px] rounded-md bg-[#6E1428] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#560E1E]"
                    >
                      Track Live
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveOwnProfile}
          className="mt-6 rounded-lg border border-[#1F171A]/10 bg-white p-6 space-y-5"
        >
          <div className="border-b border-[#1F171A]/10 pb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
              Own Account Profile
            </h2>
            <p className="mt-1 text-xs text-[#5C4D52]">
              You can view and edit your own profile details. Other accounts and store content are managed exclusively by the Administrator.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#5C4D52]">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C4D52]">Mobile Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#5C4D52]">
                Registered Email (Read-only)
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/10 bg-[#FAF6F0] px-3 text-sm text-[#5C4D52]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C4D52]">
                Account Role &amp; Status
              </label>
              <input
                type="text"
                disabled
                value={`Normal User · ${user.status === 'active' ? 'Active' : 'Suspended'}`}
                className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/10 bg-[#FAF6F0] px-3 text-sm text-[#5C4D52]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6E1428] px-5 py-2 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{savingProfile ? 'Saving...' : 'Save My Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {activeTab === 'settings' && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleSavePersonalSettings}
            className="rounded-lg border border-[#1F171A]/10 bg-white p-6 space-y-5"
          >
            <div className="border-b border-[#1F171A]/10 pb-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                Personal Browsing &amp; Checkout Settings
              </h2>
              <p className="mt-1 text-xs text-[#5C4D52]">
                Customize your personal default saree filter, sort order, and saved delivery address.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">
                  My Preferred Saree Weave
                </label>
                <select
                  value={preferredWeave}
                  onChange={(e) => setPreferredWeave(e.target.value as DefaultWeaveFilter)}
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
                  My Preferred Sort Order
                </label>
                <select
                  value={preferredSort}
                  onChange={(e) => setPreferredSort(e.target.value as DefaultSortOption)}
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                >
                  <option value="featured">Curated Order</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F171A]">
                  <input
                    type="checkbox"
                    checked={orderAlertsEnabled}
                    onChange={(e) => setOrderAlertsEnabled(e.target.checked)}
                    className="accent-[#6E1428]"
                  />
                  Receive Dispatch Tracking Alerts
                </label>
              </div>
            </div>

            <div className="border-t border-[#1F171A]/10 pt-4">
              <p className="text-xs font-medium text-[#5C4D52]">
                Saved Default Delivery Address (prefills checkout)
              </p>
              <div className="mt-3 space-y-3">
                <input
                  type="text"
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat, Street, Landmark"
                  className="min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State"
                    className="min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="PIN / Postal Code"
                    className="min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3 font-mono text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6E1428] px-5 py-2 text-xs font-semibold text-white hover:bg-[#560E1E] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingSettings ? 'Saving...' : 'Save Personal Settings'}</span>
              </button>
            </div>
          </form>

          <form
            onSubmit={handleChangeOwnPassword}
            className="rounded-lg border border-[#1F171A]/10 bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#6E1428]" aria-hidden="true" />
              <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                Change Own Password
              </h3>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52]">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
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
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-md border border-[#1F171A]/15 px-3 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="min-h-[40px] w-full rounded-md border border-[#1F171A]/20 bg-[#FAF6F0] px-4 text-xs font-semibold text-[#1F171A] hover:border-[#6E1428] disabled:opacity-60"
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

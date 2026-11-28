import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Shield,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { SiteSettings, UserProfile } from '../types.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

export type AuthenticatedSession =
  | { role: 'admin'; token: string }
  | { role: 'user'; token: string; user: UserProfile };

interface UserAuthPageProps {
  siteSettings: SiteSettings;
  defaultMode?: AuthMode;
  onAuthenticated: (session: AuthenticatedSession) => void;
}

export type AuthMode = 'login' | 'register' | 'admin';

export function UserAuthPage({
  siteSettings,
  defaultMode = 'login',
  onAuthenticated,
}: UserAuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data: { setupRequired?: boolean }) => {
        if (active && typeof data.setupRequired === 'boolean') {
          setAdminSetupRequired(data.setupRequired);
        }
      })
      .catch(() => {
        // ignore status check error
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'admin') {
        const endpoint = adminSetupRequired
          ? '/api/admin/auth/bootstrap'
          : '/api/admin/auth/login';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: adminPasscode }),
        });
        const data = (await res.json()) as {
          token?: string;
          role?: string;
          error?: string;
        };
        if (!res.ok || !data.token) {
          throw new Error(data.error || 'Admin authentication failed.');
        }
        onAuthenticated({ role: 'admin', token: data.token });
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { fullName, email, phone, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        throw new Error(
          data.error ||
            (mode === 'login'
              ? 'Unable to sign in. Please check your credentials.'
              : 'Unable to create your account.')
        );
      }

      onAuthenticated({ role: 'user', token: data.token, user: data.user });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1F171A] flex flex-col">
      <header className="border-b border-[#1F171A]/10 bg-[#FAF6F0]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <span className="font-serif text-2xl font-semibold tracking-tight text-[#1F171A]">
            {siteSettings.storeName}
          </span>
          <span className="text-xs font-medium text-[#9A7228]">
            Role-Verified Vintage Saree Store
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-lg border border-[#1F171A]/12 bg-white shadow-sm lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-[#F3ECE2]/65 p-7 sm:p-10 lg:col-span-6 border-b lg:border-b-0 lg:border-r border-[#1F171A]/10">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#9A7228]">
                {siteSettings.locationTagline}
              </p>
              <h1
                className="mt-3 font-serif text-3xl font-semibold leading-tight text-[#1F171A] sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                {siteSettings.heroHeadline}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#5C4D52]">
                Normal users register and sign in to access the vintage saree collection, User
                Dashboard, and personal settings. The Administrator signs in with admin credentials
                to open the Admin Dashboard and manage users and site content.
              </p>
            </div>

            <div className="mt-6 overflow-hidden rounded-md border border-[#1F171A]/10 bg-[#F3ECE2]">
              <ImageWithFallback
                src="/src/assets/images/hero_vintage_saree_1795775964127.jpg"
                alt="Curated vintage Banarasi and Kanjeevaram silk sarees in the Sawastik Saree vault"
                aspectClassName="aspect-[16/10]"
              />
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#1F171A]/10 pt-5 text-xs">
              <div>
                <p className="text-[#5C4D52]">Inventory</p>
                <p className="mt-0.5 font-serif text-sm font-semibold text-[#1F171A]">
                  Vintage Sarees Only
                </p>
              </div>
              <div>
                <p className="text-[#5C4D52]">Access Control</p>
                <p className="mt-0.5 font-serif text-sm font-semibold text-[#1F171A]">
                  Role-Checked Vault
                </p>
              </div>
              <div>
                <p className="text-[#5C4D52]">Origin</p>
                <p className="mt-0.5 font-serif text-sm font-semibold text-[#1F171A]">
                  {siteSettings.storeAddress}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-6">
            <div>
              <div
                role="tablist"
                aria-label="Account sign in mode"
                className="grid grid-cols-3 gap-1.5 rounded-md bg-[#F3ECE2] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#1F171A] shadow-xs'
                      : 'text-[#5C4D52] hover:text-[#1F171A]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>User Sign In</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#1F171A] shadow-xs'
                      : 'text-[#5C4D52] hover:text-[#1F171A]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Register</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'admin'}
                  onClick={() => {
                    setMode('admin');
                    setErrorMsg('');
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors ${
                    mode === 'admin'
                      ? 'bg-white text-[#6E1428] shadow-xs'
                      : 'text-[#5C4D52] hover:text-[#1F171A]'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Sign In</span>
                </button>
              </div>

              <div className="mt-6">
                <h2 className="font-serif text-2xl font-semibold text-[#1F171A]">
                  {mode === 'login'
                    ? 'User Sign In'
                    : mode === 'register'
                      ? 'Register Normal User Account'
                      : adminSetupRequired
                        ? 'Claim Administrator Password'
                        : 'Administrator Sign In'}
                </h2>
                <p className="mt-1 text-xs text-[#5C4D52]">
                  {mode === 'login'
                    ? 'Sign in with your registered email and password to access the saree storefront and User Dashboard.'
                    : mode === 'register'
                      ? 'Create a standard user account with limited permissions to shop sarees, edit your own profile, and configure personal settings.'
                      : adminSetupRequired
                        ? 'First-run setup: create the private administrator password to unlock the Admin Dashboard.'
                        : 'Sign in with administrator credentials to access the Admin Dashboard, manage users, edit site content, and configure admin settings.'}
                </p>
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="mt-4 rounded-md border border-[#6E1428]/30 bg-[#6E1428]/5 px-3.5 py-2.5 text-xs text-[#6E1428]"
                >
                  {errorMsg}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === 'admin' ? (
                  <div>
                    <label
                      htmlFor="auth-admin-passcode"
                      className="block text-xs font-medium text-[#5C4D52]"
                    >
                      {adminSetupRequired
                        ? 'Create Admin Password (min 6 chars)'
                        : 'Administrator Passcode'}
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="auth-admin-passcode"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={adminSetupRequired ? 6 : 1}
                        value={adminPasscode}
                        onChange={(e) => setAdminPasscode(e.target.value)}
                        placeholder="Enter administrator credentials"
                        className="min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white pl-3.5 pr-10 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C4D52] hover:text-[#1F171A]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {mode === 'register' && (
                      <>
                        <div>
                          <label
                            htmlFor="auth-fullname"
                            className="block text-xs font-medium text-[#5C4D52]"
                          >
                            Full Name
                          </label>
                          <input
                            id="auth-fullname"
                            type="text"
                            required
                            minLength={2}
                            maxLength={80}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="e.g., Kavita Sharma"
                            className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3.5 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="auth-phone"
                            className="block text-xs font-medium text-[#5C4D52]"
                          >
                            Mobile Number
                          </label>
                          <input
                            id="auth-phone"
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98290 12345"
                            className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3.5 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-medium text-[#5C4D52]">
                        Email Address
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1 min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white px-3.5 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#5C4D52]"
                      >
                        {mode === 'register' ? 'Create Password (min 6 characters)' : 'Password'}
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={mode === 'register' ? 6 : 1}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="min-h-[42px] w-full rounded-md border border-[#1F171A]/15 bg-white pl-3.5 pr-10 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C4D52] hover:text-[#1F171A]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#560E1E] disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Verifying Role...'
                      : mode === 'admin'
                        ? adminSetupRequired
                          ? 'Claim Admin & Open Dashboard'
                          : 'Sign In to Admin Dashboard'
                        : mode === 'login'
                          ? 'Sign In & Open Store'
                          : 'Create User Account'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#1F171A]/10 pt-5 text-xs text-[#5C4D52]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#9A7228]" aria-hidden="true" />
                Server-verified account role &amp; encrypted session
              </span>
              <span>
                {mode === 'admin' ? 'Role: Admin User' : 'Role: Normal User'}
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#1F171A]/10 bg-[#FAF6F0]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#5C4D52] sm:px-6">
          <span>
            {siteSettings.storeName} · {siteSettings.storeAddress}
          </span>
          <span>
            {siteSettings.supportEmail} · {siteSettings.supportPhone}
          </span>
        </div>
      </footer>
    </div>
  );
}

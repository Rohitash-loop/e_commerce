import type { AccountRole, SiteSettings } from '../types.ts';
import type { AppView } from './TopBar.tsx';

interface FooterProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
  siteSettings: SiteSettings;
  userRole: AccountRole;
}

export function Footer({ onNavigate, siteSettings, userRole }: FooterProps) {
  return (
    <footer className="border-t border-[#1F171A]/10 bg-[#FAF6F0]">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-10 text-sm text-[#5C4D52] sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-serif text-xl font-semibold text-[#1F171A]">
            {siteSettings.storeName}
          </p>
          <p className="mt-1 text-xs">
            {siteSettings.storeAddress} · {siteSettings.footerNote}
          </p>
          <p className="mt-1 text-xs">
            {siteSettings.supportEmail} · {siteSettings.supportPhone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
          <button
            type="button"
            onClick={() => onNavigate('store', 'collection')}
            className="hover:text-[#1F171A]"
          >
            Saree Collection
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tracking')}
            className="hover:text-[#1F171A]"
          >
            Order Tracking
          </button>
          <button
            type="button"
            onClick={() => onNavigate(userRole === 'admin' ? 'admin' : 'dashboard')}
            className="hover:text-[#1F171A]"
          >
            {userRole === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
          </button>
        </div>
      </div>
    </footer>
  );
}

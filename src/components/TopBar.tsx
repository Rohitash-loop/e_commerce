import { LogOut, ShoppingBag } from 'lucide-react';
import type { AccountRole } from '../types.ts';

export type AppView = 'store' | 'tracking' | 'dashboard' | 'admin';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView, sectionId?: string) => void;
  bagCount: number;
  onOpenBag: () => void;
  storeName?: string;
  userRole: AccountRole;
  userName?: string;
  onSignOut?: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  bagCount,
  onOpenBag,
  storeName = 'Sawastik Saree',
  userRole,
  userName,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#1F171A]/10 bg-[#FAF6F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate(userRole === 'admin' ? 'admin' : 'store')}
          className="font-serif text-2xl font-semibold tracking-tight text-[#1F171A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428]"
        >
          {storeName}
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-[#5C4D52] overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('store', 'collection')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428] ${
              activeView === 'store'
                ? 'border-[#6E1428] text-[#1F171A]'
                : 'border-transparent hover:border-[#1F171A]/30 hover:text-[#1F171A]'
            }`}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'heritage')}
            className="hidden sm:inline-block whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#1F171A]/30 hover:text-[#1F171A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428]"
          >
            Heritage
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tracking')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428] ${
              activeView === 'tracking'
                ? 'border-[#6E1428] text-[#1F171A]'
                : 'border-transparent hover:border-[#1F171A]/30 hover:text-[#1F171A]'
            }`}
          >
            Track Order
          </button>
          {userRole === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428] ${
                activeView === 'admin'
                  ? 'border-[#6E1428] text-[#1F171A]'
                  : 'border-transparent hover:border-[#1F171A]/30 hover:text-[#1F171A]'
              }`}
            >
              Admin Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E1428] ${
                activeView === 'dashboard'
                  ? 'border-[#6E1428] text-[#1F171A]'
                  : 'border-transparent hover:border-[#1F171A]/30 hover:text-[#1F171A]'
              }`}
            >
              My Dashboard
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={userName ? `Signed in as ${userName}` : 'Sign out'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#1F171A]/15 bg-white px-3 py-2 text-xs font-medium text-[#1F171A] transition-colors hover:bg-[#F3ECE2] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6E1428] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#560E1E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">Bag ({bagCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}

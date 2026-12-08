'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Upload,
  CalendarClock,
  Download,
  AlertTriangle,
  Menu,
  X,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '@/lib/constants';

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeCat = searchParams.get('category') || '';

  async function handleSignOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      active
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="px-3 pt-1">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
              IC
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 leading-tight">
                Internship CRM
              </div>
              <div className="text-[11px] text-slate-500">
                Local-first manual outreach
              </div>
            </div>
          </div>
        </div>

        <nav className="space-y-1">
          <Link
            href="/"
            onClick={onNavigate}
            className={navLinkClass(pathname === '/')}
          >
            <LayoutDashboard className="h-4 w-4" />
            Dashboard
          </Link>
          <Link
            href="/companies"
            onClick={onNavigate}
            className={navLinkClass(pathname === '/companies' && !activeCat)}
          >
            <Building2 className="h-4 w-4" />
            All Companies
          </Link>
          <Link
            href="/follow-ups"
            onClick={onNavigate}
            className={navLinkClass(pathname === '/follow-ups')}
          >
            <CalendarClock className="h-4 w-4" />
            Follow-Up Manager
          </Link>
          <Link
            href="/import"
            onClick={onNavigate}
            className={navLinkClass(pathname === '/import')}
          >
            <Upload className="h-4 w-4" />
            Excel Importer
          </Link>
        </nav>

        <div>
          <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Categories
          </div>
          <nav className="space-y-0.5">
            {CATEGORY_DEFINITIONS.map((cat) => {
              const isReview = cat.code === 'REVIEW_REQUIRED';
              const isActive = pathname === '/companies' && activeCat === cat.code;
              return (
                <Link
                  key={cat.code}
                  href={`/companies?category=${cat.code}`}
                  onClick={onNavigate}
                  className={`flex items-center justify-between rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : isReview
                      ? 'text-amber-700 hover:bg-amber-50'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    {isReview ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <span className="inline-block w-6 shrink-0 font-mono text-[10px] opacity-75">
                        {cat.code.split('_')[0]}
                      </span>
                    )}
                    <span className="truncate">{cat.shortName}</span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="px-2">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Backup Export
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <a
              href="/api/export?format=xlsx"
              className="flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3 w-3" />
              .xlsx
            </a>
            <a
              href="/api/export?format=csv"
              className="flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3 w-3" />
              .csv
            </a>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-md bg-slate-100 px-2.5 py-2 text-[11px] text-slate-600">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Manual outreach only. No auto-emails or scraping.</span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        >
          <LogOut className="h-3.5 w-3.5" />
          Lock / Sign Out
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-slate-900 text-xs font-bold text-white">
            IC
          </div>
          <span className="text-sm font-semibold">Internship CRM</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white p-4 shadow-xl">
            <Suspense fallback={null}>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </Suspense>
          </aside>
        </div>
      )}

      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white lg:p-3">
          <Suspense fallback={null}>
            <SidebarContent />
          </Suspense>
        </aside>

        {/* Main Content */}
        <main className="flex-1 lg:pl-60">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}


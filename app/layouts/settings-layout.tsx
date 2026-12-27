import { useEffect, useState } from 'react';

import { Link, Outlet, useLocation } from 'react-router';

import { authMiddleware, authUserContext } from '@/middleware/auth.server';

import { LogoutConfirmDialog } from '@/components/layout/sidebar/account-menu';
import { SidebarBrandContent } from '@/components/layout/sidebar/sidebar-nav';
import { SettingsSidebar } from '@/components/settings/settings-sidebar';
import { Toaster } from '@/components/ui/sonner';

import { SETTINGS_LINKS, getDefaultDashboardPath } from '@/constants/navigation';

import { ArrowLeft } from 'lucide-react';

import type { Route } from './+types/settings-layout';

export const middleware: Route.MiddlewareFunction[] = [authMiddleware];

export async function loader({ context }: Route.LoaderArgs) {
  return { currentUser: context.get(authUserContext) };
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return null;
}

export default function SettingsLayout({ loaderData }: Route.ComponentProps) {
  const { currentUser } = loaderData;
  const [logoutOpen, setLogoutOpen] = useState(false);
  const dashboardHref = getDefaultDashboardPath(currentUser.role);

  return (
    <>
      <ScrollToTop />
      <div className="bg-paper min-h-dvh font-sans text-neutral-900 antialiased">
        <header className="border-rule bg-paper-card/95 sticky top-0 z-40 border-b backdrop-blur-xs">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <Link
                to={dashboardHref}
                className="focus-visible:outline-ring flex shrink-0 items-center gap-3 rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-2"
              >
                <SidebarBrandContent />
              </Link>
              <div className="bg-rule hidden h-5 w-px sm:block" aria-hidden="true" />
              <span className="text-ink-muted hidden text-xs font-bold tracking-wider uppercase sm:inline-block">
                {SETTINGS_LINKS.root.label}
              </span>
            </div>

            <Link
              to={dashboardHref}
              className="border-rule bg-paper focus-visible:outline-ring inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold whitespace-nowrap text-neutral-900 transition-colors hover:bg-neutral-100 focus-visible:outline-2 sm:text-sm"
            >
              <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              <span className="hidden sm:inline">Kembali ke Dashboard</span>
              <span className="sm:hidden">Dashboard</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12 md:gap-8">
            <div className="md:col-span-4 lg:col-span-3">
              <SettingsSidebar onRequestLogout={() => setLogoutOpen(true)} />
            </div>
            <div className="min-w-0 md:col-span-8 lg:col-span-9">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
      <LogoutConfirmDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
      <Toaster position="bottom-right" richColors />
    </>
  );
}

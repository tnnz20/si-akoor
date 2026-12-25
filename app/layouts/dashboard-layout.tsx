import { useEffect, useRef, useState } from 'react';

import { NavLink, Outlet, useLocation, useMatch, useSearchParams } from 'react-router';

import { parseOverviewUnit } from '@/lib/overview';
import { getSidebarDepartmentOptions } from '@/lib/overview.server';

import { authMiddleware, authUserContext } from '@/middleware/auth.server';

import {
  AccountMenu,
  LogoutConfirmDialog,
  ProfileDialog,
} from '@/components/layout/sidebar/account-menu';
import { SidebarBrandContent, SidebarNavContent } from '@/components/layout/sidebar/sidebar-nav';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';

import type { OverviewUnitFilter } from '@/types/overview';

import { DASHBOARD_LINKS, getDefaultDashboardPath } from '@/constants/navigation';

import { Menu } from 'lucide-react';

import type { Route } from './+types/dashboard-layout';

export const middleware: Route.MiddlewareFunction[] = [authMiddleware];

export async function loader({ context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const departmentOptions = currentUser.role === 'admin' ? await getSidebarDepartmentOptions() : [];
  return { currentUser, departmentOptions };
}

const { overview, employeeOverview, survey, adminSurveys, apel, employeeApel, users } =
  DASHBOARD_LINKS;
const USER_DETAIL_PAGE = { label: 'Detail Pengguna', href: users.href } as const;
const APEL_DETAIL_PAGE = { label: 'Detail Apel', href: apel.href } as const;

export default function DashboardLayout({ loaderData }: Route.ComponentProps) {
  const { currentUser, departmentOptions } = loaderData;
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const unit = parseOverviewUnit(searchParams.get('unit'));
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleUnitChange = (nextUnit: OverviewUnitFilter) => {
    const next = new URLSearchParams(searchParams);
    if (nextUnit === 'all') {
      next.delete('unit');
    } else {
      next.set('unit', nextUnit);
    }
    setSearchParams(next);
  };
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const closingViaActionRef = useRef(false);
  const openProfileRafRef = useRef<number | undefined>(undefined);
  const openLogoutRafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (openProfileRafRef.current !== undefined) {
        cancelAnimationFrame(openProfileRafRef.current);
      }
      if (openLogoutRafRef.current !== undefined) {
        cancelAnimationFrame(openLogoutRafRef.current);
      }
    };
  }, []);

  const handleOpenProfile = () => {
    if (openProfileRafRef.current !== undefined) {
      cancelAnimationFrame(openProfileRafRef.current);
    }
    openProfileRafRef.current = requestAnimationFrame(() => {
      openProfileRafRef.current = undefined;
      setProfileOpen(true);
    });
  };

  const handleRequestLogout = () => {
    if (openLogoutRafRef.current !== undefined) {
      cancelAnimationFrame(openLogoutRafRef.current);
    }
    openLogoutRafRef.current = requestAnimationFrame(() => {
      openLogoutRafRef.current = undefined;
      setLogoutOpen(true);
    });
  };

  const isApelDetail = useMatch(`${apel.href}/:id`) !== null;
  const isApel = useMatch(apel.href) !== null;
  const isSurvey = useMatch(survey.href) !== null;
  const isAdminSurveys = useMatch(adminSurveys.href) !== null;
  const isUsers = useMatch(users.href) !== null;
  const isUserDetail = useMatch(`${users.href}/:slug`) !== null;
  const isEmployeeOverview = useMatch(employeeOverview.href) !== null;
  const isAdminOverview = useMatch({ path: overview.href, end: true }) !== null;
  const defaultOverview = currentUser.role === 'admin' ? overview : employeeOverview;
  const page = isApelDetail
    ? APEL_DETAIL_PAGE
    : isApel
      ? currentUser.role === 'admin'
        ? apel
        : employeeApel
      : isUserDetail
        ? USER_DETAIL_PAGE
        : isUsers
          ? users
          : isAdminSurveys
            ? adminSurveys
            : isSurvey
              ? survey
              : isEmployeeOverview
                ? employeeOverview
                : defaultOverview;
  const showUnitFilter = currentUser.role === 'admin' && isAdminOverview;

  useEffect(() => {
    const rafId = requestAnimationFrame(() => setDrawerOpen(false));
    return () => cancelAnimationFrame(rafId);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        closingViaActionRef.current = true;
        setDrawerOpen(false);
      }
    };

    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  const handleDrawerOpenChange = (open: boolean) => {
    if (open) {
      closingViaActionRef.current = false;
    }
    setDrawerOpen(open);
  };

  const closeDrawerFromAction = () => {
    closingViaActionRef.current = true;
    setDrawerOpen(false);
  };

  return (
    <>
      <div className="bg-paper grid min-h-dvh font-sans text-neutral-900 antialiased lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="border-rule bg-paper-card hidden min-w-0 flex-col text-neutral-900 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:border-r">
          <NavLink
            end
            to={getDefaultDashboardPath(currentUser.role)}
            className="focus-visible:outline-ring border-rule flex h-16 shrink-0 items-center gap-3 border-b px-5 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <SidebarBrandContent />
          </NavLink>
          <SidebarNavContent
            role={currentUser.role}
            showUnitFilter={showUnitFilter}
            departmentOptions={departmentOptions}
            unit={unit}
            onUnitChange={handleUnitChange}
          />
          <AccountMenu
            currentUser={currentUser}
            onOpenProfile={handleOpenProfile}
            onRequestLogout={handleRequestLogout}
          />
        </aside>

        <div className="min-w-0">
          <header className="border-rule bg-paper/95 sticky top-0 z-40 flex h-16 items-center gap-3 border-b px-4 backdrop-blur-xs sm:px-6 lg:static lg:px-8">
            <Sheet open={drawerOpen} onOpenChange={handleDrawerOpenChange}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Buka menu dashboard"
                  className="border-rule bg-paper-card size-9 shrink-0 cursor-pointer rounded-xl border text-neutral-800 hover:bg-neutral-100 lg:hidden"
                >
                  <Menu className="size-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                overlayClassName="lg:hidden"
                onCloseAutoFocus={(event) => {
                  if (closingViaActionRef.current) {
                    event.preventDefault();
                    closingViaActionRef.current = false;
                  }
                }}
                className="border-rule bg-paper-card flex w-5/6 max-w-xs flex-col gap-0 p-0 lg:hidden"
              >
                <SheetHeader className="border-rule flex h-16 shrink-0 flex-row items-center gap-3 space-y-0 border-b px-5 pr-12 text-left">
                  <NavLink
                    end
                    to={getDefaultDashboardPath(currentUser.role)}
                    onClick={closeDrawerFromAction}
                    className="flex items-center gap-3"
                  >
                    <SidebarBrandContent />
                  </NavLink>
                  <SheetTitle className="sr-only">Menu Dashboard Si Akoor</SheetTitle>
                  <SheetDescription className="sr-only">
                    Navigasi halaman utama dan filter unit kerja dashboard Si Akoor.
                  </SheetDescription>
                </SheetHeader>
                <SidebarNavContent
                  role={currentUser.role}
                  showUnitFilter={showUnitFilter}
                  departmentOptions={departmentOptions}
                  unit={unit}
                  onUnitChange={handleUnitChange}
                  onNavigate={closeDrawerFromAction}
                />
                <AccountMenu
                  currentUser={currentUser}
                  variant="inline"
                  onAction={closeDrawerFromAction}
                  onOpenProfile={handleOpenProfile}
                  onRequestLogout={handleRequestLogout}
                />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <p className="text-xs-tight text-ink-muted truncate font-medium">
                Portal Pegawai / {page.label}
              </p>
              <p className="truncate text-sm font-extrabold text-neutral-900 sm:text-base">
                {page.label}
              </p>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl min-w-0 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
      <ProfileDialog
        currentUser={currentUser}
        open={profileOpen}
        onOpenChange={setProfileOpen}
        onRequestLogout={handleRequestLogout}
      />
      <LogoutConfirmDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
      <Toaster position="bottom-right" richColors />
    </>
  );
}

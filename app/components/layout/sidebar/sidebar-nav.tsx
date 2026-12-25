import type { UserRole } from '@/db/schema/schema';
import { NavLink } from 'react-router';

import { Badge } from '@/components/ui/badge';

import { DASHBOARD_UNITS, type DashboardUnit } from '@/constants/dashboard';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import { CalendarCheck2, LayoutGrid, MessageSquareText, Radio, Users } from 'lucide-react';

export const SIDEBAR_MONOGRAM_CLASS =
  'grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-900 text-xs font-extrabold text-white';

const navItemClass =
  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring';

const { overview, employeeOverview, survey, adminSurveys, apel, employeeApel, users } =
  DASHBOARD_LINKS;

const DASHBOARD_NAV_ITEMS: {
  href: string;
  label: string;
  icon: typeof LayoutGrid;
  badge?: string;
  roles?: readonly UserRole[];
  end?: boolean;
}[] = [
  { ...overview, icon: LayoutGrid, roles: ['admin'], end: true },
  { ...employeeOverview, icon: LayoutGrid, roles: ['employee'], end: true },
  { ...apel, icon: CalendarCheck2, roles: ['admin'], end: false },
  { ...employeeApel, icon: CalendarCheck2, roles: ['employee'], end: false },
  { ...users, icon: Users, roles: ['admin'], end: false },
  { ...adminSurveys, icon: MessageSquareText, roles: ['admin'], end: true },
  { ...survey, icon: Radio, roles: ['employee'], end: true },
];

export function SidebarBrandContent() {
  return (
    <>
      <span className={SIDEBAR_MONOGRAM_CLASS} aria-hidden="true">
        AK
      </span>
      <span>
        <span className="block text-sm font-extrabold tracking-tight">
          Si Akoor <span className="text-xs-tight font-bold text-amber-600">.DPRD Tapin</span>
        </span>
        <span className="text-2xs text-ink-muted block font-medium">
          Sekretariat DPRD Kab. Tapin
        </span>
      </span>
    </>
  );
}

interface SidebarNavContentProps {
  role: UserRole;
  showUnitFilter: boolean;
  unit: DashboardUnit;
  onUnitChange: (unit: DashboardUnit) => void;
  onNavigate?: () => void;
}

export function SidebarNavContent({
  role,
  showUnitFilter,
  unit,
  onUnitChange,
  onNavigate,
}: SidebarNavContentProps) {
  const visibleItems = DASHBOARD_NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(role)
  );

  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-4">
      <nav aria-label="Menu Utama" className="space-y-1">
        <p className="text-2xs text-ink-muted mb-2 px-3 font-bold tracking-wider uppercase">
          Menu Utama
        </p>
        {visibleItems.map(({ href, label, icon: Icon, badge, end }) => (
          <NavLink
            end={end}
            key={`${href}-${label}`}
            to={href}
            onClick={onNavigate}
            className={`${navItemClass} aria-[current=page]:bg-accent-amber/20 py-2.5 hover:bg-neutral-100 aria-[current=page]:text-neutral-900`}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {label}
            {badge ? (
              <Badge className="bg-accent-amber/25 ml-auto border-transparent text-neutral-900">
                {badge}
              </Badge>
            ) : null}
          </NavLink>
        ))}
      </nav>
      {showUnitFilter ? (
        <div role="group" aria-labelledby="dashboard-unit-filter" className="space-y-1">
          <p
            id="dashboard-unit-filter"
            className="text-2xs text-ink-muted mb-2 px-3 font-bold tracking-wider uppercase"
          >
            Filter Unit Kerja
          </p>
          {DASHBOARD_UNITS.map(({ key, label, total }) => (
            <button
              key={key}
              type="button"
              aria-pressed={unit === key}
              onClick={() => {
                onUnitChange(key);
                onNavigate?.();
              }}
              className={`${navItemClass} aria-pressed:bg-accent-amber/20 cursor-pointer hover:bg-neutral-100 aria-pressed:text-neutral-900`}
            >
              {label}
              <span className="ml-auto tabular-nums">{total}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

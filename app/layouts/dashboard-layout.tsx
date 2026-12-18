import { useState } from 'react';

import { NavLink, Outlet, useMatch } from 'react-router';

import { AccountMenu } from '@/components/layout/sidebar/account-menu';
import { Badge } from '@/components/ui/badge';
import { Toaster } from '@/components/ui/sonner';

import { DASHBOARD_UNITS, type DashboardUnit } from '@/constants/dashboard';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import { LayoutGrid, MapPin, Radio } from 'lucide-react';

export type DashboardOutletContext = { role: 'admin'; unit: DashboardUnit };

const { overview, survey, apel } = DASHBOARD_LINKS;
const links: { href: string; label: string; icon: typeof MapPin; badge?: string }[] = [
  { ...overview, icon: LayoutGrid },
  { ...apel, icon: MapPin, badge: '25m' },
  { ...survey, icon: Radio },
];

const navItem =
  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring';
const monogram =
  'grid size-9 shrink-0 place-items-center rounded-xl bg-stone-900 text-xs font-extrabold text-white';

export default function DashboardLayout() {
  const [unit, setUnit] = useState<DashboardUnit>('ALL');
  const isApel = useMatch(apel.href) !== null;
  const isSurvey = useMatch(survey.href) !== null;
  const page = isApel ? apel : isSurvey ? survey : overview;

  return (
    <>
      <div className="bg-paper grid min-h-dvh font-sans text-stone-900 antialiased lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="border-cream-border bg-cream-surface flex min-w-0 flex-col text-stone-900 lg:sticky lg:top-0 lg:h-dvh lg:border-r">
          <NavLink
            end
            to={overview.href}
            className="focus-visible:outline-ring border-cream-border flex h-16 shrink-0 items-center gap-3 border-b px-5 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <span className={monogram} aria-hidden="true">
              AK
            </span>
            <span>
              <span className="block text-sm font-extrabold tracking-tight">
                Si Akoor{' '}
                <span className="text-xs-tight font-bold text-emerald-800">.DPRD Tapin</span>
              </span>
              <span className="text-2xs block font-medium text-stone-500">
                Sekretariat DPRD Kab. Tapin
              </span>
            </span>
          </NavLink>
          <div className="flex-1 space-y-6 p-4 lg:overflow-y-auto">
            <nav aria-label="Menu Utama" className="space-y-1">
              <p className="text-2xs mb-2 px-3 font-bold tracking-wider text-stone-500 uppercase">
                Menu Utama
              </p>
              {links.map(({ href, label, icon: Icon, badge }) => (
                <NavLink
                  end
                  key={href}
                  to={href}
                  className={`${navItem} hover:bg-cream-hover aria-[current=page]:bg-cream-sand py-2.5 aria-[current=page]:text-emerald-900`}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                  {badge ? (
                    <Badge className="ml-auto bg-emerald-100 text-emerald-900">{badge}</Badge>
                  ) : null}
                </NavLink>
              ))}
            </nav>
            {page === overview ? (
              <div role="group" aria-labelledby="dashboard-unit-filter" className="space-y-1">
                <p
                  id="dashboard-unit-filter"
                  className="text-2xs mb-2 px-3 font-bold tracking-wider text-stone-500 uppercase"
                >
                  Filter Unit Kerja
                </p>
                {DASHBOARD_UNITS.map(({ key, label, total }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={unit === key}
                    onClick={() => setUnit(key)}
                    className={`${navItem} hover:bg-cream-hover aria-pressed:bg-cream-sand cursor-pointer aria-pressed:text-emerald-900`}
                  >
                    {label}
                    <span className="ml-auto tabular-nums">{total}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <AccountMenu />
        </aside>
        <div className="min-w-0">
          <header className="border-cream-border bg-paper flex h-16 flex-col justify-center border-y px-4 sm:px-6 lg:border-t-0 lg:px-8">
            <p className="text-xs-tight font-medium text-stone-500">
              Portal Pegawai / {page.label}
            </p>
            <p className="text-sm font-extrabold text-stone-900 sm:text-base">{page.label}</p>
          </header>
          <main className="mx-auto max-w-6xl min-w-0 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
            <Outlet context={{ role: 'admin', unit } satisfies DashboardOutletContext} />
          </main>
        </div>
      </div>
      <Toaster position="bottom-right" richColors />
    </>
  );
}

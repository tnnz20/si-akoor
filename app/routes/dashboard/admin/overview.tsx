import { Link } from 'react-router';

import { parseOverviewUnit } from '@/lib/overview';
import { getAdminOverviewData } from '@/lib/overview.server';

import { requireRoleMiddleware } from '@/middleware/auth.server';

import { DraftApelCard } from '@/components/overview/draft-apel-card';
import { OverviewAttendanceTable } from '@/components/overview/overview-attendance-table';
import { OverviewKpis } from '@/components/overview/overview-kpis';
import { OverviewTrendChart } from '@/components/overview/overview-trend-chart';
import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import type { Route } from './+types/overview';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['admin'])];

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const unit = parseOverviewUnit(url.searchParams.get('unit'));
  return getAdminOverviewData(unit);
}

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.overview.label} — Si Akoor` },
];

export default function AdminOverview({ loaderData }: Route.ComponentProps) {
  const {
    unit,
    scopeLabel,
    todayLabel,
    todayIso,
    weekRangeLabel,
    kpis,
    trends,
    draftTotalCount,
    draftSessions,
    latestSession,
  } = loaderData;

  return (
    <div className="min-w-0 space-y-6 text-neutral-900">
      <section
        className={`${DASHBOARD_PANEL_CLASS} flex flex-wrap items-center justify-between gap-4 sm:p-6`}
        aria-labelledby="dashboard-overview"
      >
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <Badge className="border-transparent bg-emerald-100 text-emerald-800">
              Minggu Ini: {weekRangeLabel}
            </Badge>
            <Badge className="border-transparent bg-neutral-100 text-neutral-900">
              Cakupan: {scopeLabel}
            </Badge>
          </div>
          <h1
            id="dashboard-overview"
            className="text-base font-extrabold tracking-tight sm:text-lg"
          >
            Ringkasan Apel & Koordinasi
          </h1>
          <p className="text-muted-foreground mt-1 text-xs">
            <time dateTime={todayIso}>{todayLabel}</time> • Halaman Kantor DPRD Kabupaten Tapin
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            to={DASHBOARD_LINKS.apel.href}
            className="border-rule bg-paper rounded-xl border px-3.5 py-2.5 whitespace-nowrap transition-colors hover:bg-neutral-100"
          >
            Kelola Apel
          </Link>
          <Link
            to={DASHBOARD_LINKS.adminSurveys.href}
            className="rounded-xl bg-neutral-900 px-3.5 py-2.5 whitespace-nowrap text-white transition-colors hover:bg-neutral-800"
          >
            Lihat Hasil Survei
          </Link>
        </div>
      </section>

      <OverviewKpis kpis={kpis} />

      <div className="grid gap-6 xl:grid-cols-12">
        <OverviewTrendChart trends={trends} />
        <DraftApelCard totalCount={draftTotalCount} sessions={draftSessions} />
      </div>

      <OverviewAttendanceTable unit={unit} latestSession={latestSession} scopeLabel={scopeLabel} />
    </div>
  );
}

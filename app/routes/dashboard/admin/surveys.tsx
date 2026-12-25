import { useState } from 'react';

import { parseSurveyListQuery } from '@/schema/survey';

import { listSurveyResponses } from '@/lib/surveys.server';

import { requireRoleMiddleware } from '@/middleware/auth.server';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { SurveyAnalytics } from '@/components/survey/survey-analytics';
import { SurveyDetailDialog } from '@/components/survey/survey-detail-dialog';
import { SurveyTable } from '@/components/survey/survey-table';

import type { SurveyResponseListItem } from '@/types/survey';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import { SURVEY_ASPECT_LABELS } from '@/constants/survey';

import type { Route } from './+types/surveys';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['admin'])];

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const parsedQuery = parseSurveyListQuery(url.searchParams);
  const result = await listSurveyResponses(parsedQuery);

  return {
    ...result,
    query: {
      ...parsedQuery,
      page: result.page,
    },
  };
}

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.adminSurveys.label} — Si Akoor` },
];

export default function AdminSurveys({ loaderData }: Route.ComponentProps) {
  const { items, totalFiltered, totalPages, summary, ratingDistribution, aspectBreakdown, query } =
    loaderData;
  const [selectedItem, setSelectedItem] = useState<SurveyResponseListItem | null>(null);

  const kpiCards = [
    {
      label: 'Total Survei',
      value: String(summary.total),
      detail: `${summary.todayCount} masuk hari ini`,
    },
    {
      label: 'Rata-Rata Kepuasan',
      value: summary.total > 0 ? `${summary.averageRating.toFixed(1)}/5` : '—',
      detail: summary.total > 0 ? 'Skala penilaian 1–5 bintang' : 'Belum ada penilaian',
    },
    {
      label: 'Tingkat Kepuasan',
      value: summary.total > 0 ? `${summary.satisfiedRate}%` : '—',
      detail: `${summary.satisfiedCount} respon puas (≥4 bintang)`,
    },
    {
      label: 'Aspek Terpopuler',
      value: summary.topAspect ? SURVEY_ASPECT_LABELS[summary.topAspect.key] : '—',
      detail: summary.topAspect
        ? `Dipilih ${summary.topAspect.count} kali (${summary.topAspect.percentage}%)`
        : 'Belum ada aspek dipilih',
      isText: true,
    },
  ];

  return (
    <div className="min-w-0 space-y-5 text-neutral-900">
      <div className="space-y-1">
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {DASHBOARD_LINKS.adminSurveys.label}
        </h1>
        <p className="text-xs text-neutral-600 sm:text-sm">
          Pantau tingkat kepuasan pegawai, distribusi rating, aspek layanan teratas, dan rincian
          masukan dari seluruh bagian Sekretariat DPRD.
        </p>
      </div>

      <dl aria-label="Ringkasan hasil survei" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map(({ label, value, detail, isText }) => (
          <div key={label} className={DASHBOARD_PANEL_CLASS}>
            <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
            <dd
              className={`mt-2.5 font-extrabold text-neutral-900 ${
                isText ? 'text-base leading-snug sm:text-lg' : 'text-2xl tabular-nums'
              }`}
            >
              {value}
            </dd>
            <dd className="text-muted-foreground mt-1 text-xs">{detail}</dd>
          </div>
        ))}
      </dl>

      <SurveyAnalytics
        total={summary.total}
        ratingDistribution={ratingDistribution}
        aspectBreakdown={aspectBreakdown}
      />

      <section
        aria-labelledby="surveys-list-heading"
        className="border-rule bg-paper-card min-w-0 rounded-3xl border p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4 min-w-0">
          <h2 id="surveys-list-heading" className="text-sm font-bold text-neutral-900 sm:text-base">
            Daftar Masukan Pegawai
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Tampilan hanya-baca untuk menjaga integritas data evaluasi layanan.
          </p>
        </div>

        <SurveyTable
          items={items}
          totalFiltered={totalFiltered}
          totalPages={totalPages}
          query={query}
          onSelectDetail={(item) => setSelectedItem(item)}
        />
      </section>

      <SurveyDetailDialog
        item={selectedItem}
        open={selectedItem !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      />
    </div>
  );
}

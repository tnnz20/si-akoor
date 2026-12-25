import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';

import type { SurveyAspectBreakdownItem, SurveyRatingDistributionItem } from '@/types/survey';

import { SURVEY_ASPECT_LABELS, SURVEY_RATING_LABELS } from '@/constants/survey';

import { Star } from 'lucide-react';

interface SurveyAnalyticsProps {
  total: number;
  ratingDistribution: SurveyRatingDistributionItem[];
  aspectBreakdown: SurveyAspectBreakdownItem[];
}

export function SurveyAnalytics({
  total,
  ratingDistribution,
  aspectBreakdown,
}: SurveyAnalyticsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section
        aria-labelledby="rating-distribution-heading"
        className={`${DASHBOARD_PANEL_CLASS} sm:p-6 lg:col-span-5`}
      >
        <h2 id="rating-distribution-heading" className="text-sm font-bold text-neutral-900">
          Distribusi Rating
        </h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Sebaran penilaian 1–5 bintang dari seluruh responden.
        </p>

        <ul className="mt-4 space-y-3">
          {ratingDistribution.map(({ rating, count, percentage }) => (
            <li
              key={rating}
              className="grid grid-cols-[5rem_minmax(0,1fr)_4.75rem] items-center gap-3 text-xs"
            >
              <span className="flex items-center gap-1 font-bold text-neutral-800 tabular-nums">
                {rating}
                <Star aria-hidden="true" className="size-3.5 fill-amber-400 text-amber-500" />
                <span className="sr-only">({SURVEY_RATING_LABELS[rating]})</span>
              </span>
              <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                <div
                  className="bg-accent-amber h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <span className="text-right font-semibold text-neutral-700 tabular-nums">
                {count} ({percentage}%)
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="aspect-breakdown-heading"
        className={`${DASHBOARD_PANEL_CLASS} sm:p-6 lg:col-span-7`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="aspect-breakdown-heading" className="text-sm font-bold text-neutral-900">
              Aspek Paling Berkesan
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              {total === 0
                ? 'Belum ada data aspek yang dipilih responden.'
                : 'Frekuensi aspek yang dipilih responden dari seluruh survei.'}
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-3">
          {aspectBreakdown.map(({ key, count, percentage }) => (
            <li key={key} className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-neutral-800">
                  {SURVEY_ASPECT_LABELS[key]}
                </span>
                <span className="text-ink-muted shrink-0 font-semibold tabular-nums">
                  {count} suara ({percentage}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-neutral-900 transition-[width] duration-300"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

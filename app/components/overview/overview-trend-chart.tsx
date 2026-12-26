import { useState } from 'react';

import { Link } from 'react-router';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

import type { OverviewTrendTab } from '@/types/overview';

import { ATTENDANCE_TARGET_PERCENT } from '@/constants/dashboard';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import { BarChart3 } from 'lucide-react';

interface OverviewTrendChartProps {
  trends: OverviewTrendTab[];
}

const GRID_COLS_BY_BAR_COUNT: Record<number, string> = {
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
  7: 'grid-cols-7',
};

export function OverviewTrendChart({ trends }: OverviewTrendChartProps) {
  const [activeKey, setActiveKey] = useState<OverviewTrendTab['key']>('week');
  const trend = trends.find((item) => item.key === activeKey) ?? trends[0];
  const gridColsClass = GRID_COLS_BY_BAR_COUNT[trend.bars.length] ?? 'grid-cols-5';

  return (
    <section
      className={`${DASHBOARD_PANEL_CLASS} flex flex-col justify-between sm:p-6 xl:col-span-7`}
      aria-labelledby="dashboard-trend"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="dashboard-trend" className="text-sm font-bold">
            Tren Kedisiplinan Apel Pagi
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Persentase kehadiran aparatur minggu berjalan (Senin–Minggu WITA)
          </p>
        </div>
        <div
          role="group"
          aria-label="Tampilan grafik"
          className="border-rule bg-paper inline-flex rounded-xl border p-1"
        >
          {trends.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={trend.key === option.key}
              onClick={() => setActiveKey(option.key)}
              className="aria-pressed:bg-paper-card cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-neutral-100 aria-pressed:shadow-xs"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {trend.hasAnyData ? (
        <ul
          className={`border-rule bg-paper grid ${gridColsClass} gap-1 rounded-2xl border px-2 py-3 text-center sm:gap-3 sm:px-3`}
          aria-label={trend.label}
        >
          {trend.bars.map((bar) => (
            <li key={bar.key} className="grid min-w-0 grid-rows-[8rem_auto] gap-2 text-xs">
              <div className="flex items-end justify-center">
                {bar.hasData ? (
                  <div
                    className={`relative w-full max-w-14 rounded-t-md ${
                      bar.isTarget ? 'bg-amber-400' : 'bg-neutral-900'
                    }`}
                    style={{ height: `${Math.max(bar.value, 18)}%` }}
                  >
                    <span
                      className={`text-2xs absolute inset-x-0 top-1.5 font-bold tabular-nums sm:text-xs ${
                        bar.isTarget ? 'text-neutral-900' : 'text-white'
                      }`}
                    >
                      {bar.value}%
                    </span>
                  </div>
                ) : (
                  <>
                    <div
                      aria-hidden="true"
                      className="border-rule h-1 w-full max-w-14 rounded-full border-b-2 border-dashed"
                    />
                    <span className="sr-only">{bar.label}: belum ada kegiatan apel</span>
                  </>
                )}
              </div>
              <span className="text-muted-foreground wrap-anywhere">{bar.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="border-rule bg-paper rounded-2xl border border-dashed py-8 md:py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BarChart3 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm font-bold">Belum Ada Data Minggu Ini</EmptyTitle>
            <EmptyDescription className="text-xs">
              Tambahkan kegiatan apel pada minggu berjalan untuk menampilkan grafik kehadiran.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              asChild
              size="sm"
              className="rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              <Link to={DASHBOARD_LINKS.apel.href}>Buka Kelola Apel</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}

      <div className="border-rule mt-4 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs">
        <span>
          Target Ketertiban TPP: <strong>{ATTENDANCE_TARGET_PERCENT.toFixed(1)}%</strong>
        </span>
        <span className="font-bold text-neutral-900">{trend.summary}</span>
      </div>
    </section>
  );
}

import { Link } from 'react-router';

import { formatApelDate, formatApelWeekday } from '@/lib/apel';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

import type { OverviewDraftSession } from '@/types/overview';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import { ArrowRight, CalendarCheck2, FileAudio } from 'lucide-react';

interface DraftApelCardProps {
  totalCount: number;
  sessions: OverviewDraftSession[];
}

export function DraftApelCard({ totalCount, sessions }: DraftApelCardProps) {
  return (
    <section
      className={`${DASHBOARD_PANEL_CLASS} flex flex-col sm:p-6 xl:col-span-5`}
      aria-labelledby="dashboard-drafts"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="dashboard-drafts" className="text-sm font-bold">
            Kegiatan Apel Berstatus Draf
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Sesi yang belum dipublikasikan ke pegawai
          </p>
        </div>
        <Badge className="bg-accent-amber/25 border-transparent font-bold text-neutral-900 tabular-nums">
          {totalCount} Draf
        </Badge>
      </div>

      {sessions.length === 0 ? (
        <Empty className="border-rule bg-paper mt-4 rounded-2xl border border-dashed py-8 md:py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarCheck2 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm font-bold">Tidak Ada Kegiatan Draf</EmptyTitle>
            <EmptyDescription className="text-xs">
              Seluruh kegiatan apel sudah dipublikasikan atau belum ada sesi apel yang dibuat.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-rule bg-paper-card rounded-xl text-xs font-semibold hover:bg-neutral-100"
            >
              <Link to={DASHBOARD_LINKS.apel.href}>Kelola Apel</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <ul className="mt-4 flex-1 space-y-3">
            {sessions.map((session) => (
              <li key={session.id} className="border-rule bg-paper rounded-2xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link
                    to={`${DASHBOARD_LINKS.apel.href}/${session.id}`}
                    className="min-w-0 flex-1 truncate text-xs font-bold text-neutral-900 hover:underline"
                  >
                    {session.title}
                  </Link>
                  <Badge className="bg-accent-amber/25 shrink-0 border-transparent text-neutral-900">
                    Draf
                  </Badge>
                </div>
                <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span>
                    {formatApelWeekday(session.apelDate)}, {formatApelDate(session.apelDate)}
                  </span>
                  {session.hasAudio ? (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <FileAudio aria-hidden="true" className="size-3" />
                      Audio terunggah
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <progress
                    aria-label={`Kelengkapan presensi ${session.title}`}
                    value={session.progress}
                    max={100}
                    className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-neutral-900 [&::-webkit-progress-bar]:bg-neutral-200 [&::-webkit-progress-value]:bg-neutral-900"
                  />
                  <span className="text-xs font-semibold tabular-nums">
                    {session.recordedCount}/{session.totalCount} ({session.progress}%)
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="border-rule mt-4 border-t pt-3">
            <Link
              to={`${DASHBOARD_LINKS.apel.href}?status=draft`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:underline"
            >
              Lihat semua kegiatan draf
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

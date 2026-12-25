import { Link } from 'react-router';

import { formatApelDate, formatApelWeekday } from '@/lib/apel';
import { getInitials } from '@/lib/utils';

import { ATTENDANCE_BADGE_CLASS } from '@/components/shared/attendance-badge';
import { DEPARTMENT_BADGE_CLASS } from '@/components/shared/department-badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import type { AttendanceDisplayStatus } from '@/types/apel';
import type { OverviewLatestSession, OverviewUnitFilter } from '@/types/overview';

import { APEL_SESSION_STATUS_LABELS, ATTENDANCE_SHORT_LABELS } from '@/constants/apel';
import { DASHBOARD_ATTENDANCE_COLUMNS } from '@/constants/dashboard';
import { DASHBOARD_LINKS } from '@/constants/navigation';
import { DEPARTMENT_LABELS, UNASSIGNED_DEPARTMENT_LABEL } from '@/constants/users';

import { ArrowRight, RotateCcw, Users } from 'lucide-react';

interface OverviewAttendanceTableProps {
  unit: OverviewUnitFilter;
  latestSession: OverviewLatestSession | null;
  scopeLabel: string;
}

export function OverviewAttendanceTable({
  unit,
  latestSession,
  scopeLabel,
}: OverviewAttendanceTableProps) {
  return (
    <section
      id="presensi"
      className={`${DASHBOARD_PANEL_CLASS} scroll-mt-24 sm:p-6`}
      aria-labelledby="dashboard-attendance"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="dashboard-attendance" className="text-sm font-bold">
            Rekap Kehadiran Apel Terbaru
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            {latestSession ? (
              <>
                <span className="font-semibold text-neutral-800">{latestSession.title}</span> •{' '}
                {formatApelWeekday(latestSession.apelDate)},{' '}
                {formatApelDate(latestSession.apelDate)}
                {latestSession.isCurrentWeek ? '' : ' (sesi terakhir sebelum minggu ini)'}
              </>
            ) : (
              'Belum ada kegiatan apel yang tercatat di sistem.'
            )}
          </p>
        </div>

        {latestSession ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              className={
                latestSession.status === 'published'
                  ? 'border-transparent bg-emerald-100 text-emerald-800'
                  : 'bg-accent-amber/25 border-transparent text-neutral-900'
              }
            >
              {APEL_SESSION_STATUS_LABELS[latestSession.status]}
            </Badge>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-rule bg-paper rounded-xl text-xs font-semibold hover:bg-neutral-100"
            >
              <Link to={`${DASHBOARD_LINKS.apel.href}/${latestSession.id}`}>
                Kelola Presensi
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      <div
        role="region"
        aria-label="Gulir tabel rekap kehadiran apel"
        tabIndex={0}
        className="border-rule focus-visible:outline-ring mt-4 overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table
          className="min-w-168 text-xs whitespace-nowrap"
          aria-labelledby="dashboard-attendance"
        >
          <TableHeader className="bg-neutral-100/80">
            <TableRow className="hover:bg-neutral-100/80">
              {DASHBOARD_ATTENDANCE_COLUMNS.map((column) => (
                <TableHead
                  key={column}
                  className="text-muted-foreground text-xs-tight h-10 px-4 font-bold tracking-wide uppercase last:text-right"
                >
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!latestSession || latestSession.rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={DASHBOARD_ATTENDANCE_COLUMNS.length} className="p-0">
                  <Empty className="border-0 py-8 whitespace-normal md:py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm font-bold">
                        {latestSession
                          ? 'Tidak Ada Pegawai di Cakupan Ini'
                          : 'Belum Ada Data Presensi Apel'}
                      </EmptyTitle>
                      <EmptyDescription className="text-xs">
                        {latestSession
                          ? `Belum ada catatan pegawai pada cakupan ${scopeLabel} untuk sesi apel ini.`
                          : 'Buat kegiatan apel pertama Anda di menu Kelola Apel untuk mulai merekap kehadiran.'}
                      </EmptyDescription>
                    </EmptyHeader>
                    {!latestSession ? (
                      <EmptyContent>
                        <Button
                          asChild
                          size="sm"
                          className="rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
                        >
                          <Link to={DASHBOARD_LINKS.apel.href}>Buka Kelola Apel</Link>
                        </Button>
                      </EmptyContent>
                    ) : unit !== 'all' ? (
                      <EmptyContent>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="border-rule bg-paper rounded-xl text-xs font-semibold hover:bg-neutral-100"
                        >
                          <Link to={DASHBOARD_LINKS.overview.href}>
                            <RotateCcw aria-hidden="true" className="size-3.5" />
                            Tampilkan Semua Bagian
                          </Link>
                        </Button>
                      </EmptyContent>
                    ) : null}
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              latestSession.rows.map((row) => {
                const displayStatus: AttendanceDisplayStatus = row.status ?? 'unset';
                const departmentLabel = row.department
                  ? DEPARTMENT_LABELS[row.department]
                  : UNASSIGNED_DEPARTMENT_LABEL;

                return (
                  <TableRow key={row.id}>
                    <th scope="row" className="px-4 py-3 text-left align-middle font-normal">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="text-xs-tight grid size-8 shrink-0 place-items-center rounded-full bg-neutral-900 font-bold text-white"
                        >
                          {getInitials(row.fullName)}
                        </span>
                        <div className="min-w-0">
                          {row.isDeleted ? (
                            <span className="font-bold text-neutral-700">{row.fullName}</span>
                          ) : (
                            <Link
                              to={`${DASHBOARD_LINKS.users.href}/${row.slug}`}
                              className="font-bold text-neutral-900 hover:underline"
                            >
                              {row.fullName}
                            </Link>
                          )}
                          <p className="text-muted-foreground text-xs-tight">
                            {row.position ?? departmentLabel}
                            {row.isDeleted ? ' · Akun dihapus' : !row.isActive ? ' · Nonaktif' : ''}
                          </p>
                        </div>
                      </div>
                    </th>
                    <TableCell className="px-4 py-3 font-medium text-neutral-700 tabular-nums">
                      {row.nip ?? '-'}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {row.department ? (
                        <Badge className={DEPARTMENT_BADGE_CLASS[row.department]}>
                          {DEPARTMENT_LABELS[row.department]}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">{UNASSIGNED_DEPARTMENT_LABEL}</span>
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge className={ATTENDANCE_BADGE_CLASS[displayStatus]}>
                        {ATTENDANCE_SHORT_LABELS[displayStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-60 truncate px-4 py-3 text-right text-neutral-700">
                      {row.reason || '—'}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

import { attendanceSummary, formatApelDate, formatApelWeekday, formatFileSize } from '@/lib/apel';

import { AttendanceSummaryBadges } from '@/components/apel/attendance-summary-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import type { ApelActivity, AttendanceStatus } from '@/types/apel';

import { ATTENDANCE_SHORT_LABELS, DEMO_EMPLOYEE_BY_ID } from '@/constants/apel';

import { CalendarDays, FileAudio, FileText, Users } from 'lucide-react';

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  present: 'border-transparent bg-emerald-100 text-emerald-900',
  excused: 'border-transparent bg-amber-100 text-amber-900',
  sick: 'border-transparent bg-rose-100 text-rose-900',
  duty: 'border-transparent bg-sky-100 text-sky-900',
  unset: 'border-transparent bg-cream-sand text-stone-700',
};

interface ApelDetailDialogProps {
  activity: ApelActivity | null;
  onClose: () => void;
}

export function ApelDetailDialog({ activity, onClose }: ApelDetailDialogProps) {
  const counts = activity ? attendanceSummary(activity.attendance) : null;

  return (
    <Dialog open={activity !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="border-cream-border bg-cream-surface dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-2xl">
        {activity && counts ? (
          <>
            <div className="border-cream-border shrink-0 border-b px-5 pt-5 pr-12 pb-4 sm:px-6 sm:pr-12">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge className="border-transparent bg-emerald-100 text-emerald-900">
                  Selesai Direkap
                </Badge>
                <Badge className="bg-cream-sand gap-1 border-transparent text-stone-700">
                  <CalendarDays aria-hidden="true" className="size-3" />
                  <time dateTime={activity.date}>{formatApelWeekday(activity.date)}</time>
                </Badge>
              </div>
              <DialogHeader className="text-left">
                <DialogTitle className="text-lg font-extrabold tracking-tight text-stone-900">
                  Kegiatan Apel — {formatApelDate(activity.date)}
                </DialogTitle>
                <DialogDescription className="text-xs text-stone-600 sm:text-sm">
                  Detail rekaman audio, transkrip, dan presensi pegawai pada sesi apel ini.
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="border-cream-border bg-paper flex flex-wrap items-center gap-3 rounded-xl border p-3.5 text-xs">
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"
                >
                  <FileAudio className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold wrap-anywhere text-stone-900">{activity.audioName}</p>
                  <p className="text-stone-600 tabular-nums">
                    Ukuran berkas: {formatFileSize(activity.audioSize)}
                  </p>
                </div>
              </div>

              <section aria-labelledby="detail-transcript-heading" className="space-y-2">
                <h3
                  id="detail-transcript-heading"
                  className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-stone-700 uppercase"
                >
                  <FileText aria-hidden="true" className="size-3.5 text-emerald-700" />
                  Transkrip Rekaman
                </h3>
                <p className="border-cream-border bg-paper rounded-xl border p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-stone-800">
                  {activity.transcript}
                </p>
              </section>

              <section aria-labelledby="detail-attendance-heading" className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    id="detail-attendance-heading"
                    className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-stone-700 uppercase"
                  >
                    <Users aria-hidden="true" className="size-3.5 text-emerald-700" />
                    Presensi Pegawai ({activity.attendance.length})
                  </h3>
                  <AttendanceSummaryBadges counts={counts} />
                </div>

                <div className="border-cream-border overflow-x-auto rounded-xl border">
                  <table
                    aria-labelledby="detail-attendance-heading"
                    className="w-full text-left text-xs"
                  >
                    <thead className="bg-cream-sand text-muted-foreground tracking-wide uppercase">
                      <tr>
                        <th scope="col" className="px-2.5 py-2.5 sm:px-3.5">
                          Pegawai
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 sm:px-3.5">
                          Status
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 sm:px-3.5">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-cream-border bg-cream-surface divide-y">
                      {activity.attendance.map((row) => {
                        const employee = DEMO_EMPLOYEE_BY_ID.get(row.id);
                        return (
                          <tr key={row.id}>
                            <th scope="row" className="min-w-0 px-2.5 py-2.5 font-normal sm:px-3.5">
                              <span className="block font-bold text-stone-900">
                                {employee?.name ?? row.id}
                              </span>
                              {employee ? (
                                <span className="text-muted-foreground block text-xs">
                                  {employee.unit}
                                </span>
                              ) : null}
                            </th>
                            <td className="px-2.5 py-2.5 whitespace-nowrap sm:px-3.5">
                              <Badge className={STATUS_BADGE[row.status]}>
                                {ATTENDANCE_SHORT_LABELS[row.status]}
                              </Badge>
                            </td>
                            <td className="min-w-0 px-2.5 py-2.5 wrap-anywhere text-stone-700 sm:px-3.5">
                              {row.reason || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="border-cream-border bg-paper/70 flex shrink-0 justify-end border-t px-5 py-3.5 sm:px-6">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="border-cream-border rounded-xl whitespace-nowrap"
              >
                Tutup
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

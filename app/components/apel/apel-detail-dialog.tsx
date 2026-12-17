import { attendanceSummary, formatApelDate, formatApelWeekday, formatFileSize } from '@/lib/apel';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import type { ApelActivity, AttendanceStatus } from '@/types/apel';

import { ATTENDANCE_SHORT_LABELS, DEMO_EMPLOYEES } from '@/constants/apel';

import { CalendarDays, FileAudio, FileText, Users } from 'lucide-react';

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  present: 'bg-emerald-100 text-emerald-900',
  excused: 'bg-amber-100 text-amber-900',
  sick: 'bg-rose-100 text-rose-900',
  duty: 'bg-sky-100 text-sky-900',
  unset: 'bg-cream-sand text-stone-700',
};

const employeeById = new Map(DEMO_EMPLOYEES.map((employee) => [employee.id, employee]));

interface ApelDetailDialogProps {
  activity: ApelActivity | null;
  onClose: () => void;
}

export function ApelDetailDialog({ activity, onClose }: ApelDetailDialogProps) {
  const counts = activity ? attendanceSummary(activity.attendance) : null;

  return (
    <Dialog open={activity !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="border-cream-border bg-cream-surface flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        {activity && counts ? (
          <>
            <div className="border-cream-border shrink-0 border-b px-5 pt-5 pr-12 pb-4 sm:px-6 sm:pr-12">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                  Selesai Direkap
                </span>
                <span className="bg-cream-sand inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                  <CalendarDays aria-hidden="true" className="size-3" />
                  <time dateTime={activity.date}>{formatApelWeekday(activity.date)}</time>
                </span>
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
              <div className="border-cream-border bg-cream-canvas flex flex-wrap items-center gap-3 rounded-xl border p-3.5 text-xs">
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
                <p className="border-cream-border bg-cream-canvas rounded-xl border p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-stone-800">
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
                  <div className="flex flex-wrap gap-1.5 text-xs font-semibold tabular-nums">
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">
                      {counts.present} Hadir
                    </span>
                    {counts.excused > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                        {counts.excused} Izin
                      </span>
                    ) : null}
                    {counts.sick > 0 ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-900">
                        {counts.sick} Sakit
                      </span>
                    ) : null}
                    {counts.duty > 0 ? (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">
                        {counts.duty} TL
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="border-cream-border overflow-x-auto rounded-xl border">
                  <table
                    aria-labelledby="detail-attendance-heading"
                    className="w-full text-left text-xs"
                  >
                    <thead className="bg-cream-sand text-muted-foreground tracking-wide uppercase">
                      <tr>
                        <th scope="col" className="px-3.5 py-2.5">
                          Pegawai
                        </th>
                        <th scope="col" className="px-3.5 py-2.5">
                          Status
                        </th>
                        <th scope="col" className="px-3.5 py-2.5">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-cream-border bg-cream-surface divide-y">
                      {activity.attendance.map((row) => {
                        const employee = employeeById.get(row.id);
                        return (
                          <tr key={row.id}>
                            <th scope="row" className="px-3.5 py-2.5 font-normal">
                              <span className="block font-bold text-stone-900">
                                {employee?.name ?? row.id}
                              </span>
                              {employee ? (
                                <span className="text-muted-foreground block text-xs">
                                  {employee.unit}
                                </span>
                              ) : null}
                            </th>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${STATUS_BADGE[row.status]}`}
                              >
                                {ATTENDANCE_SHORT_LABELS[row.status]}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-stone-700">{row.reason || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="border-cream-border bg-cream-canvas/70 flex shrink-0 justify-end border-t px-5 py-3.5 sm:px-6">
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

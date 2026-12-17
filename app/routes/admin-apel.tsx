import { useMemo, useState } from 'react';

import { toast } from 'sonner';

import { attendanceSummary, formatApelDate, formatApelWeekday, formatFileSize } from '@/lib/apel';

import { AddApelDialog } from '@/components/apel/add-apel-dialog';
import { ApelDetailDialog } from '@/components/apel/apel-detail-dialog';
import { Button } from '@/components/ui/button';

import type { ApelActivity } from '@/types/apel';

import { INITIAL_APEL_ACTIVITIES } from '@/constants/apel';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import { CalendarDays, Eye, FileAudio, Plus } from 'lucide-react';

import type { Route } from './+types/admin-apel';

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.apel.label} — Si Akoor` },
];

const AdminApel: (props: Route.ComponentProps) => React.JSX.Element = function AdminApel() {
  const [activities, setActivities] = useState<ApelActivity[]>(() => [...INITIAL_APEL_ACTIVITIES]);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ApelActivity | null>(null);

  const existingDates = useMemo(
    () => new Set(activities.map((activity) => activity.date)),
    [activities]
  );

  function handleSaveActivity(activity: ApelActivity) {
    setActivities((current) => [activity, ...current].sort((a, b) => b.date.localeCompare(a.date)));
    toast.success('Kegiatan apel berhasil ditambahkan.', {
      description: `${formatApelDate(activity.date)} tersimpan di daftar demo halaman ini.`,
    });
  }

  return (
    <div className="min-w-0 space-y-5 text-stone-900">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-cream-sand rounded-full px-2.5 py-0.5 text-xs font-semibold text-stone-700">
            Data Demo
          </span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 tabular-nums">
            {activities.length} Kegiatan Tercatat
          </span>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {DASHBOARD_LINKS.apel.label}
        </h1>
        <p className="text-xs text-stone-600 sm:text-sm">
          Kelola daftar kegiatan apel pagi, unggah rekaman WAV atau MP3, dan catat kehadiran
          pegawai.
        </p>
      </div>

      <section
        aria-labelledby="apel-list-heading"
        className="border-cream-border bg-cream-surface min-w-0 rounded-2xl border p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="apel-list-heading" className="text-sm font-bold text-stone-900 sm:text-base">
              Daftar Kegiatan Apel
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Klik tombol di samping untuk menambahkan tanggal, rekaman audio, dan presensi pegawai.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="rounded-xl bg-emerald-700 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 sm:text-sm"
          >
            <Plus aria-hidden="true" className="size-4" />
            Tambahkan Kegiatan Apel
          </Button>
        </div>

        <div
          role="region"
          aria-labelledby="apel-list-heading"
          tabIndex={0}
          className="border-cream-border focus-visible:outline-ring overflow-x-auto rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <table
            aria-labelledby="apel-list-heading"
            className="w-full min-w-156 text-left text-xs whitespace-nowrap"
          >
            <thead className="bg-cream-sand text-muted-foreground tracking-wide uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Tanggal Apel
                </th>
                <th scope="col" className="px-4 py-3">
                  Rekaman Audio
                </th>
                <th scope="col" className="px-4 py-3">
                  Kehadiran Pegawai
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-cream-border divide-y">
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone-600">
                    Belum ada kegiatan apel. Klik &ldquo;Tambahkan Kegiatan Apel&rdquo; untuk mulai
                    mencatat.
                  </td>
                </tr>
              ) : (
                activities.map((activity) => {
                  const summary = attendanceSummary(activity.attendance);
                  return (
                    <tr
                      key={activity.id}
                      className="hover:bg-cream-canvas/80 transition-colors duration-150"
                    >
                      <th scope="row" className="px-4 py-3.5 font-normal">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="bg-cream-sand grid size-8 shrink-0 place-items-center rounded-lg text-emerald-800"
                          >
                            <CalendarDays className="size-4" />
                          </span>
                          <div>
                            <time
                              dateTime={activity.date}
                              className="block font-bold text-stone-900"
                            >
                              {formatApelDate(activity.date)}
                            </time>
                            <span className="text-muted-foreground block text-xs">
                              {formatApelWeekday(activity.date)}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <FileAudio
                            aria-hidden="true"
                            className="size-4 shrink-0 text-emerald-700"
                          />
                          <div>
                            <span className="block max-w-56 truncate font-semibold text-stone-900">
                              {activity.audioName}
                            </span>
                            <span className="text-muted-foreground block text-xs tabular-nums">
                              {formatFileSize(activity.audioSize)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900">
                            {summary.present}/{activity.attendance.length} Hadir
                          </span>
                          {summary.excused > 0 ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                              {summary.excused} Izin
                            </span>
                          ) : null}
                          {summary.sick > 0 ? (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-900">
                              {summary.sick} Sakit
                            </span>
                          ) : null}
                          {summary.duty > 0 ? (
                            <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-900">
                              {summary.duty} TL
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-900">
                          Tersimpan
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedActivity(activity)}
                          className="border-cream-border bg-cream-surface hover:bg-cream-hover h-8 rounded-lg px-3 text-xs font-semibold whitespace-nowrap text-stone-900"
                        >
                          <Eye aria-hidden="true" className="size-3.5" />
                          Detail
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="text-muted-foreground mt-3 text-xs">
          Data demo hanya disimpan sementara di halaman ini dan akan kembali ke daftar awal saat
          halaman dimuat ulang.
        </p>
      </section>

      <AddApelDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        existingDates={existingDates}
        onSave={handleSaveActivity}
      />

      <ApelDetailDialog activity={selectedActivity} onClose={() => setSelectedActivity(null)} />
    </div>
  );
};

export default AdminApel;

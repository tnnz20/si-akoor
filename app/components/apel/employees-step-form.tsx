import type { SubmitEvent } from 'react';

import { attendanceError, attendanceSummary, formatApelDate } from '@/lib/apel';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { AttendanceRow, BulkAttendanceStatus } from '@/types/apel';

import {
  ALL_ATTENDANCE_STATUSES,
  ATTENDANCE_LABELS,
  ATTENDANCE_SHORT_LABELS,
  BULK_ATTENDANCE_STATUSES,
  DEMO_EMPLOYEE_BY_ID,
} from '@/constants/apel';

import { ArrowLeft, CalendarDays, Check, FileAudio, Users } from 'lucide-react';

const STATUS_DOT: Record<keyof typeof ATTENDANCE_LABELS, string> = {
  present: 'bg-emerald-600',
  excused: 'bg-amber-500',
  sick: 'bg-rose-500',
  duty: 'bg-sky-600',
  unset: 'bg-stone-400',
};

const focusRing =
  'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2';

interface EmployeesStepFormProps {
  date: string;
  audioName: string | null;
  rows: readonly AttendanceRow[];
  selected: ReadonlySet<string>;
  attemptedSave: boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleRow: (rowId: string, checked: boolean) => void;
  onApplyBulkStatus: (status: BulkAttendanceStatus) => void;
  onUpdateRow: (row: AttendanceRow) => void;
  onBack: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

export function EmployeesStepForm({
  date,
  audioName,
  rows,
  selected,
  attemptedSave,
  onToggleAll,
  onToggleRow,
  onApplyBulkStatus,
  onUpdateRow,
  onBack,
  onSubmit,
}: EmployeesStepFormProps) {
  const allSelected = selected.size === rows.length && rows.length > 0;
  const mixed = selected.size > 0 && !allSelected;
  const counts = attendanceSummary(rows);

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
        <div className="border-cream-border bg-cream-sand/60 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-stone-900">
            <CalendarDays aria-hidden="true" className="size-3.5 text-emerald-800" />
            <time dateTime={date}>{formatApelDate(date)}</time>
          </span>
          {audioName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-stone-700">
              <FileAudio aria-hidden="true" className="size-3.5 shrink-0 text-emerald-800" />
              <span className="truncate font-medium">{audioName}</span>
            </span>
          ) : null}
        </div>

        <section aria-labelledby="apel-attendance-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="apel-attendance-heading"
              className="flex items-center gap-1.5 text-sm font-bold text-stone-900"
            >
              <Users aria-hidden="true" className="size-4 text-emerald-700" />
              Daftar Pegawai ({rows.length})
            </h3>
            <p className="text-xs text-stone-600">
              Keterangan wajib diisi untuk status Izin, Sakit, dan TL.
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ALL_ATTENDANCE_STATUSES.map((status) => (
              <div
                key={status}
                className="border-cream-border bg-paper rounded-xl border px-3 py-2"
              >
                <dt className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${STATUS_DOT[status]}`}
                  />
                  {ATTENDANCE_SHORT_LABELS[status]}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-stone-900 tabular-nums">
                  {counts[status]}
                </dd>
              </div>
            ))}
          </dl>

          <div className="border-cream-border bg-cream-sand/50 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2">
            <span className="text-xs font-semibold text-stone-700 tabular-nums">
              {selected.size > 0
                ? `${selected.size} pegawai dipilih — ubah massal:`
                : 'Centang pegawai untuk ubah status massal'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {BULK_ATTENDANCE_STATUSES.map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!selected.size}
                  onClick={() => onApplyBulkStatus(status)}
                  className="border-cream-border bg-cream-surface h-8 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
                >
                  {ATTENDANCE_SHORT_LABELS[status]}
                </Button>
              ))}
            </div>
          </div>

          <div
            role="region"
            aria-label="Gulir tabel presensi pegawai"
            tabIndex={0}
            className={`border-cream-border overflow-x-auto rounded-xl border ${focusRing}`}
          >
            <table
              aria-labelledby="apel-attendance-heading"
              className="w-full min-w-136 text-left text-xs"
            >
              <thead className="bg-cream-sand text-muted-foreground tracking-wide uppercase">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2.5">
                    <Checkbox
                      aria-label="Pilih semua pegawai"
                      checked={allSelected ? true : mixed ? 'indeterminate' : false}
                      onCheckedChange={(checked) => onToggleAll(checked === true)}
                    />
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Pegawai
                  </th>
                  <th scope="col" className="w-48 px-3 py-2.5">
                    Status Kehadiran
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Keterangan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-cream-border bg-cream-surface divide-y">
                {rows.map((row) => {
                  const employee = DEMO_EMPLOYEE_BY_ID.get(row.id);
                  const employeeName = employee?.name ?? row.id;
                  const error = attemptedSave ? attendanceError(row) : '';
                  const errorId = `${row.id}-error`;
                  const requiresReason = row.status !== 'present' && row.status !== 'unset';

                  return (
                    <tr key={row.id} className="align-top">
                      <td className="px-3 py-3">
                        <Checkbox
                          aria-label={`Pilih ${employeeName}`}
                          className="mt-1"
                          checked={selected.has(row.id)}
                          onCheckedChange={(checked) => onToggleRow(row.id, checked === true)}
                        />
                      </td>
                      <th scope="row" className="px-3 py-3 font-normal">
                        <span className="block font-bold text-stone-900">{employeeName}</span>
                        {employee ? (
                          <span className="text-muted-foreground block text-xs">
                            {employee.unit}
                          </span>
                        ) : null}
                      </th>
                      <td className="px-3 py-2.5">
                        <Select
                          value={row.status}
                          onValueChange={(value) => {
                            const status = ALL_ATTENDANCE_STATUSES.find((item) => item === value);
                            if (status) onUpdateRow({ ...row, status });
                          }}
                        >
                          <SelectTrigger
                            aria-label={`Status ${employeeName}`}
                            aria-invalid={Boolean(error && row.status === 'unset')}
                            aria-describedby={error && row.status === 'unset' ? errorId : undefined}
                            className="border-cream-border bg-background text-stone-900"
                          >
                            <SelectValue placeholder="Pilih status">
                              {ATTENDANCE_LABELS[row.status]}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent className="border-cream-border bg-cream-surface">
                            {ALL_ATTENDANCE_STATUSES.map((status) => (
                              <SelectItem
                                key={status}
                                value={status}
                                className="focus:bg-cream-hover text-stone-900"
                              >
                                {ATTENDANCE_LABELS[status]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {error && row.status === 'unset' ? (
                          <p
                            id={errorId}
                            role="alert"
                            className="text-destructive mt-1 text-xs font-medium"
                          >
                            {error}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          aria-label={`Keterangan ${employeeName}`}
                          className="border-cream-border h-9 rounded-lg px-2.5 text-xs aria-invalid:border-rose-500 aria-invalid:focus-visible:ring-rose-500"
                          placeholder={
                            requiresReason ? 'Wajib diisi untuk status ini...' : 'Opsional'
                          }
                          value={row.reason ?? ''}
                          aria-required={requiresReason}
                          aria-invalid={Boolean(error && row.status !== 'unset')}
                          aria-describedby={error && row.status !== 'unset' ? errorId : undefined}
                          onChange={(event) => onUpdateRow({ ...row, reason: event.target.value })}
                        />
                        {error && row.status !== 'unset' ? (
                          <p
                            id={errorId}
                            role="alert"
                            className="text-destructive mt-1 text-xs font-medium"
                          >
                            {error}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="border-cream-border bg-paper/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 sm:px-6">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="border-cream-border rounded-xl whitespace-nowrap"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali
        </Button>
        <Button
          type="submit"
          className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
        >
          <Check aria-hidden="true" className="size-4" />
          Simpan Kegiatan Apel
        </Button>
      </div>
    </form>
  );
}

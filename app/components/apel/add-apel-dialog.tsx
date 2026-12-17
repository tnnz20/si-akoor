import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, SubmitEvent } from 'react';

import {
  apelSnapshot,
  applyBulkStatus,
  attendanceError,
  attendanceSummary,
  audioError,
  formatApelDate,
  formatApelWeekday,
  formatFileSize,
  transcriptError,
} from '@/lib/apel';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import type { AddApelStep, ApelActivity, AttendanceRow, ProcessPhase } from '@/types/apel';

import {
  ALL_ATTENDANCE_STATUSES,
  ATTENDANCE_LABELS,
  ATTENDANCE_SHORT_LABELS,
  BULK_ATTENDANCE_STATUSES,
  DEMO_EMPLOYEES,
  EXAMPLE_TRANSCRIPT,
  PROCESS_LABELS,
} from '@/constants/apel';

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  FileAudio,
  Loader2,
  RotateCcw,
  Upload,
  Users,
} from 'lucide-react';

const STEPS: readonly { id: AddApelStep; label: string; number: number }[] = [
  { id: 'date', label: 'Tanggal', number: 1 },
  { id: 'audio', label: 'Rekaman Audio', number: 2 },
  { id: 'employees', label: 'Daftar Pegawai', number: 3 },
];

const STEP_COPY: Record<AddApelStep, { title: string; description: string }> = {
  date: {
    title: 'Pilih Tanggal Kegiatan Apel',
    description: 'Langkah 1 dari 3 — Tentukan tanggal pelaksanaan apel terlebih dahulu.',
  },
  audio: {
    title: 'Upload Rekaman Apel',
    description: 'Langkah 2 dari 3 — Unggah rekaman audio (.wav atau .mp3) lalu tinjau transkrip.',
  },
  employees: {
    title: 'Presensi Daftar Pegawai',
    description: 'Langkah 3 dari 3 — Lengkapi status kehadiran seluruh pegawai sebelum menyimpan.',
  },
};

const DIALOG_WIDTH: Record<AddApelStep, string> = {
  date: 'sm:max-w-md',
  audio: 'sm:max-w-xl',
  employees: 'sm:max-w-3xl',
};

const STATUS_DOT: Record<keyof typeof ATTENDANCE_LABELS, string> = {
  present: 'bg-emerald-600',
  excused: 'bg-amber-500',
  sick: 'bg-rose-500',
  duty: 'bg-sky-600',
  unset: 'bg-stone-400',
};

const focusRing =
  'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2';

export interface AddApelWizardContentProps {
  existingDates: ReadonlySet<string>;
  onCancel: () => void;
  onSave: (activity: ApelActivity) => void;
  onStepChange?: (step: AddApelStep) => void;
  initialStep?: AddApelStep;
  initialDate?: string;
}

export function AddApelWizardContent({
  existingDates,
  onCancel,
  onSave,
  onStepChange,
  initialStep = 'date',
  initialDate = '',
}: AddApelWizardContentProps) {
  const [step, setStep] = useState<AddApelStep>(initialStep);
  const [date, setDate] = useState(initialDate);
  const [dateError, setDateError] = useState('');

  const [audio, setAudio] = useState<{ name: string; size: number } | null>(null);
  const [fileError, setFileError] = useState('');
  const [phase, setPhase] = useState<ProcessPhase>('idle');
  const [failNext, setFailNext] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [attemptedAudioNext, setAttemptedAudioNext] = useState(false);

  const [rows, setRows] = useState<AttendanceRow[]>(() =>
    DEMO_EMPLOYEES.map(({ id }) => ({ id, status: 'unset' }))
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [attemptedSave, setAttemptedSave] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function goToStep(next: AddApelStep) {
    setStep(next);
    onStepChange?.(next);
  }

  const activeStepIndex = STEPS.findIndex((item) => item.id === step);

  function handleDateSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = date.trim();
    if (!trimmed) {
      setDateError('Pilih tanggal kegiatan apel.');
      return;
    }
    if (existingDates.has(trimmed)) {
      setDateError('Kegiatan apel untuk tanggal ini sudah terdaftar.');
      return;
    }
    setDateError('');
    goToStep('audio');
  }

  function startProcessing(shouldFail: boolean) {
    clearTimeout(timerRef.current);
    setTranscript('');
    setPhase('processing');
    setFailNext(false);
    timerRef.current = setTimeout(() => {
      setPhase(shouldFail ? 'failed' : 'done');
      if (!shouldFail) setTranscript(EXAMPLE_TRANSCRIPT);
    }, 800);
  }

  function handleSelectAudio(event: ChangeEvent<HTMLInputElement>) {
    clearTimeout(timerRef.current);
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    const error = file ? audioError(file) : '';
    setFileError(error);
    setAttemptedAudioNext(false);

    if (!file || error) {
      setAudio(null);
      setTranscript('');
      setPhase('idle');
      return;
    }

    setAudio({ name: file.name, size: file.size });
    startProcessing(failNext);
  }

  function handleAudioSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedAudioNext(true);
    if (!audio) {
      setFileError('Unggah berkas audio WAV atau MP3 terlebih dahulu.');
      return;
    }
    if (transcriptError(phase, transcript)) return;
    goToStep('employees');
  }

  function updateRow(next: AttendanceRow) {
    setRows((current) => current.map((row) => (row.id === next.id ? next : row)));
  }

  function handleFinalSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedSave(true);
    if (rows.some(attendanceError)) return;

    const snapshot = apelSnapshot(transcript, rows);
    onSave({
      id: `apel-${date}-${Date.now()}`,
      date,
      audioName: audio?.name ?? `rekaman-apel-${date}.mp3`,
      audioSize: audio?.size ?? 0,
      transcript: snapshot.transcript,
      attendance: snapshot.attendance,
    });
  }

  const allSelected = selected.size === rows.length && rows.length > 0;
  const mixed = selected.size > 0 && !allSelected;
  const counts = attendanceSummary(rows);
  const textError = attemptedAudioNext ? transcriptError(phase, transcript) : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-cream-border bg-cream-canvas/50 shrink-0 border-b px-5 py-3 sm:px-6">
        <ol aria-label="Tahap tambah kegiatan apel" className="flex items-center gap-2">
          {STEPS.map((item, index) => {
            const isActive = index === activeStepIndex;
            const isCompleted = index < activeStepIndex;
            return (
              <li
                key={item.id}
                aria-current={isActive ? 'step' : undefined}
                className="flex min-w-0 flex-1 items-center gap-2"
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors ${
                    isCompleted
                      ? 'bg-emerald-700 text-white'
                      : isActive
                        ? 'bg-stone-900 text-white'
                        : 'bg-cream-sand text-stone-500'
                  }`}
                >
                  {isCompleted ? <Check aria-hidden="true" className="size-3.5" /> : item.number}
                </span>
                <span
                  className={`truncate text-xs font-semibold ${
                    isActive
                      ? 'text-stone-900'
                      : isCompleted
                        ? 'text-emerald-900'
                        : 'text-stone-500'
                  }`}
                >
                  {item.label}
                </span>
                {index < STEPS.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className={`hidden h-px flex-1 sm:block ${
                      isCompleted ? 'bg-emerald-600/50' : 'bg-cream-border'
                    }`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      {step === 'date' ? (
        <form onSubmit={handleDateSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="space-y-2">
              <label
                htmlFor="apel-date"
                className="flex items-center gap-1.5 text-sm font-semibold text-stone-900"
              >
                <CalendarDays aria-hidden="true" className="size-4 text-emerald-700" />
                Tanggal apel
              </label>
              <Input
                id="apel-date"
                name="date"
                type="date"
                required
                value={date}
                aria-invalid={Boolean(dateError)}
                aria-describedby={dateError ? 'apel-date-error' : 'apel-date-help'}
                className="border-cream-border bg-background h-11 rounded-xl"
                onChange={(event) => {
                  setDate(event.currentTarget.value);
                  if (dateError) setDateError('');
                }}
              />
              {dateError ? (
                <p
                  id="apel-date-error"
                  role="alert"
                  className="text-destructive flex items-center gap-1.5 text-xs font-medium"
                >
                  <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                  {dateError}
                </p>
              ) : (
                <p id="apel-date-help" className="text-xs text-stone-600">
                  Setelah memilih tanggal, Anda akan diarahkan untuk mengunggah rekaman WAV atau MP3
                  lalu mengisi daftar presensi pegawai.
                </p>
              )}
            </div>
          </div>

          <div className="border-cream-border bg-cream-canvas/70 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              className="border-cream-border rounded-xl whitespace-nowrap"
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
            >
              Lanjut ke Upload Audio
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </form>
      ) : null}

      {step === 'audio' ? (
        <form onSubmit={handleAudioSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="border-cream-border bg-cream-sand/60 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
              <span className="font-medium text-stone-600">Tanggal terpilih:</span>
              <time dateTime={date} className="font-bold text-stone-900">
                {formatApelWeekday(date)}, {formatApelDate(date)}
              </time>
            </div>

            <section aria-labelledby="apel-audio-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 id="apel-audio-heading" className="text-sm font-bold text-stone-900">
                  Berkas rekaman audio (.wav atau .mp3)
                </h3>
                <span className="bg-cream-sand rounded-full px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                  {PROCESS_LABELS[phase]}
                </span>
              </div>

              <div className="border-cream-border bg-cream-canvas hover:bg-cream-hover/60 rounded-2xl border-2 border-dashed p-4 transition-colors">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"
                  >
                    <Upload className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <label
                      htmlFor="apel-audio"
                      className="block text-sm font-semibold text-stone-900"
                    >
                      Pilih berkas rekaman apel
                    </label>
                    <p className="text-xs text-stone-600">
                      Mendukung format WAV atau MP3. File diproses secara simulasi di perangkat ini.
                    </p>
                    <Input
                      id="apel-audio"
                      type="file"
                      accept=".wav,.mp3"
                      onChange={handleSelectAudio}
                      aria-invalid={Boolean(fileError)}
                      aria-describedby={fileError ? 'apel-file-error' : undefined}
                      className="border-cream-border bg-cream-surface h-10 cursor-pointer rounded-xl py-1.5 text-xs file:mr-3 file:rounded-lg file:bg-stone-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                    />
                  </div>
                </div>

                {audio ? (
                  <div
                    role="status"
                    className="border-cream-border bg-cream-surface mt-3 flex flex-wrap items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs"
                  >
                    <FileAudio aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
                    <span className="min-w-0 flex-1 font-semibold wrap-anywhere text-stone-900">
                      {audio.name}
                    </span>
                    <span className="text-stone-500 tabular-nums">
                      {formatFileSize(audio.size)}
                    </span>
                    {phase === 'processing' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
                        <Loader2 aria-hidden="true" className="size-3 animate-spin" />
                        Memproses
                      </span>
                    ) : phase === 'done' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900">
                        <Check aria-hidden="true" className="size-3" />
                        Selesai
                      </span>
                    ) : phase === 'failed' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startProcessing(false)}
                        className="h-7 rounded-lg px-2.5 text-xs whitespace-nowrap"
                      >
                        <RotateCcw aria-hidden="true" className="size-3" />
                        Coba lagi
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <p role="status" className="mt-2.5 text-xs text-stone-500">
                    {PROCESS_LABELS[phase]}
                  </p>
                )}

                {fileError ? (
                  <p
                    id="apel-file-error"
                    role="alert"
                    className="text-destructive mt-2.5 flex items-center gap-1.5 text-xs font-medium"
                  >
                    <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                    {fileError}
                  </p>
                ) : null}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
                <input
                  type="checkbox"
                  className={`size-4 rounded border-stone-300 ${focusRing}`}
                  checked={failNext}
                  onChange={(event) => setFailNext(event.target.checked)}
                />
                Simulasikan kegagalan pada pemilihan file berikutnya (demo)
              </label>
            </section>

            <div className="space-y-2">
              <label
                htmlFor="apel-transcript"
                className="block text-sm font-semibold text-stone-900"
              >
                Contoh transkrip rekaman
              </label>
              <p id="apel-transcript-help" className="text-xs text-stone-600">
                Teks contoh ini bukan hasil membaca audio asli. Berkas tidak dikirim ke server.
              </p>
              <textarea
                id="apel-transcript"
                rows={4}
                value={transcript}
                disabled={phase !== 'done'}
                placeholder="Unggah berkas audio untuk menampilkan dan mengedit contoh transkrip..."
                className={`border-cream-border bg-background w-full rounded-xl border p-3 text-sm text-stone-900 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
                aria-invalid={Boolean(textError)}
                aria-describedby={`apel-transcript-help${textError ? ' apel-transcript-error' : ''}`}
                onChange={(event) => setTranscript(event.target.value)}
              />
              {textError ? (
                <p
                  id="apel-transcript-error"
                  role="alert"
                  className="text-destructive flex items-center gap-1.5 text-xs font-medium"
                >
                  <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                  {textError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="border-cream-border bg-cream-canvas/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => goToStep('date')}
              className="border-cream-border rounded-xl whitespace-nowrap"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Kembali
            </Button>
            <Button
              type="submit"
              disabled={phase === 'processing'}
              className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
            >
              Lanjut ke Daftar Pegawai
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </form>
      ) : null}

      {step === 'employees' ? (
        <form onSubmit={handleFinalSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="border-cream-border bg-cream-sand/60 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-stone-900">
                <CalendarDays aria-hidden="true" className="size-3.5 text-emerald-800" />
                <time dateTime={date}>{formatApelDate(date)}</time>
              </span>
              {audio ? (
                <span className="inline-flex min-w-0 items-center gap-1.5 text-stone-700">
                  <FileAudio aria-hidden="true" className="size-3.5 shrink-0 text-emerald-800" />
                  <span className="truncate font-medium">{audio.name}</span>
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
                    className="border-cream-border bg-cream-canvas rounded-xl border px-3 py-2"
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

              <div
                className="border-cream-border bg-cream-canvas flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2"
                role="group"
                aria-label="Ubah status pegawai terpilih"
              >
                <span className="text-xs font-semibold text-stone-700 tabular-nums" role="status">
                  {selected.size} dipilih
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BULK_ATTENDANCE_STATUSES.map((status) => (
                    <Button
                      key={status}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!selected.size}
                      onClick={() =>
                        setRows((current) => applyBulkStatus(current, selected, status))
                      }
                      className="border-cream-border bg-cream-surface h-8 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
                    >
                      {ATTENDANCE_SHORT_LABELS[status]}
                    </Button>
                  ))}
                </div>
              </div>

              <div
                role="region"
                aria-labelledby="apel-attendance-heading"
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
                        <input
                          type="checkbox"
                          aria-label="Pilih semua pegawai"
                          className={`size-4 rounded border-stone-300 ${focusRing}`}
                          checked={allSelected}
                          ref={(input) => {
                            if (input) input.indeterminate = mixed;
                          }}
                          onChange={(event) =>
                            setSelected(
                              new Set(event.target.checked ? rows.map(({ id }) => id) : [])
                            )
                          }
                        />
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Pegawai
                      </th>
                      <th scope="col" className="w-44 px-3 py-2.5">
                        Status Kehadiran
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Keterangan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-cream-border bg-cream-surface divide-y">
                    {rows.map((row, index) => {
                      const employee = DEMO_EMPLOYEES[index];
                      const error = attemptedSave ? attendanceError(row) : '';
                      const errorId = `${row.id}-error`;
                      const requiresReason = row.status !== 'present' && row.status !== 'unset';

                      return (
                        <tr key={row.id} className="align-top">
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Pilih ${employee.name}`}
                              className={`mt-1 size-4 rounded border-stone-300 ${focusRing}`}
                              checked={selected.has(row.id)}
                              onChange={(event) => {
                                const checked = event.target.checked;
                                setSelected((current) => {
                                  const next = new Set(current);
                                  if (checked) next.add(row.id);
                                  else next.delete(row.id);
                                  return next;
                                });
                              }}
                            />
                          </td>
                          <th scope="row" className="px-3 py-3 font-normal">
                            <span className="block font-bold text-stone-900">{employee.name}</span>
                            <span className="text-muted-foreground block text-xs">
                              {employee.unit}
                            </span>
                          </th>
                          <td className="px-3 py-2.5">
                            <select
                              aria-label={`Status ${employee.name}`}
                              className={`border-cream-border bg-background h-9 w-full rounded-lg border px-2.5 text-xs font-medium text-stone-900 ${focusRing}`}
                              value={row.status}
                              aria-invalid={Boolean(error && row.status === 'unset')}
                              aria-describedby={
                                error && row.status === 'unset' ? errorId : undefined
                              }
                              onChange={(event) => {
                                const status = ALL_ATTENDANCE_STATUSES.find(
                                  (item) => item === event.target.value
                                );
                                if (status) updateRow({ ...row, status });
                              }}
                            >
                              {ALL_ATTENDANCE_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {ATTENDANCE_LABELS[status]}
                                </option>
                              ))}
                            </select>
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
                              aria-label={`Keterangan ${employee.name}`}
                              className="border-cream-border h-9 rounded-lg px-2.5 text-xs"
                              placeholder={
                                requiresReason ? 'Wajib diisi untuk status ini...' : 'Opsional'
                              }
                              value={row.reason ?? ''}
                              aria-required={requiresReason}
                              aria-invalid={Boolean(error && row.status !== 'unset')}
                              aria-describedby={
                                error && row.status !== 'unset' ? errorId : undefined
                              }
                              onChange={(event) =>
                                updateRow({ ...row, reason: event.target.value })
                              }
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

          <div className="border-cream-border bg-cream-canvas/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => goToStep('audio')}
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
      ) : null}
    </div>
  );
}

interface AddApelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingDates: ReadonlySet<string>;
  onSave: (activity: ApelActivity) => void;
}

export function AddApelDialog({ open, onOpenChange, existingDates, onSave }: AddApelDialogProps) {
  const [step, setStep] = useState<AddApelStep>('date');

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setStep('date');
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={`border-cream-border bg-cream-surface flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 transition-[max-width] duration-200 ${DIALOG_WIDTH[step]}`}
      >
        <div className="border-cream-border shrink-0 border-b px-5 pt-5 pr-12 pb-4 sm:px-6 sm:pr-12">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-extrabold tracking-tight text-stone-900">
              {STEP_COPY[step].title}
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-600 sm:text-sm">
              {STEP_COPY[step].description}
            </DialogDescription>
          </DialogHeader>
        </div>

        {open ? (
          <AddApelWizardContent
            existingDates={existingDates}
            onStepChange={setStep}
            onCancel={() => handleOpenChange(false)}
            onSave={(activity) => {
              onSave(activity);
              handleOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

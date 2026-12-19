import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, SubmitEvent } from 'react';

import { createApelDateSchema } from '@/schema/apel';

import {
  apelSnapshot,
  applyBulkStatus,
  attendanceError,
  audioError,
  transcriptError,
} from '@/lib/apel';

import { AudioStepForm } from '@/components/apel/audio-step-form';
import { DateStepForm } from '@/components/apel/date-step-form';
import { EmployeesStepForm } from '@/components/apel/employees-step-form';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import type {
  AddApelStep,
  ApelActivity,
  AttendanceRow,
  BulkAttendanceStatus,
  ProcessPhase,
} from '@/types/apel';

import { DEMO_EMPLOYEES, EXAMPLE_TRANSCRIPT } from '@/constants/apel';

import { Check } from 'lucide-react';

const STEPS: readonly { id: AddApelStep; label: string; shortLabel: string; number: number }[] = [
  { id: 'date', label: 'Tanggal', shortLabel: 'Tanggal', number: 1 },
  { id: 'audio', label: 'Rekaman Audio', shortLabel: 'Audio', number: 2 },
  { id: 'employees', label: 'Daftar Pegawai', shortLabel: 'Pegawai', number: 3 },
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
    const result = createApelDateSchema(existingDates).safeParse(date);
    if (!result.success) {
      setDateError(result.error.issues[0]?.message ?? 'Tanggal tidak valid.');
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
    setAttemptedSave(false);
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
    setAttemptedSave(false);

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
    if (!audio) {
      setFileError('Unggah berkas audio WAV atau MP3 terlebih dahulu.');
      return;
    }
    setAttemptedAudioNext(true);
    if (transcriptError(phase, transcript)) return;
    goToStep('employees');
  }

  function handleUpdateRow(next: AttendanceRow) {
    setRows((current) => current.map((row) => (row.id === next.id ? next : row)));
  }

  function handleToggleAll(checked: boolean) {
    setSelected(new Set(checked ? rows.map(({ id }) => id) : []));
  }

  function handleToggleRow(rowId: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(rowId);
      else next.delete(rowId);
      return next;
    });
  }

  function handleApplyBulkStatus(status: BulkAttendanceStatus) {
    setRows((current) => applyBulkStatus(current, selected, status));
  }

  function handleFinalSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!audio) {
      setFileError('Unggah berkas audio WAV atau MP3 terlebih dahulu.');
      goToStep('audio');
      return;
    }
    setAttemptedSave(true);
    if (rows.some(attendanceError)) return;

    const snapshot = apelSnapshot(transcript, rows);
    onSave({
      id: `apel-${date}-${Date.now()}`,
      date,
      audioName: audio.name,
      audioSize: audio.size,
      transcript: snapshot.transcript,
      attendance: snapshot.attendance,
    });
  }

  const textError = attemptedAudioNext ? transcriptError(phase, transcript) : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-cream-border bg-paper/50 shrink-0 border-b px-5 py-3 sm:px-6">
        <ol aria-label="Tahap tambah kegiatan apel" className="flex items-center gap-1.5 sm:gap-2">
          {STEPS.map((item, index) => {
            const isActive = index === activeStepIndex;
            const isCompleted = index < activeStepIndex;
            return (
              <li
                key={item.id}
                aria-current={isActive ? 'step' : undefined}
                className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2"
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
                  className={`text-xs font-semibold whitespace-nowrap ${
                    isActive
                      ? 'text-stone-900'
                      : isCompleted
                        ? 'text-emerald-900'
                        : 'text-stone-500'
                  }`}
                >
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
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
        <DateStepForm
          date={date}
          dateError={dateError}
          onDateChange={(value) => {
            setDate(value);
            if (dateError) setDateError('');
          }}
          onCancel={onCancel}
          onSubmit={handleDateSubmit}
        />
      ) : null}

      {step === 'audio' ? (
        <AudioStepForm
          date={date}
          audio={audio}
          fileError={fileError}
          phase={phase}
          failNext={failNext}
          transcript={transcript}
          textError={textError}
          onSelectAudio={handleSelectAudio}
          onRetry={() => startProcessing(false)}
          onFailNextChange={setFailNext}
          onTranscriptChange={setTranscript}
          onBack={() => goToStep('date')}
          onSubmit={handleAudioSubmit}
        />
      ) : null}

      {step === 'employees' ? (
        <EmployeesStepForm
          date={date}
          audioName={audio?.name ?? null}
          rows={rows}
          selected={selected}
          attemptedSave={attemptedSave}
          onToggleAll={handleToggleAll}
          onToggleRow={handleToggleRow}
          onApplyBulkStatus={handleApplyBulkStatus}
          onUpdateRow={handleUpdateRow}
          onBack={() => goToStep('audio')}
          onSubmit={handleFinalSubmit}
        />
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
        className={`border-cream-border bg-cream-surface dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-2xl p-0 transition-[max-width] duration-200 sm:w-full ${DIALOG_WIDTH[step]}`}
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

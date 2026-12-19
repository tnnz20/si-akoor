import type { ChangeEvent, SubmitEvent } from 'react';

import { formatApelDate, formatApelWeekday, formatFileSize } from '@/lib/apel';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import type { ProcessPhase } from '@/types/apel';

import { PROCESS_LABELS } from '@/constants/apel';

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
} from 'lucide-react';

interface AudioStepFormProps {
  date: string;
  audio: { name: string; size: number } | null;
  fileError: string;
  phase: ProcessPhase;
  failNext: boolean;
  transcript: string;
  textError: string;
  onSelectAudio: (event: ChangeEvent<HTMLInputElement>) => void;
  onRetry: () => void;
  onFailNextChange: (checked: boolean) => void;
  onTranscriptChange: (value: string) => void;
  onBack: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

export function AudioStepForm({
  date,
  audio,
  fileError,
  phase,
  failNext,
  transcript,
  textError,
  onSelectAudio,
  onRetry,
  onFailNextChange,
  onTranscriptChange,
  onBack,
  onSubmit,
}: AudioStepFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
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

          <div className="border-cream-border bg-paper hover:bg-cream-hover/60 rounded-2xl border-2 border-dashed p-4 transition-colors">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"
              >
                <Upload className="size-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="apel-audio" className="block text-sm font-semibold text-stone-900">
                  Pilih berkas rekaman apel
                </Label>
                <p className="text-xs text-stone-600">
                  Mendukung format WAV atau MP3. File diproses secara simulasi di perangkat ini.
                </p>
                <Input
                  id="apel-audio"
                  type="file"
                  accept=".wav,.mp3"
                  onChange={onSelectAudio}
                  aria-invalid={Boolean(fileError)}
                  aria-describedby={fileError ? 'apel-file-error' : undefined}
                  className="border-cream-border bg-cream-surface h-10 cursor-pointer rounded-xl py-1.5 text-xs file:mr-3 file:rounded-lg file:bg-stone-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white aria-invalid:border-rose-500 aria-invalid:focus-visible:ring-rose-500"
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
                <span className="text-stone-500 tabular-nums">{formatFileSize(audio.size)}</span>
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
                    onClick={onRetry}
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

          <div className="flex items-center gap-2">
            <Checkbox
              id="apel-fail-next"
              checked={failNext}
              onCheckedChange={(checked) => onFailNextChange(checked === true)}
            />
            <Label
              htmlFor="apel-fail-next"
              className="cursor-pointer text-xs font-normal text-stone-600"
            >
              Simulasikan kegagalan pada pemilihan file berikutnya (demo)
            </Label>
          </div>
        </section>

        <div className="space-y-2">
          <Label htmlFor="apel-transcript" className="block text-sm font-semibold text-stone-900">
            Contoh transkrip rekaman
          </Label>
          <p id="apel-transcript-help" className="text-xs text-stone-600">
            Teks contoh ini bukan hasil membaca audio asli. Berkas tidak dikirim ke server.
          </p>
          <textarea
            id="apel-transcript"
            rows={4}
            value={transcript}
            disabled={phase !== 'done'}
            placeholder="Unggah berkas audio untuk menampilkan dan mengedit contoh transkrip..."
            className="border-cream-border bg-background focus-visible:outline-ring w-full rounded-xl border p-3 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-rose-500 aria-invalid:focus-visible:outline-rose-500"
            aria-invalid={Boolean(textError)}
            aria-describedby={`apel-transcript-help${textError ? ' apel-transcript-error' : ''}`}
            onChange={(event) => onTranscriptChange(event.target.value)}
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
          disabled={phase === 'processing'}
          className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
        >
          Lanjut ke Daftar Pegawai
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </form>
  );
}

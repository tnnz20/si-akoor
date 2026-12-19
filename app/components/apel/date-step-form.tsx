import type { SubmitEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { AlertCircle, ArrowRight, CalendarDays } from 'lucide-react';

interface DateStepFormProps {
  date: string;
  dateError: string;
  onDateChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

export function DateStepForm({
  date,
  dateError,
  onDateChange,
  onCancel,
  onSubmit,
}: DateStepFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
        <div className="space-y-2">
          <Label
            htmlFor="apel-date"
            className="flex items-center gap-1.5 text-sm font-semibold text-stone-900"
          >
            <CalendarDays aria-hidden="true" className="size-4 text-emerald-700" />
            Tanggal apel
          </Label>
          <Input
            id="apel-date"
            name="date"
            type="date"
            required
            value={date}
            aria-invalid={Boolean(dateError)}
            aria-describedby={dateError ? 'apel-date-error' : 'apel-date-help'}
            className="border-cream-border bg-background h-11 rounded-xl aria-invalid:border-rose-500 aria-invalid:focus-visible:ring-rose-500"
            onChange={(event) => onDateChange(event.currentTarget.value)}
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

      <div className="border-cream-border bg-paper/70 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5 sm:px-6">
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
  );
}

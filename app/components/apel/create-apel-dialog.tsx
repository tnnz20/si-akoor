import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { createApelSessionSchema, extractApelFieldErrors } from '@/schema/apel';
import { useFetcher, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { getTodayWitaIsoDate } from '@/lib/apel';

import { FIELD_ERROR_CLASS, INPUT_ERROR_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import type { ApelActionData, ApelFieldErrors } from '@/types/apel';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import { CalendarPlus, Loader2 } from 'lucide-react';

interface CreateApelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateApelDialog({ open, onOpenChange }: CreateApelDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-rule bg-paper-card rounded-3xl sm:max-w-md">
        {open ? <CreateApelForm onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function CreateApelForm({ onClose }: { onClose: () => void }) {
  const fetcher = useFetcher<ApelActionData>();
  const navigate = useNavigate();
  const prevStateRef = useRef(fetcher.state);

  const [title, setTitle] = useState('');
  const [apelDate, setApelDate] = useState(() => getTodayWitaIsoDate());
  const [localErrors, setLocalErrors] = useState<ApelFieldErrors>({});

  const isPending = fetcher.state !== 'idle';
  const serverErrors =
    fetcher.data && !fetcher.data.ok && fetcher.data.intent === 'create-session'
      ? (fetcher.data.fieldErrors ?? {})
      : {};
  const fieldErrors = { ...serverErrors, ...localErrors };

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== 'create-session') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onClose();
        if (fetcher.data.sessionId) {
          void navigate(`${DASHBOARD_LINKS.apel.href}/${fetcher.data.sessionId}`);
        }
      } else {
        toast.error('Gagal membuat kegiatan apel', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, navigate, onClose]);

  function clearError(field: string) {
    setLocalErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createApelSessionSchema.safeParse({ title, apelDate });
    if (!parsed.success) {
      setLocalErrors(extractApelFieldErrors(parsed.error));
      toast.error('Periksa kembali isian formulir apel.');
      return;
    }

    setLocalErrors({});
    const formData = new FormData();
    formData.set('intent', 'create-session');
    formData.set('title', parsed.data.title);
    formData.set('apelDate', parsed.data.apelDate);
    void fetcher.submit(formData, { method: 'post', action: DASHBOARD_LINKS.apel.href });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-900">
          <span
            aria-hidden="true"
            className="bg-accent-amber/25 grid size-8 place-items-center rounded-xl text-neutral-900"
          >
            <CalendarPlus className="size-4" />
          </span>
          Tambah Kegiatan Apel
        </DialogTitle>
        <DialogDescription className="text-muted-foreground text-xs">
          Isi judul dan tanggal apel. Sesi baru dibuat dalam status Draf agar presensi dan audio
          dapat dilengkapi terlebih dahulu.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5">
        <div>
          <Label htmlFor="create-apel-title" className="text-xs font-semibold text-neutral-800">
            Judul Apel
          </Label>
          <Input
            id="create-apel-title"
            name="title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('title');
            }}
            placeholder="Contoh: Apel Pagi Senin, Apel KORPRI"
            aria-invalid={fieldErrors.title ? 'true' : undefined}
            aria-describedby={fieldErrors.title ? 'create-apel-title-error' : undefined}
            className={`border-rule bg-paper mt-1.5 rounded-xl text-sm ${
              fieldErrors.title ? INPUT_ERROR_CLASS : ''
            }`}
          />
          {fieldErrors.title ? (
            <p id="create-apel-title-error" role="alert" className={FIELD_ERROR_CLASS}>
              {fieldErrors.title}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="create-apel-date" className="text-xs font-semibold text-neutral-800">
            Tanggal Apel
          </Label>
          <Input
            id="create-apel-date"
            name="apelDate"
            type="date"
            value={apelDate}
            onChange={(event) => {
              setApelDate(event.target.value);
              clearError('apelDate');
            }}
            aria-invalid={fieldErrors.apelDate ? 'true' : undefined}
            aria-describedby={fieldErrors.apelDate ? 'create-apel-date-error' : undefined}
            className={`border-rule bg-paper mt-1.5 rounded-xl text-sm ${
              fieldErrors.apelDate ? INPUT_ERROR_CLASS : ''
            }`}
          />
          {fieldErrors.apelDate ? (
            <p id="create-apel-date-error" role="alert" className={FIELD_ERROR_CLASS}>
              {fieldErrors.apelDate}
            </p>
          ) : null}
        </div>
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onClose}
          className="border-rule rounded-xl text-xs font-semibold"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
        >
          {isPending ? (
            <>
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              Menyimpan...
            </>
          ) : (
            'Buat Kegiatan Apel'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

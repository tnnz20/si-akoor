import { type SubmitEvent, useCallback, useEffect, useState } from 'react';

import { editApelSessionSchema, extractApelFieldErrors } from '@/schema/apel';
import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import { formatEpochMsToWitaIsoDate } from '@/lib/apel';

import { useApelActionFeedback } from '@/components/apel/use-apel-action-feedback';
import { FIELD_ERROR_CLASS, INPUT_ERROR_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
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

import type { ApelActionData, ApelFieldErrors, ApelSessionTarget } from '@/types/apel';

import { Loader2, Pencil } from 'lucide-react';

interface EditApelDialogProps {
  session: ApelSessionTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
}

export function EditApelDialog({ session, open, onOpenChange, actionUrl }: EditApelDialogProps) {
  const [isPending, setIsPending] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open && session !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="border-rule bg-paper-card rounded-3xl sm:max-w-md">
        {open && session ? (
          <EditApelForm
            key={session.id}
            session={session}
            actionUrl={actionUrl}
            onClose={() => onOpenChange(false)}
            onPendingChange={setIsPending}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EditApelForm({
  session,
  actionUrl,
  onClose,
  onPendingChange,
}: {
  session: ApelSessionTarget;
  actionUrl?: string;
  onClose: () => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const fetcher = useFetcher<ApelActionData>();

  const [title, setTitle] = useState(session.title);
  const [apelDate, setApelDate] = useState(() => formatEpochMsToWitaIsoDate(session.apelDate));
  const [localErrors, setLocalErrors] = useState<ApelFieldErrors>({});
  const [clearedServerFields, setClearedServerFields] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const isPending = fetcher.state !== 'idle';

  useEffect(() => {
    onPendingChange(isPending);
  }, [isPending, onPendingChange]);

  const handleSuccess = useCallback(() => {
    onClose();
  }, [onClose]);

  useApelActionFeedback({
    fetcher,
    intent: 'edit-session',
    errorTitle: 'Gagal memperbarui kegiatan apel',
    onSuccess: handleSuccess,
  });

  const serverErrors =
    hasSubmitted &&
    fetcher.state === 'idle' &&
    fetcher.data &&
    !fetcher.data.ok &&
    fetcher.data.intent === 'edit-session'
      ? (fetcher.data.fieldErrors ?? {})
      : {};

  function getFieldError(field: 'title' | 'apelDate'): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && serverErrors[field]) return serverErrors[field];
    return undefined;
  }

  const titleError = getFieldError('title');
  const apelDateError = getFieldError('apelDate');

  function clearError(field: 'title' | 'apelDate') {
    setLocalErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setClearedServerFields((prev) => {
      if (prev.has(field)) return prev;
      const next = new Set(prev);
      next.add(field);
      return next;
    });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = editApelSessionSchema.safeParse({
      sessionId: session.id,
      title,
      apelDate,
    });
    if (!parsed.success) {
      setLocalErrors(extractApelFieldErrors(parsed.error));
      toast.error('Periksa kembali isian formulir apel.');
      return;
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
    setHasSubmitted(true);
    const formData = new FormData();
    formData.set('intent', 'edit-session');
    formData.set('sessionId', parsed.data.sessionId);
    formData.set('title', parsed.data.title);
    formData.set('apelDate', parsed.data.apelDate);
    void fetcher.submit(
      formData,
      actionUrl ? { method: 'post', action: actionUrl } : { method: 'post' }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-900">
          <span
            aria-hidden="true"
            className="bg-accent-amber/25 grid size-8 place-items-center rounded-xl text-neutral-900"
          >
            <Pencil className="size-4" />
          </span>
          Edit Kegiatan Apel
        </DialogTitle>
        <DialogDescription className="text-muted-foreground text-xs">
          Perbarui judul atau tanggal pelaksanaan kegiatan apel ini.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5">
        <div>
          <Label htmlFor="edit-apel-title" className="text-xs font-semibold text-neutral-800">
            Judul Apel
          </Label>
          <Input
            id="edit-apel-title"
            name="title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('title');
            }}
            aria-invalid={titleError ? 'true' : undefined}
            aria-describedby={titleError ? 'edit-apel-title-error' : undefined}
            className={`border-rule bg-paper mt-1.5 rounded-xl text-sm ${
              titleError ? INPUT_ERROR_CLASS : ''
            }`}
          />
          {titleError ? (
            <p id="edit-apel-title-error" role="alert" className={FIELD_ERROR_CLASS}>
              {titleError}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-apel-date" className="text-xs font-semibold text-neutral-800">
            Tanggal Apel
          </Label>
          <DatePicker
            id="edit-apel-date"
            name="apelDate"
            value={apelDate}
            disabled={isPending}
            onChange={(nextValue) => {
              setApelDate(nextValue);
              clearError('apelDate');
            }}
            placeholder="Pilih tanggal apel"
            aria-invalid={apelDateError ? 'true' : undefined}
            aria-describedby={apelDateError ? 'edit-apel-date-error' : undefined}
            className={`mt-1.5 ${apelDateError ? INPUT_ERROR_CLASS : ''}`}
          />
          {apelDateError ? (
            <p id="edit-apel-date-error" role="alert" className={FIELD_ERROR_CLASS}>
              {apelDateError}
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
            'Simpan Perubahan'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

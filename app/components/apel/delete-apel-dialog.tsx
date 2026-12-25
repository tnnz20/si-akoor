import { useEffect, useRef } from 'react';

import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import { formatApelDate } from '@/lib/apel';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

import type { ApelActionData } from '@/types/apel';

import { Loader2, Trash2 } from 'lucide-react';

export interface DeletableApelSession {
  id: string;
  title: string;
  apelDate: number;
}

interface DeleteApelDialogProps {
  session: DeletableApelSession | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
  onDeleted?: () => void;
}

export function DeleteApelDialog({
  session,
  open,
  onOpenChange,
  actionUrl,
  onDeleted,
}: DeleteApelDialogProps) {
  const fetcher = useFetcher<ApelActionData>();
  const prevStateRef = useRef(fetcher.state);
  const isPending = fetcher.state !== 'idle';

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== 'delete-session') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onOpenChange(false);
        onDeleted?.();
      } else {
        toast.error('Gagal menghapus kegiatan apel', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, onDeleted, onOpenChange]);

  function handleConfirm() {
    if (!session) return;
    const formData = new FormData();
    formData.set('intent', 'delete-session');
    formData.set('sessionId', session.id);
    void fetcher.submit(
      formData,
      actionUrl ? { method: 'post', action: actionUrl } : { method: 'post' }
    );
  }

  return (
    <AlertDialog open={open && session !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent className="border-rule bg-paper-card rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-base font-extrabold text-neutral-900">
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-xl bg-rose-100 text-rose-700"
            >
              <Trash2 className="size-4" />
            </span>
            Hapus Kegiatan Apel?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
            {session ? (
              <>
                Kegiatan <strong className="text-neutral-900">{session.title}</strong> (
                {formatApelDate(session.apelDate)}) beserta seluruh data presensi dan rekaman audio
                yang terunggah akan dihapus secara permanen.
              </>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={isPending}
            className="border-rule rounded-xl text-xs font-semibold"
          >
            Batal
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirm}
            className="rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
          >
            {isPending ? (
              <>
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                Menghapus...
              </>
            ) : (
              'Ya, Hapus'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

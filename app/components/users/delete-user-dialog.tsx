import { useEffect, useRef } from 'react';

import type { UserActionData } from '@/schema/user-management';
import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import type { UserListRow } from '@/lib/users.server';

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

import { Loader2, Trash2 } from 'lucide-react';

interface DeleteUserDialogProps {
  user: UserListRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
  onDeleted?: () => void;
}

export function DeleteUserDialog({
  user,
  open,
  onOpenChange,
  actionUrl,
  onDeleted,
}: DeleteUserDialogProps) {
  const fetcher = useFetcher<UserActionData>();
  const prevStateRef = useRef(fetcher.state);
  const isSubmitting = fetcher.state !== 'idle';

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== 'delete') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onOpenChange(false);
        onDeleted?.();
      } else {
        toast.error('Gagal menghapus pengguna.', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, onOpenChange, onDeleted]);

  function handleConfirm() {
    if (!user) return;
    const formData = new FormData();
    formData.set('intent', 'delete');
    formData.set('userId', user.id);
    void fetcher.submit(formData, { method: 'post', action: actionUrl });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <AlertDialogContent className="border-cream-border bg-cream-surface w-11/12 rounded-2xl p-6 shadow-2xl sm:w-full sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
            <Trash2 aria-hidden="true" className="size-5 text-rose-600" />
            Hapus Pengguna
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-stone-600 sm:text-sm">
            {user ? (
              <>
                Apakah Anda yakin ingin menghapus akun{' '}
                <strong className="text-stone-900">{user.fullName}</strong> (
                <span>@{user.username}</span>)? Akun akan dinonaktifkan secara permanen dari daftar
                aktif dan seluruh sesi login pengguna ini akan diakhiri.
              </>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel
            disabled={isSubmitting}
            className="border-cream-border bg-cream-surface hover:bg-cream-hover rounded-xl text-xs font-semibold text-stone-900 sm:text-sm"
          >
            Batal
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className="rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 sm:text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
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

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

import { KeyRound, Loader2 } from 'lucide-react';

interface ResetPasswordDialogProps {
  user: UserListRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
}

export function ResetPasswordDialog({
  user,
  open,
  onOpenChange,
  actionUrl,
}: ResetPasswordDialogProps) {
  const fetcher = useFetcher<UserActionData>();
  const prevStateRef = useRef(fetcher.state);
  const isSubmitting = fetcher.state !== 'idle';

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== 'reset-password') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onOpenChange(false);
      } else {
        toast.error('Gagal mereset kata sandi.', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, onOpenChange]);

  function handleConfirm() {
    if (!user) return;
    const formData = new FormData();
    formData.set('intent', 'reset-password');
    formData.set('userId', user.id);
    void fetcher.submit(formData, { method: 'post', action: actionUrl });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <AlertDialogContent className="border-cream-border bg-cream-surface w-11/12 rounded-2xl p-6 shadow-2xl sm:w-full sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
            <KeyRound aria-hidden="true" className="size-5 text-amber-600" />
            Reset Kata Sandi Pengguna
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-stone-600 sm:text-sm">
            {user ? (
              <>
                Kata sandi akun <strong className="text-stone-900">{user.fullName}</strong> (
                <span>@{user.username}</span>) akan dikembalikan ke kata sandi bawaan server (
                <code className="font-mono text-xs">DEFAULT_USER_PASSWORD</code>). Seluruh sesi
                login aktif pengguna ini akan segera diakhiri.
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
            disabled={isSubmitting}
            onClick={handleConfirm}
            className="rounded-xl bg-amber-500 text-xs font-bold text-stone-900 hover:bg-amber-600 sm:text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Mereset...
              </>
            ) : (
              'Ya, Reset Password'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

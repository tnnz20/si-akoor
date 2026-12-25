import { DeleteUserDialog } from '@/components/users/delete-user-dialog';
import { EditUserDialog } from '@/components/users/edit-user-dialog';
import { ResetPasswordDialog } from '@/components/users/reset-password-dialog';
import { ToggleUserStatusDialog } from '@/components/users/toggle-user-status-dialog';

import type { UserActionDialogTarget } from '@/types/users';

interface UserActionDialogsProps {
  target: UserActionDialogTarget;
  onClose: () => void;
  onDeleted?: () => void;
}

export function UserActionDialogs({ target, onClose, onDeleted }: UserActionDialogsProps) {
  function handleOpenChange(open: boolean) {
    if (!open) {
      onClose();
    }
  }

  return (
    <>
      <EditUserDialog
        user={target?.kind === 'edit' ? target.user : null}
        open={target?.kind === 'edit'}
        onOpenChange={handleOpenChange}
      />

      <ResetPasswordDialog
        user={target?.kind === 'reset-password' ? target.user : null}
        open={target?.kind === 'reset-password'}
        onOpenChange={handleOpenChange}
      />

      <ToggleUserStatusDialog
        user={target?.kind === 'toggle-status' ? target.user : null}
        open={target?.kind === 'toggle-status'}
        onOpenChange={handleOpenChange}
      />

      <DeleteUserDialog
        user={target?.kind === 'delete' ? target.user : null}
        open={target?.kind === 'delete'}
        onOpenChange={handleOpenChange}
        onDeleted={onDeleted}
      />
    </>
  );
}

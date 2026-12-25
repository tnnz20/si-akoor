import { getInitials } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import type { UserDetail, UserDetailActionIntent } from '@/types/users';

import { EMPLOYEE_TYPE_LABELS, USER_ROLE_LABELS } from '@/constants/users';

import { KeyRound, Pencil, Trash2, UserCheck, UserX } from 'lucide-react';

interface UserDetailHeaderProps {
  user: UserDetail;
  departmentLabel: string;
  onOpenDialog: (kind: UserDetailActionIntent) => void;
}

export function UserDetailHeader({ user, departmentLabel, onOpenDialog }: UserDetailHeaderProps) {
  return (
    <section className="bg-paper-dark overflow-hidden rounded-3xl border border-neutral-800 p-6 text-white shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <span className="relative shrink-0">
            <span
              aria-hidden="true"
              className="bg-accent-amber grid size-16 place-items-center rounded-2xl text-xl font-extrabold text-neutral-900 shadow-sm"
            >
              {getInitials(user.fullName)}
            </span>
            <span
              aria-hidden="true"
              className={`ring-paper-dark absolute -right-1 -bottom-1 size-4 rounded-full ring-2 ${
                user.isActive ? 'bg-status-green' : 'bg-rose-400'
              }`}
            />
          </span>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="text-xs-tight bg-accent-amber/20 text-accent-amber border-transparent px-2.5 py-0.5 font-semibold">
                {USER_ROLE_LABELS[user.role]}
              </Badge>
              <Badge className="text-xs-tight border-transparent bg-white/10 px-2.5 py-0.5 font-medium text-neutral-200">
                {EMPLOYEE_TYPE_LABELS[user.employeeType]}
              </Badge>
              <Badge
                className={
                  user.isActive
                    ? 'text-xs-tight border-transparent bg-emerald-400/20 px-2.5 py-0.5 font-semibold text-emerald-100'
                    : 'text-xs-tight border-transparent bg-rose-500/25 px-2.5 py-0.5 font-semibold text-rose-100'
                }
              >
                {user.isActive ? 'Akun Aktif' : 'Nonaktif'}
              </Badge>
            </div>
            <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">{user.fullName}</h1>
            <p className="text-xs text-neutral-300">
              @{user.username} · {user.position ?? departmentLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenDialog('edit')}
            className="bg-accent-amber rounded-xl text-xs font-bold text-neutral-900 hover:bg-amber-400"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            Edit Pengguna
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenDialog('reset-password')}
            className="rounded-xl border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
          >
            <KeyRound aria-hidden="true" className="size-3.5" />
            Reset Password
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenDialog('toggle-status')}
            className="rounded-xl border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
          >
            {user.isActive ? (
              <>
                <UserX aria-hidden="true" className="size-3.5" />
                Nonaktifkan
              </>
            ) : (
              <>
                <UserCheck aria-hidden="true" className="size-3.5" />
                Aktifkan
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => onOpenDialog('delete')}
            className="rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            Hapus
          </Button>
        </div>
      </div>
    </section>
  );
}

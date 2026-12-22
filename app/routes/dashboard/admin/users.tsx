import { useEffect, useRef, useState } from 'react';

import { parseUserListQuery } from '@/schema/user-management';
import { data } from 'react-router';

import { type UserListRow, executeUserAction, listUsers } from '@/lib/users.server';

import { authUserContext, requireRoleMiddleware } from '@/middleware/auth.server';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CreateUserDialog } from '@/components/users/create-user-dialog';
import { DeleteUserDialog } from '@/components/users/delete-user-dialog';
import { EditUserDialog } from '@/components/users/edit-user-dialog';
import { ResetPasswordDialog } from '@/components/users/reset-password-dialog';
import { ToggleUserStatusDialog } from '@/components/users/toggle-user-status-dialog';
import { UserTable } from '@/components/users/user-table';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import { UserPlus } from 'lucide-react';

import type { Route } from './+types/users';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['admin'])];

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const parsedQuery = parseUserListQuery(url.searchParams);
  const result = await listUsers(parsedQuery);
  const currentUser = context.get(authUserContext);

  return {
    ...result,
    query: {
      ...parsedQuery,
      page: result.page,
    },
    currentUserId: currentUser.id,
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const formData = await request.formData();
  const currentUser = context.get(authUserContext);
  const result = await executeUserAction(formData, currentUser.id, [
    'create',
    'edit',
    'reset-password',
    'toggle-status',
    'delete',
  ]);

  return data(result.payload, { status: result.status });
}

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.users.label} — Si Akoor` },
];

type DialogTarget = {
  kind: 'edit' | 'reset-password' | 'toggle-status' | 'delete';
  user: UserListRow;
} | null;

const panel = 'min-w-0 rounded-2xl border border-cream-border bg-cream-surface p-5 shadow-sm';

export default function AdminUsers({ loaderData }: Route.ComponentProps) {
  const { items, totalFiltered, totalPages, summary, query, currentUserId } = loaderData;
  const [createOpen, setCreateOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<DialogTarget>(null);
  const openRafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (openRafRef.current !== undefined) {
        cancelAnimationFrame(openRafRef.current);
      }
    };
  }, []);

  function openActionDialog(kind: NonNullable<DialogTarget>['kind'], user: UserListRow) {
    if (openRafRef.current !== undefined) {
      cancelAnimationFrame(openRafRef.current);
    }
    openRafRef.current = requestAnimationFrame(() => {
      openRafRef.current = undefined;
      setDialogTarget({ kind, user });
    });
  }

  function closeActionDialog(open: boolean) {
    if (!open) {
      setDialogTarget(null);
    }
  }

  const kpiCards = [
    {
      label: 'Total Pengguna',
      value: summary.total,
      detail: `${summary.active} akun aktif`,
    },
    {
      label: 'Pegawai PNS',
      value: summary.pns,
      detail: 'Aparatur sipil tetap',
    },
    {
      label: 'Pegawai PPPK',
      value: summary.pppk,
      detail: 'Perjanjian kerja pemerintah',
    },
    {
      label: 'Non-ASN',
      value: summary.nonAsn,
      detail: 'Tenaga pendukung & alih daya',
    },
  ];

  return (
    <div className="min-w-0 space-y-5 text-stone-900">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-transparent bg-emerald-100 text-emerald-900 tabular-nums">
            {summary.total} Pengguna Terdaftar
          </Badge>
          <Badge className="bg-cream-sand border-transparent text-stone-800 tabular-nums">
            {summary.active} Aktif
          </Badge>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {DASHBOARD_LINKS.users.label}
        </h1>
        <p className="text-xs text-stone-600 sm:text-sm">
          Tambah akun baru, kelola NIP dan penempatan bagian, reset kata sandi bawaan, serta atur
          status aktif pegawai.
        </p>
      </div>

      <dl aria-label="Ringkasan data pengguna" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map(({ label, value, detail }) => (
          <div key={label} className={panel}>
            <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
            <dd className="mt-2.5 text-2xl font-extrabold text-stone-900 tabular-nums">{value}</dd>
            <dd className="text-muted-foreground mt-1 text-xs">{detail}</dd>
          </div>
        ))}
      </dl>

      <section
        aria-labelledby="users-list-heading"
        className="border-cream-border bg-cream-surface min-w-0 rounded-2xl border p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="users-list-heading" className="text-sm font-bold text-stone-900 sm:text-base">
              Daftar Pengguna Sekretariat DPRD
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Cari berdasarkan nama atau NIP, filter per bagian, lalu gunakan menu aksi di kanan
              baris.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-xl bg-emerald-700 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 sm:text-sm"
          >
            <UserPlus aria-hidden="true" className="size-4" />
            Tambah Pengguna
          </Button>
        </div>

        <UserTable
          items={items}
          totalFiltered={totalFiltered}
          totalPages={totalPages}
          query={query}
          currentUserId={currentUserId}
          onEdit={(user) => openActionDialog('edit', user)}
          onResetPassword={(user) => openActionDialog('reset-password', user)}
          onToggleStatus={(user) => openActionDialog('toggle-status', user)}
          onDelete={(user) => openActionDialog('delete', user)}
        />
      </section>

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />

      <EditUserDialog
        user={dialogTarget?.kind === 'edit' ? dialogTarget.user : null}
        open={dialogTarget?.kind === 'edit'}
        onOpenChange={closeActionDialog}
      />

      <ResetPasswordDialog
        user={dialogTarget?.kind === 'reset-password' ? dialogTarget.user : null}
        open={dialogTarget?.kind === 'reset-password'}
        onOpenChange={closeActionDialog}
      />

      <ToggleUserStatusDialog
        user={dialogTarget?.kind === 'toggle-status' ? dialogTarget.user : null}
        open={dialogTarget?.kind === 'toggle-status'}
        onOpenChange={closeActionDialog}
      />

      <DeleteUserDialog
        user={dialogTarget?.kind === 'delete' ? dialogTarget.user : null}
        open={dialogTarget?.kind === 'delete'}
        onOpenChange={closeActionDialog}
      />
    </div>
  );
}

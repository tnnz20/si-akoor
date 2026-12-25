import { useState } from 'react';

import { Link, type ShouldRevalidateFunctionArgs, data, useNavigate } from 'react-router';

import { executeUserAction, getUserDetailBySlug, getUserIdBySlug } from '@/lib/users.server';

import { authUserContext, requireRoleMiddleware } from '@/middleware/auth.server';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { UserActionDialogs } from '@/components/users/user-action-dialogs';
import { UserDetailHeader } from '@/components/users/user-detail-header';
import { UserDetailInfo } from '@/components/users/user-detail-info';
import { UserDetailSessions } from '@/components/users/user-detail-sessions';

import type { UserActionData, UserDetailActionIntent } from '@/types/users';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import { DEPARTMENT_LABELS, UNASSIGNED_DEPARTMENT_LABEL } from '@/constants/users';

import { ArrowLeft } from 'lucide-react';

import type { Route } from './+types/user-detail';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['admin'])];

const DETAIL_INTENTS: readonly UserDetailActionIntent[] = [
  'edit',
  'reset-password',
  'toggle-status',
  'delete',
];

function parseDetailIntent(
  rawIntent: string,
  fallback: UserDetailActionIntent
): UserDetailActionIntent {
  return DETAIL_INTENTS.find((intent) => intent === rawIntent) ?? fallback;
}

export async function loader({ params }: Route.LoaderArgs) {
  const user = await getUserDetailBySlug(params.slug);

  if (!user) {
    return data({ user: null }, { status: 404 });
  }

  return { user };
}

function isSuccessfulDeleteAction(result: unknown): boolean {
  return (
    typeof result === 'object' &&
    result !== null &&
    'ok' in result &&
    result.ok === true &&
    'intent' in result &&
    result.intent === 'delete'
  );
}

/**
 * Skip loader revalidation after deleting this user so DeleteUserDialog stays mounted
 * long enough to show its success toast and navigate back to /dashboard/users cleanly.
 */
export function shouldRevalidate({
  actionResult,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (isSuccessfulDeleteAction(actionResult)) {
    return false;
  }
  return defaultShouldRevalidate;
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const formData = await request.formData();
  const currentUser = context.get(authUserContext);
  const rawIntent = String(formData.get('intent') ?? '');
  const targetId = await getUserIdBySlug(params.slug);

  if (!targetId) {
    return data<UserActionData>(
      {
        ok: false,
        intent: parseDetailIntent(rawIntent, 'delete'),
        error: 'Pengguna tidak ditemukan atau telah dihapus.',
      },
      { status: 404 }
    );
  }

  const submittedUserId = String(formData.get('userId') ?? '');
  if (submittedUserId !== targetId) {
    return data<UserActionData>(
      {
        ok: false,
        intent: parseDetailIntent(rawIntent, 'edit'),
        error: 'ID pengguna tidak sesuai dengan halaman detail ini.',
      },
      { status: 400 }
    );
  }

  const result = await executeUserAction(formData, currentUser.id, DETAIL_INTENTS);

  return data(result.payload, { status: result.status });
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: loaderData?.user
      ? `${loaderData.user.fullName} — Detail Pengguna — Si Akoor`
      : 'Pengguna Tidak Ditemukan — Si Akoor',
  },
];

export default function AdminUserDetail({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;
  const navigate = useNavigate();
  const [activeDialog, setActiveDialog] = useState<UserDetailActionIntent | null>(null);

  if (!user) {
    return (
      <div className="min-w-0 space-y-5 text-neutral-900">
        <Link
          to={DASHBOARD_LINKS.users.href}
          className="border-rule bg-paper-card inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Pengguna
        </Link>

        <section className={`${DASHBOARD_PANEL_CLASS} py-12 text-center`}>
          <h1 className="text-lg font-extrabold text-neutral-900">Pengguna Tidak Ditemukan</h1>
          <p className="text-muted-foreground mx-auto mt-2 max-w-md text-xs sm:text-sm">
            Data pengguna dengan tautan tersebut tidak tersedia atau telah dihapus dari sistem.
          </p>
        </section>
      </div>
    );
  }

  const departmentLabel = user.department
    ? DEPARTMENT_LABELS[user.department]
    : UNASSIGNED_DEPARTMENT_LABEL;

  return (
    <div className="min-w-0 space-y-6 text-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={DASHBOARD_LINKS.users.href}
          className="border-rule bg-paper-card inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Pengguna
        </Link>
      </div>

      <UserDetailHeader
        user={user}
        departmentLabel={departmentLabel}
        onOpenDialog={setActiveDialog}
      />

      <UserDetailInfo key={user.id} user={user} departmentLabel={departmentLabel} />

      <UserDetailSessions user={user} />

      <UserActionDialogs
        target={activeDialog ? { kind: activeDialog, user } : null}
        onClose={() => setActiveDialog(null)}
        onDeleted={() => void navigate(DASHBOARD_LINKS.users.href)}
      />
    </div>
  );
}

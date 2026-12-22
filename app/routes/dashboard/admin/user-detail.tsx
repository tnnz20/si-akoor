import { useEffect, useRef, useState } from 'react';

import { Link, type ShouldRevalidateFunctionArgs, data, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { copyToClipboard } from '@/lib/clipboard';
import { executeUserAction, getUserDetailBySlug, getUserIdBySlug } from '@/lib/users.server';
import { getInitials } from '@/lib/utils';

import { authUserContext, requireRoleMiddleware } from '@/middleware/auth.server';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DeleteUserDialog } from '@/components/users/delete-user-dialog';
import { EditUserDialog } from '@/components/users/edit-user-dialog';
import { ResetPasswordDialog } from '@/components/users/reset-password-dialog';
import { ToggleUserStatusDialog } from '@/components/users/toggle-user-status-dialog';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  GENDER_LABELS,
  UNASSIGNED_DEPARTMENT_LABEL,
  USER_ROLE_LABELS,
} from '@/constants/users';

import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Clock,
  Copy,
  IdCard,
  KeyRound,
  Mail,
  MonitorSmartphone,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserX,
} from 'lucide-react';

import type { Route } from './+types/user-detail';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['admin'])];

export async function loader({ params, context }: Route.LoaderArgs) {
  const user = await getUserDetailBySlug(params.slug);
  const currentUser = context.get(authUserContext);

  if (!user) {
    return data({ user: null, currentUserId: currentUser.id }, { status: 404 });
  }

  return { user, currentUserId: currentUser.id };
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
    return data(
      {
        ok: false as const,
        intent:
          rawIntent === 'edit' ||
          rawIntent === 'reset-password' ||
          rawIntent === 'toggle-status' ||
          rawIntent === 'delete'
            ? rawIntent
            : ('delete' as const),
        error: 'Pengguna tidak ditemukan atau telah dihapus.',
      },
      { status: 404 }
    );
  }

  const submittedUserId = String(formData.get('userId') ?? '');
  if (submittedUserId !== targetId) {
    return data(
      {
        ok: false as const,
        intent:
          rawIntent === 'edit' ||
          rawIntent === 'reset-password' ||
          rawIntent === 'toggle-status' ||
          rawIntent === 'delete'
            ? rawIntent
            : ('edit' as const),
        error: 'ID pengguna tidak sesuai dengan halaman detail ini.',
      },
      { status: 400 }
    );
  }

  const result = await executeUserAction(formData, currentUser.id, [
    'edit',
    'reset-password',
    'toggle-status',
    'delete',
  ]);

  return data(result.payload, { status: result.status });
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: loaderData?.user
      ? `${loaderData.user.fullName} — Detail Pengguna — Si Akoor`
      : 'Pengguna Tidak Ditemukan — Si Akoor',
  },
];

function formatTimestamp(epochMs: number | null): string {
  if (epochMs === null) return 'Belum pernah';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
  }).format(new Date(epochMs));
}

const panel = 'min-w-0 rounded-2xl border border-cream-border bg-cream-surface p-5 shadow-sm';

export default function AdminUserDetail({ loaderData }: Route.ComponentProps) {
  const { user, currentUserId } = loaderData;
  const navigate = useNavigate();
  const [activeDialog, setActiveDialog] = useState<
    'edit' | 'reset-password' | 'toggle-status' | 'delete' | null
  >(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  if (!user) {
    return (
      <div className="min-w-0 space-y-5 text-stone-900">
        <Link
          to={DASHBOARD_LINKS.users.href}
          className="hover:bg-cream-sand inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-stone-700 transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Pengguna
        </Link>

        <section className={`${panel} py-12 text-center`}>
          <h1 className="text-lg font-extrabold text-stone-900">Pengguna Tidak Ditemukan</h1>
          <p className="text-muted-foreground mx-auto mt-2 max-w-md text-xs sm:text-sm">
            Data pengguna dengan tautan tersebut tidak tersedia atau telah dihapus dari sistem.
          </p>
        </section>
      </div>
    );
  }

  const isSelf = user.id === currentUserId;
  const departmentLabel = user.department
    ? DEPARTMENT_LABELS[user.department]
    : UNASSIGNED_DEPARTMENT_LABEL;

  function handleCopyEmail() {
    if (!user?.email) return;
    const email = user.email;
    void copyToClipboard(email, () => {
      setCopiedEmail(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedEmail(false), 2000);
      toast.success('Email dinas disalin.', { description: email });
    });
  }

  return (
    <div className="min-w-0 space-y-6 text-stone-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={DASHBOARD_LINKS.users.href}
          className="border-cream-border bg-cream-surface hover:bg-cream-hover inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-stone-800 transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Pengguna
        </Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="relative shrink-0">
              <span
                aria-hidden="true"
                className="bg-accent-amber grid size-16 place-items-center rounded-2xl text-xl font-extrabold text-stone-900 shadow-sm"
              >
                {getInitials(user.fullName)}
              </span>
              <span
                aria-hidden="true"
                className={`absolute -right-1 -bottom-1 size-4 rounded-full ring-2 ring-stone-900 ${
                  user.isActive ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
            </span>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="text-xs-tight border-transparent bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                  {USER_ROLE_LABELS[user.role]}
                </Badge>
                <Badge className="text-xs-tight border-transparent bg-white/10 px-2.5 py-0.5 font-medium text-stone-200">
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
              <p className="text-xs text-stone-300">
                @{user.username} · {user.position ?? departmentLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveDialog('edit')}
              className="rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Pencil aria-hidden="true" className="size-3.5" />
              Edit Pengguna
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSelf}
              onClick={() => setActiveDialog('reset-password')}
              className="rounded-xl border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
            >
              <KeyRound aria-hidden="true" className="size-3.5" />
              Reset Password
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSelf && user.isActive}
              onClick={() => setActiveDialog('toggle-status')}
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
              disabled={isSelf}
              onClick={() => setActiveDialog('delete')}
              className="rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              Hapus
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${panel} sm:p-6`} aria-labelledby="employment-info-heading">
          <h2 id="employment-info-heading" className="text-sm font-bold text-stone-900">
            Data Kepegawaian
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Informasi ASN dan penempatan unit kerja di Sekretariat DPRD.
          </p>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <IdCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">NIP</dt>
                <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">{user.nip ?? '-'}</dd>
              </div>
            </div>
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Status Kepegawaian</dt>
                <dd className="mt-0.5 font-bold text-stone-900">
                  {EMPLOYEE_TYPE_LABELS[user.employeeType]}
                </dd>
              </div>
            </div>
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <Building2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Bagian / Unit Kerja</dt>
                <dd className="mt-0.5 font-bold text-stone-900">{departmentLabel}</dd>
              </div>
            </div>
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <Briefcase aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Jabatan</dt>
                <dd className="mt-0.5 font-bold text-stone-900">{user.position ?? '-'}</dd>
              </div>
            </div>
          </dl>
        </section>

        <section className={`${panel} sm:p-6`} aria-labelledby="account-info-heading">
          <h2 id="account-info-heading" className="text-sm font-bold text-stone-900">
            Akun & Kontak
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Identitas login dan saluran komunikasi internal pegawai.
          </p>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <BadgeCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Username</dt>
                <dd className="mt-0.5 font-bold text-stone-900">@{user.username}</dd>
              </div>
            </div>
            <div className="border-cream-border bg-paper flex items-center gap-3 rounded-xl border p-3">
              <Mail aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <dt className="font-medium text-stone-500">Email Dinas</dt>
                <dd className="mt-0.5 truncate font-bold text-stone-900">
                  {user.email ?? 'Belum terdaftar'}
                </dd>
              </div>
              {user.email ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyEmail}
                  className="border-cream-border bg-cream-surface h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold"
                >
                  {copiedEmail ? (
                    <>
                      <Check aria-hidden="true" className="size-3.5 text-emerald-700" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" className="size-3.5" />
                      Salin
                    </>
                  )}
                </Button>
              ) : null}
            </div>
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Nomor Telepon</dt>
                <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                  {user.phone ?? '-'}
                </dd>
              </div>
            </div>
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <User aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Jenis Kelamin</dt>
                <dd className="mt-0.5 font-bold text-stone-900">{GENDER_LABELS[user.gender]}</dd>
              </div>
            </div>
          </dl>
        </section>
      </div>

      <section className={`${panel} sm:p-6`} aria-labelledby="sessions-info-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="sessions-info-heading" className="text-sm font-bold text-stone-900">
              Aktivitas & Sesi Aktif
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Riwayat login terakhir dan perangkat yang sedang aktif (maks. 10 sesi terbaru).
            </p>
          </div>
          <Badge className="bg-cream-sand border-transparent text-stone-900 tabular-nums">
            {user.activeSessionCount} Sesi Aktif
          </Badge>
        </div>

        <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          <div className="border-cream-border bg-paper rounded-xl border p-3">
            <dt className="text-muted-foreground flex items-center gap-1.5 font-medium">
              <Clock aria-hidden="true" className="size-3.5 text-emerald-700" />
              Login Terakhir
            </dt>
            <dd className="mt-1 font-bold text-stone-900">{formatTimestamp(user.lastLoginAt)}</dd>
          </div>
          <div className="border-cream-border bg-paper rounded-xl border p-3">
            <dt className="text-muted-foreground font-medium">Dibuat Pada</dt>
            <dd className="mt-1 font-bold text-stone-900">{formatTimestamp(user.createdAt)}</dd>
          </div>
          <div className="border-cream-border bg-paper rounded-xl border p-3">
            <dt className="text-muted-foreground font-medium">Diperbarui Pada</dt>
            <dd className="mt-1 font-bold text-stone-900">{formatTimestamp(user.updatedAt)}</dd>
          </div>
        </dl>

        {user.activeSessions.length === 0 ? (
          <p className="text-muted-foreground border-cream-border bg-paper mt-4 rounded-xl border px-4 py-6 text-center text-xs">
            Tidak ada sesi perangkat aktif saat ini.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {user.activeSessions.map((session) => (
              <li
                key={session.id}
                className="border-cream-border bg-paper flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="bg-cream-sand grid size-8 shrink-0 place-items-center rounded-lg text-emerald-800"
                  >
                    <MonitorSmartphone className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="max-w-md truncate font-semibold text-stone-900">
                      {session.userAgent ?? 'Perangkat tidak diketahui'}
                    </p>
                    <p className="text-muted-foreground text-xs-tight tabular-nums">
                      IP: {session.ipAddress ?? '-'} · Aktif terakhir{' '}
                      {formatTimestamp(session.lastUsedAt)} · Kedaluwarsa{' '}
                      {formatTimestamp(session.expiresAt)}
                    </p>
                  </div>
                </div>
                <Badge className="bg-cream-sand border-transparent text-stone-800">
                  {session.remember ? 'Sesi Persisten' : 'Sesi Sementara'}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <EditUserDialog
        user={user}
        open={activeDialog === 'edit'}
        onOpenChange={(open) => !open && setActiveDialog(null)}
      />

      <ResetPasswordDialog
        user={user}
        open={activeDialog === 'reset-password'}
        onOpenChange={(open) => !open && setActiveDialog(null)}
      />

      <ToggleUserStatusDialog
        user={user}
        open={activeDialog === 'toggle-status'}
        onOpenChange={(open) => !open && setActiveDialog(null)}
      />

      <DeleteUserDialog
        user={user}
        open={activeDialog === 'delete'}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        onDeleted={() => void navigate(DASHBOARD_LINKS.users.href)}
      />
    </div>
  );
}

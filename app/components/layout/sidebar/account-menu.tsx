import { useEffect, useRef, useState } from 'react';

import type { Department, EmployeeType } from '@/db/schema/schema';
import { Form } from 'react-router';
import { toast } from 'sonner';

import type { AuthUserPayload } from '@/lib/auth.server';
import { copyToClipboard } from '@/lib/clipboard';
import { getInitials } from '@/lib/utils';

import { SIDEBAR_MONOGRAM_CLASS } from '@/components/layout/sidebar/sidebar-nav';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { CONTACT_INFO } from '@/constants/home';

import {
  BadgeCheck,
  Building2,
  Check,
  ChevronsUpDown,
  Copy,
  IdCard,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';

const INSTITUTION_NAME = 'Sekretariat DPRD Kabupaten Tapin';
const INSTITUTION_ADDRESS = `${CONTACT_INFO.address}, Kalsel 71111`;

const DEPARTMENT_LABELS: Record<Department, string> = {
  general_affairs: 'Bagian Umum & Keuangan',
  parliamentary_legal: 'Bagian Persidangan & Hukum',
  budget_oversight: 'Bagian Penganggaran & Pengawasan',
};

const EMPLOYEE_TYPE_LABELS: Record<EmployeeType, string> = {
  pns: 'PNS',
  pppk: 'PPPK',
  non_asn: 'Non-ASN',
};

const triggerClasses =
  'border-cream-border bg-cream-surface hover:bg-cream-hover focus-visible:outline-ring flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border px-2.5 py-2.5 text-left text-xs font-semibold shadow-2xs transition-colors focus-visible:outline-2';

function getRoleLabel(user: AuthUserPayload): string {
  return user.role === 'admin' ? 'Administrator' : 'Pegawai';
}

function getSubtitle(user: AuthUserPayload): string {
  if (user.position) return user.position;
  if (user.department) return DEPARTMENT_LABELS[user.department];
  return getRoleLabel(user);
}

function ProfileIdentity({ user }: { user: AuthUserPayload }) {
  return (
    <>
      <span className="relative shrink-0">
        <span className={SIDEBAR_MONOGRAM_CLASS} aria-hidden="true">
          {getInitials(user.fullName)}
        </span>
        <span
          aria-hidden="true"
          className="ring-cream-surface absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-stone-900">{user.fullName}</span>
        <span className="text-xs-tight block truncate font-medium text-stone-500">
          {getSubtitle(user)}
        </span>
      </span>
    </>
  );
}

interface AccountMenuProps {
  currentUser: AuthUserPayload;
  variant?: 'dropdown' | 'inline';
  onOpenProfile: () => void;
  onRequestLogout: () => void;
  onAction?: () => void;
}

export function AccountMenu({
  currentUser,
  variant = 'dropdown',
  onOpenProfile,
  onRequestLogout,
  onAction,
}: AccountMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const roleLabel = getRoleLabel(currentUser);

  if (variant === 'inline') {
    return (
      <div className="border-cream-border bg-cream-sand/40 space-y-2.5 border-t p-3.5">
        <div className="border-cream-border bg-cream-surface flex items-center gap-2.5 rounded-2xl border px-2.5 py-2.5">
          <ProfileIdentity user={currentUser} />
          <Badge className="text-2xs shrink-0 border-transparent bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
            {roleLabel}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onAction?.();
              onOpenProfile();
            }}
            className="border-cream-border bg-cream-surface hover:bg-cream-hover h-9 rounded-xl text-xs font-semibold whitespace-nowrap text-stone-900"
          >
            <User aria-hidden="true" className="size-3.5" />
            Profil Saya
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onAction?.();
              onRequestLogout();
            }}
            className="h-9 rounded-xl border-rose-200 bg-rose-50/70 text-xs font-semibold whitespace-nowrap text-rose-700 hover:bg-rose-100 hover:text-rose-800"
          >
            <LogOut aria-hidden="true" className="size-3.5" />
            Keluar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-cream-border bg-cream-sand/40 border-t p-3.5">
      <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button type="button" className={triggerClasses}>
            <ProfileIdentity user={currentUser} />
            <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-stone-500" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          className="border-cream-border bg-cream-surface w-(--radix-dropdown-menu-trigger-width) rounded-2xl p-0 shadow-lg"
        >
          <div className="border-cream-border bg-paper border-b px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-bold text-stone-900">
                {currentUser.fullName}
              </span>
              <Badge className="text-2xs shrink-0 border-transparent bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                {roleLabel}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-stone-600">
              {currentUser.email ?? `@${currentUser.username}`}
            </p>
          </div>

          <div className="p-1.5">
            <DropdownMenuItem
              onSelect={() => {
                setMenuOpen(false);
                onOpenProfile();
              }}
              className="focus:bg-cream-hover rounded-xl px-3 py-2 text-stone-800"
            >
              <span className="bg-cream-sand grid size-7 shrink-0 place-items-center rounded-lg text-stone-700">
                <User aria-hidden="true" className="size-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-stone-900">Profil Saya</span>
                <span className="text-xs-tight block font-normal text-stone-500">
                  Identitas & info instansi
                </span>
              </span>
            </DropdownMenuItem>
          </div>

          <DropdownMenuSeparator className="bg-cream-border m-0" />

          <div className="p-1.5">
            <DropdownMenuItem
              onSelect={() => {
                setMenuOpen(false);
                onAction?.();
                onRequestLogout();
              }}
              className="rounded-xl px-3 py-2 font-semibold text-rose-700 focus:bg-rose-50 focus:text-rose-700"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-rose-100/80 text-rose-700">
                <LogOut aria-hidden="true" className="size-3.5" />
              </span>
              <span>Keluar dari Akun</span>
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

interface ProfileDialogProps {
  currentUser: AuthUserPayload;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequestLogout: () => void;
}

export function ProfileDialog({
  currentUser,
  open,
  onOpenChange,
  onRequestLogout,
}: ProfileDialogProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const roleLabel = getRoleLabel(currentUser);
  const employeeTypeLabel = EMPLOYEE_TYPE_LABELS[currentUser.employeeType];
  const departmentLabel = currentUser.department
    ? DEPARTMENT_LABELS[currentUser.department]
    : 'Lintas Bagian / Sekretariat';

  function handleCopyEmail() {
    if (!currentUser.email) return;
    const emailToCopy = currentUser.email;
    void copyToClipboard(emailToCopy, () => {
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
      toast.success('Email dinas disalin.', { description: emailToCopy });
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-cream-border bg-cream-surface dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-lg [&>button]:text-white/80 [&>button]:hover:text-white">
        <div className="bg-stone-900 px-6 pt-6 pb-5 text-white">
          <div className="flex items-start gap-4 pr-8">
            <span className="relative shrink-0">
              <span
                aria-hidden="true"
                className="bg-accent-amber grid size-14 place-items-center rounded-2xl text-lg font-extrabold text-stone-900 shadow-sm"
              >
                {getInitials(currentUser.fullName)}
              </span>
              <span
                aria-hidden="true"
                className="absolute -right-1 -bottom-1 size-3.5 rounded-full bg-emerald-400 ring-2 ring-stone-900"
              />
            </span>
            <DialogHeader className="min-w-0 text-left">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <Badge className="text-xs-tight border-transparent bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                  {roleLabel}
                </Badge>
                <Badge className="text-xs-tight border-transparent bg-white/10 px-2.5 py-0.5 font-medium text-stone-200">
                  {employeeTypeLabel}
                </Badge>
              </div>
              <DialogTitle className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                {currentUser.fullName}
              </DialogTitle>
              <DialogDescription className="text-xs text-stone-300">
                {getSubtitle(currentUser)} · {INSTITUTION_NAME}
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
          <dl className="space-y-2.5 text-xs">
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <Building2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <dt className="font-medium text-stone-500">Instansi & Unit Kerja</dt>
                <dd className="mt-0.5 font-bold text-stone-900">{departmentLabel}</dd>
                <dd className="mt-0.5 text-stone-600">{INSTITUTION_ADDRESS}</dd>
              </div>
            </div>

            <div className="border-cream-border bg-paper flex items-center gap-3 rounded-xl border p-3">
              <Mail aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <dt className="font-medium text-stone-500">Email Dinas</dt>
                <dd className="mt-0.5 truncate font-bold text-stone-900">
                  {currentUser.email ?? 'Belum terdaftar'}
                </dd>
              </div>
              {currentUser.email ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyEmail}
                  className="border-cream-border bg-cream-surface h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
                >
                  {copied ? (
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

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="border-cream-border bg-paper flex items-start gap-2.5 rounded-xl border p-3">
                <IdCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <div className="min-w-0">
                  <dt className="font-medium text-stone-500">NIP</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {currentUser.nip ?? '-'}
                  </dd>
                </div>
              </div>
              <div className="border-cream-border bg-paper flex items-start gap-2.5 rounded-xl border p-3">
                <BadgeCheck
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-emerald-700"
                />
                <div className="min-w-0">
                  <dt className="font-medium text-stone-500">Username</dt>
                  <dd className="mt-0.5 truncate font-bold text-stone-900">
                    {currentUser.username}
                  </dd>
                </div>
              </div>
            </div>

            <div className="border-cream-border bg-paper flex items-start gap-2.5 rounded-xl border p-3">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <dt className="font-medium text-stone-500">Hak Akses</dt>
                <dd className="mt-0.5 font-bold text-stone-900">
                  {currentUser.role === 'admin'
                    ? 'Administrator Apel & Koordinasi'
                    : 'Pegawai Sekretariat DPRD'}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="border-cream-border bg-paper/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onRequestLogout();
            }}
            className="focus-visible:outline-ring inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2"
          >
            <LogOut aria-hidden="true" className="size-3.5" />
            Keluar dari Akun
          </button>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-cream-border bg-cream-surface rounded-xl whitespace-nowrap"
          >
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface LogoutConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LogoutConfirmDialog({ open, onOpenChange }: LogoutConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="border-cream-border bg-cream-surface w-11/12 rounded-2xl p-6 shadow-2xl sm:w-full sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-extrabold text-stone-900">
            Konfirmasi Keluar dari Akun
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-stone-600 sm:text-sm">
            Apakah Anda yakin ingin mengakhiri sesi aktif ini? Anda perlu masuk kembali untuk
            mengakses dashboard Si Akoor.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4 gap-2">
          <AlertDialogCancel className="border-cream-border bg-cream-surface hover:bg-cream-hover rounded-xl text-xs font-semibold text-stone-900 sm:text-sm">
            Batal
          </AlertDialogCancel>
          <Form method="post" action="/auth/logout">
            <Button
              type="submit"
              variant="destructive"
              className="w-full cursor-pointer rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 sm:w-auto sm:text-sm"
            >
              <LogOut aria-hidden="true" className="size-4" />
              Ya, Keluar
            </Button>
          </Form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import { useEffect, useRef, useState } from 'react';

import { Link } from 'react-router';
import { toast } from 'sonner';

import { copyToClipboard } from '@/lib/clipboard';

import { SIDEBAR_MONOGRAM_CLASS } from '@/components/layout/sidebar/sidebar-nav';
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
  Building2,
  Check,
  ChevronsUpDown,
  Clock,
  Copy,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';

const PROFILE = {
  initials: 'SD',
  name: 'Drs. H. Noor Ifansyah, M.AP',
  roleTitle: 'Sekretaris DPRD Tapin',
  badge: 'Admin Demo',
  institution: 'Sekretariat DPRD Kabupaten Tapin',
  email: CONTACT_INFO.email,
  address: `${CONTACT_INFO.address}, Kalsel 71111`,
  schedule: '07.30 WITA · Hari Kerja',
  access: 'Administrator Apel & Koordinasi',
} as const;

const triggerClasses =
  'border-cream-border bg-cream-surface hover:bg-cream-hover focus-visible:outline-ring flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border px-2.5 py-2.5 text-left text-xs font-semibold shadow-2xs transition-colors focus-visible:outline-2';

function ProfileIdentity() {
  return (
    <>
      <span className="relative shrink-0">
        <span className={SIDEBAR_MONOGRAM_CLASS} aria-hidden="true">
          {PROFILE.initials}
        </span>
        <span
          aria-hidden="true"
          className="ring-cream-surface absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-stone-900">{PROFILE.name}</span>
        <span className="text-xs-tight block truncate font-medium text-stone-500">
          {PROFILE.roleTitle}
        </span>
      </span>
    </>
  );
}

interface AccountMenuProps {
  variant?: 'dropdown' | 'inline';
  onOpenProfile: () => void;
  onAction?: () => void;
}

export function AccountMenu({ variant = 'dropdown', onOpenProfile, onAction }: AccountMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  if (variant === 'inline') {
    return (
      <div className="border-cream-border bg-cream-sand/40 space-y-2.5 border-t p-3.5">
        <div className="border-cream-border bg-cream-surface flex items-center gap-2.5 rounded-2xl border px-2.5 py-2.5">
          <ProfileIdentity />
          <Badge className="text-2xs shrink-0 border-transparent bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
            {PROFILE.badge}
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
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-rose-200 bg-rose-50/70 text-xs font-semibold whitespace-nowrap text-rose-700 hover:bg-rose-100 hover:text-rose-800"
          >
            <Link to="/login" onClick={onAction}>
              <LogOut aria-hidden="true" className="size-3.5" />
              Keluar
            </Link>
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
            <ProfileIdentity />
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
              <span className="truncate text-xs font-bold text-stone-900">{PROFILE.name}</span>
              <Badge className="text-2xs shrink-0 border-transparent bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                {PROFILE.badge}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-stone-600">{PROFILE.email}</p>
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
              asChild
              className="rounded-xl px-3 py-2 font-semibold text-rose-700 focus:bg-rose-50 focus:text-rose-700"
            >
              <Link to="/login" onClick={onAction}>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-rose-100/80 text-rose-700">
                  <LogOut aria-hidden="true" className="size-3.5" />
                </span>
                <span>Keluar dari Akun</span>
              </Link>
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileDialog({ open, onOpenChange }: ProfileDialogProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  function handleCopyEmail() {
    void copyToClipboard(PROFILE.email, () => {
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
      toast.success('Email dinas disalin.', { description: PROFILE.email });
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
                {PROFILE.initials}
              </span>
              <span
                aria-hidden="true"
                className="absolute -right-1 -bottom-1 size-3.5 rounded-full bg-emerald-400 ring-2 ring-stone-900"
              />
            </span>
            <DialogHeader className="min-w-0 text-left">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <Badge className="text-xs-tight border-transparent bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                  {PROFILE.badge}
                </Badge>
                <Badge className="text-xs-tight border-transparent bg-white/10 px-2.5 py-0.5 font-medium text-stone-300">
                  Sesi Aktif
                </Badge>
              </div>
              <DialogTitle className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                {PROFILE.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-stone-300">
                {PROFILE.roleTitle} · {PROFILE.institution}
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5">
          <dl className="space-y-2.5 text-xs">
            <div className="border-cream-border bg-paper flex items-start gap-3 rounded-xl border p-3">
              <Building2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <dt className="font-medium text-stone-500">Instansi & Alamat Kantor</dt>
                <dd className="mt-0.5 font-bold text-stone-900">{PROFILE.institution}</dd>
                <dd className="mt-0.5 text-stone-600">{PROFILE.address}</dd>
              </div>
            </div>

            <div className="border-cream-border bg-paper flex items-center gap-3 rounded-xl border p-3">
              <Mail aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <dt className="font-medium text-stone-500">Email Dinas</dt>
                <dd className="mt-0.5 truncate font-bold text-stone-900">{PROFILE.email}</dd>
              </div>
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
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="border-cream-border bg-paper flex items-start gap-2.5 rounded-xl border p-3">
                <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <div className="min-w-0">
                  <dt className="font-medium text-stone-500">Jadwal Apel Rutin</dt>
                  <dd className="mt-0.5 font-bold text-stone-900">{PROFILE.schedule}</dd>
                </div>
              </div>
              <div className="border-cream-border bg-paper flex items-start gap-2.5 rounded-xl border p-3">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-emerald-700"
                />
                <div className="min-w-0">
                  <dt className="font-medium text-stone-500">Hak Akses</dt>
                  <dd className="mt-0.5 font-bold text-stone-900">{PROFILE.access}</dd>
                </div>
              </div>
            </div>
          </dl>
        </div>

        <div className="border-cream-border bg-paper/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-6 py-3.5">
          <Link
            to="/login"
            onClick={() => onOpenChange(false)}
            className="focus-visible:outline-ring inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2"
          >
            <LogOut aria-hidden="true" className="size-3.5" />
            Keluar dari Akun
          </Link>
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

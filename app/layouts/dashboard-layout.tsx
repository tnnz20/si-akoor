import { useEffect, useRef, useState } from 'react';

import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/sonner';

import { DASHBOARD_UNITS, type DashboardUnit } from '@/constants/dashboard';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import {
  Building2,
  Check,
  ChevronsUpDown,
  Clock,
  Copy,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  Radio,
  ShieldCheck,
  User,
} from 'lucide-react';

export type DashboardOutletContext = { role: 'admin'; unit: DashboardUnit };

const PROFILE = {
  initials: 'SD',
  name: 'Drs. H. Noor Ifansyah, M.AP',
  roleTitle: 'Sekretaris DPRD Tapin',
  badge: 'Admin Demo',
  institution: 'Sekretariat DPRD Kabupaten Tapin',
  email: 'setwan@tapinkab.go.id',
  address: 'Jl. Brigjend H. Hasan Basry No. 01, Rantau, Kab. Tapin, Kalsel 71111',
  schedule: '07.30 WITA · Hari Kerja',
  access: 'Administrator Apel & Koordinasi',
} as const;

const { overview, survey, apel } = DASHBOARD_LINKS;
const links: { href: string; label: string; icon: typeof MapPin; badge?: string }[] = [
  { ...overview, icon: LayoutGrid },
  { ...apel, icon: MapPin, badge: '25m' },
  { ...survey, icon: Radio },
];

const navItem =
  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring';
const monogram =
  'grid size-9 shrink-0 place-items-center rounded-xl bg-stone-900 text-xs font-extrabold text-white';

function AccountMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
      toast.success('Email dinas disalin.', { description: PROFILE.email });
    } catch {
      toast.error('Gagal menyalin email.');
    }
  }

  return (
    <div
      ref={containerRef}
      className="border-cream-border bg-cream-sand/40 relative border-t p-3.5"
    >
      {menuOpen ? (
        <div
          role="menu"
          aria-label="Menu akun pengguna"
          className="border-cream-border bg-cream-surface absolute inset-x-3.5 bottom-full z-20 mb-2 overflow-hidden rounded-2xl border shadow-lg"
        >
          <div className="border-cream-border bg-cream-canvas border-b px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-bold text-stone-900">{PROFILE.name}</span>
              <span className="text-dashboard-caption shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                {PROFILE.badge}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-stone-600">{PROFILE.email}</p>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setProfileOpen(true);
              }}
              className={`${navItem} hover:bg-cream-hover cursor-pointer text-stone-800`}
            >
              <span className="bg-cream-sand grid size-7 shrink-0 place-items-center rounded-lg text-stone-700">
                <User aria-hidden="true" className="size-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-stone-900">Profil Saya</span>
                <span className="text-dashboard-label block font-normal text-stone-500">
                  Identitas & info instansi
                </span>
              </span>
            </button>
          </div>

          <div className="border-cream-border border-t p-1.5">
            <Link
              to="/login"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className={`${navItem} text-rose-700 hover:bg-rose-50`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-rose-100/80 text-rose-700">
                <LogOut aria-hidden="true" className="size-3.5" />
              </span>
              <span>Keluar dari Akun</span>
            </Link>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((current) => !current)}
        className={`${navItem} border-cream-border bg-cream-surface hover:bg-cream-hover cursor-pointer rounded-2xl border px-2.5 py-2.5 shadow-2xs`}
      >
        <span className="relative shrink-0">
          <span className={monogram} aria-hidden="true">
            {PROFILE.initials}
          </span>
          <span
            aria-hidden="true"
            className="ring-cream-surface absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-bold text-stone-900">{PROFILE.name}</span>
          <span className="text-dashboard-label block truncate font-medium text-stone-500">
            {PROFILE.roleTitle}
          </span>
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-stone-500" />
      </button>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="border-cream-border bg-cream-surface flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg [&>button]:text-white/80 [&>button]:hover:text-white">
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
                  <span className="text-dashboard-label rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                    {PROFILE.badge}
                  </span>
                  <span className="text-dashboard-label rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-stone-300">
                    Sesi Aktif
                  </span>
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
              <div className="border-cream-border bg-cream-canvas flex items-start gap-3 rounded-xl border p-3">
                <Building2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <div className="min-w-0 flex-1">
                  <dt className="font-medium text-stone-500">Instansi & Alamat Kantor</dt>
                  <dd className="mt-0.5 font-bold text-stone-900">{PROFILE.institution}</dd>
                  <dd className="mt-0.5 text-stone-600">{PROFILE.address}</dd>
                </div>
              </div>

              <div className="border-cream-border bg-cream-canvas flex items-center gap-3 rounded-xl border p-3">
                <Mail aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
                <div className="min-w-0 flex-1">
                  <dt className="font-medium text-stone-500">Email Dinas</dt>
                  <dd className="mt-0.5 truncate font-bold text-stone-900">{PROFILE.email}</dd>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyEmail}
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
                <div className="border-cream-border bg-cream-canvas flex items-start gap-2.5 rounded-xl border p-3">
                  <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="font-medium text-stone-500">Jadwal Apel Rutin</dt>
                    <dd className="mt-0.5 font-bold text-stone-900">{PROFILE.schedule}</dd>
                  </div>
                </div>
                <div className="border-cream-border bg-cream-canvas flex items-start gap-2.5 rounded-xl border p-3">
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

          <div className="border-cream-border bg-cream-canvas/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-6 py-3.5">
            <Link
              to="/login"
              className="focus-visible:outline-ring inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2"
            >
              <LogOut aria-hidden="true" className="size-3.5" />
              Keluar dari Akun
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProfileOpen(false)}
              className="border-cream-border bg-cream-surface rounded-xl whitespace-nowrap"
            >
              Tutup
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DashboardLayout() {
  const [unit, setUnit] = useState<DashboardUnit>('ALL');
  const isApel = useMatch(apel.href) !== null;
  const isSurvey = useMatch(survey.href) !== null;
  const page = isApel ? apel : isSurvey ? survey : overview;

  return (
    <div className="font-dashboard bg-cream-canvas grid min-h-dvh text-stone-900 antialiased lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="border-cream-border bg-cream-surface flex min-w-0 flex-col text-stone-900 lg:sticky lg:top-0 lg:h-dvh lg:border-r">
        <NavLink
          end
          to={overview.href}
          className="focus-visible:outline-ring border-cream-border flex h-16 shrink-0 items-center gap-3 border-b px-5 focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
          <span className={monogram} aria-hidden="true">
            AK
          </span>
          <span>
            <span className="block text-sm font-extrabold tracking-tight">
              Si Akoor{' '}
              <span className="text-dashboard-label font-bold text-emerald-800">.DPRD Tapin</span>
            </span>
            <span className="text-dashboard-caption block font-medium text-stone-500">
              Sekretariat DPRD Kab. Tapin
            </span>
          </span>
        </NavLink>
        <div className="flex-1 space-y-6 p-4 lg:overflow-y-auto">
          <nav aria-label="Menu Utama" className="space-y-1">
            <p className="text-dashboard-caption mb-2 px-3 font-bold tracking-wider text-stone-500 uppercase">
              Menu Utama
            </p>
            {links.map(({ href, label, icon: Icon, badge }) => (
              <NavLink
                end
                key={href}
                to={href}
                className={`${navItem} hover:bg-cream-hover aria-[current=page]:bg-cream-sand py-2.5 aria-[current=page]:text-emerald-900`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
                {badge ? (
                  <Badge className="ml-auto bg-emerald-100 text-emerald-900">{badge}</Badge>
                ) : null}
              </NavLink>
            ))}
          </nav>
          {page === overview ? (
            <div role="group" aria-labelledby="dashboard-unit-filter" className="space-y-1">
              <p
                id="dashboard-unit-filter"
                className="text-dashboard-caption mb-2 px-3 font-bold tracking-wider text-stone-500 uppercase"
              >
                Filter Unit Kerja
              </p>
              {DASHBOARD_UNITS.map(({ key, label, total }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={unit === key}
                  onClick={() => setUnit(key)}
                  className={`${navItem} hover:bg-cream-hover aria-pressed:bg-cream-sand cursor-pointer aria-pressed:text-emerald-900`}
                >
                  {label}
                  <span className="ml-auto tabular-nums">{total}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <AccountMenu />
      </aside>
      <div className="min-w-0">
        <header className="border-cream-border bg-cream-canvas flex h-16 flex-col justify-center border-y px-4 sm:px-6 lg:border-t-0 lg:px-8">
          <p className="text-dashboard-label font-medium text-stone-500">
            Portal Pegawai / {page.label}
          </p>
          <p className="text-sm font-extrabold text-stone-900 sm:text-base">{page.label}</p>
        </header>
        <main className="mx-auto max-w-6xl min-w-0 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
          <Outlet context={{ role: 'admin', unit } satisfies DashboardOutletContext} />
        </main>
      </div>
      <Toaster position="bottom-right" richColors />
    </div>
  );
}

import { Link } from 'react-router';

import { authUserContext, requireRoleMiddleware } from '@/middleware/auth.server';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  UNASSIGNED_DEPARTMENT_LABEL,
} from '@/constants/users';

import { Briefcase, Building2, CalendarClock, ClipboardList, IdCard, Radio } from 'lucide-react';

import type { Route } from './+types/overview';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['employee'])];

export async function loader({ context }: Route.LoaderArgs) {
  return { currentUser: context.get(authUserContext) };
}

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.employeeOverview.label} Pegawai — Si Akoor` },
];

export default function EmployeeOverview({ loaderData }: Route.ComponentProps) {
  const { currentUser } = loaderData;
  const departmentLabel = currentUser.department
    ? DEPARTMENT_LABELS[currentUser.department]
    : UNASSIGNED_DEPARTMENT_LABEL;

  return (
    <div className="min-w-0 space-y-6 text-neutral-900">
      <section
        className={`${DASHBOARD_PANEL_CLASS} flex flex-wrap items-center justify-between gap-4 sm:p-6`}
        aria-labelledby="employee-overview-heading"
      >
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-2">
            <Badge className="bg-accent-amber/25 border-transparent text-neutral-900">
              Portal Pegawai
            </Badge>
            <Badge className="border-transparent bg-neutral-100 text-neutral-900">
              {EMPLOYEE_TYPE_LABELS[currentUser.employeeType]}
            </Badge>
          </div>
          <h1
            id="employee-overview-heading"
            className="text-base font-extrabold tracking-tight sm:text-lg"
          >
            Selamat datang, {currentUser.fullName}
          </h1>
          <p className="text-muted-foreground mt-1 text-xs">
            {departmentLabel} • Sekretariat DPRD Kabupaten Tapin
          </p>
        </div>

        <Link
          to={DASHBOARD_LINKS.survey.href}
          className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-neutral-800"
        >
          <Radio aria-hidden="true" className="size-3.5" />
          Buka Survei Kepuasan
        </Link>
      </section>

      <dl
        aria-label="Informasi kepegawaian pegawai"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className={DASHBOARD_PANEL_CLASS}>
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
            <IdCard aria-hidden="true" className="size-3.5 text-amber-600" />
            NIP
          </dt>
          <dd className="mt-3 text-sm font-extrabold text-neutral-900 tabular-nums">
            {currentUser.nip ?? 'Belum terdaftar'}
          </dd>
          <dd className="text-muted-foreground mt-1 text-xs">
            Status: {EMPLOYEE_TYPE_LABELS[currentUser.employeeType]}
          </dd>
        </div>

        <div className={DASHBOARD_PANEL_CLASS}>
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
            <Building2 aria-hidden="true" className="size-3.5 text-amber-600" />
            Bagian / Unit Kerja
          </dt>
          <dd className="mt-3 text-sm font-extrabold text-neutral-900">{departmentLabel}</dd>
          <dd className="text-muted-foreground mt-1 text-xs">Sekretariat DPRD Kab. Tapin</dd>
        </div>

        <div className={DASHBOARD_PANEL_CLASS}>
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
            <Briefcase aria-hidden="true" className="size-3.5 text-amber-600" />
            Jabatan
          </dt>
          <dd className="mt-3 text-sm font-extrabold text-neutral-900">
            {currentUser.position ?? '-'}
          </dd>
          <dd className="text-muted-foreground mt-1 text-xs">Akun @{currentUser.username}</dd>
        </div>

        <div className={DASHBOARD_PANEL_CLASS}>
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
            <CalendarClock aria-hidden="true" className="size-3.5 text-amber-600" />
            Jadwal Apel Rutin
          </dt>
          <dd className="mt-3 text-sm font-extrabold text-neutral-900 tabular-nums">07.30 WITA</dd>
          <dd className="text-muted-foreground mt-1 text-xs">Halaman Kantor DPRD Kab. Tapin</dd>
        </div>
      </dl>

      <section
        className={`${DASHBOARD_PANEL_CLASS} sm:p-6`}
        aria-labelledby="employee-history-heading"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="bg-accent-amber/20 grid size-10 shrink-0 place-items-center rounded-2xl text-neutral-900"
          >
            <ClipboardList className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="employee-history-heading" className="text-sm font-bold text-neutral-900">
              Riwayat Presensi Apel Pribadi
            </h2>
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
              Belum ada catatan presensi apel yang terhubung ke akun Anda. Rekap kehadiran pribadi
              akan tampil otomatis di halaman ini setelah modul pencatatan apel terintegrasi penuh
              dengan basis data.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

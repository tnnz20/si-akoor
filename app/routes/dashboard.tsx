import { useState } from 'react';

import { Link, useOutletContext } from 'react-router';
import { DASHBOARD_DIRECTIVES, DASHBOARD_TRENDS, getDashboardScope } from '~/constants/dashboard';
import type { DashboardOutletContext } from '~/layouts/dashboard-layout';

const panel = 'min-w-0 rounded-2xl border border-cream-border bg-cream-surface p-5 shadow-sm';
const badge = 'rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900';
const columns = [
  'Nama Pegawai',
  'Bagian / Unit Kerja',
  'Waktu Presensi',
  'Validasi Lokasi',
  'Status',
];

function AttendanceTrend() {
  const [trend, setTrend] = useState<(typeof DASHBOARD_TRENDS)[number]>(DASHBOARD_TRENDS[0]);

  return (
    <section
      className={`${panel} flex flex-col justify-between sm:p-6 xl:col-span-7`}
      aria-labelledby="dashboard-trend"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="dashboard-trend" className="text-sm font-bold">
            Tren Kedisiplinan Apel Pagi
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Persentase kehadiran tepat waktu Sekretariat DPRD
          </p>
        </div>
        <div
          role="group"
          aria-label="Tampilan grafik"
          className="border-cream-border bg-cream-sand inline-flex rounded-xl border p-1"
        >
          {DASHBOARD_TRENDS.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={trend === option}
              onClick={() => setTrend(option)}
              className="hover:bg-cream-surface aria-pressed:bg-cream-surface cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap aria-pressed:shadow-xs"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <ul
        className="border-cream-border bg-cream-canvas grid grid-cols-5 gap-1 rounded-xl border px-2 py-3 text-center sm:gap-3 sm:px-3"
        aria-label={trend.label}
      >
        {trend.bars.map(([label, value]) => (
          <li key={label} className="grid min-w-0 grid-rows-[8rem_auto] gap-2 text-xs">
            <div className="flex items-end justify-center">
              <div
                className="relative w-full max-w-14 rounded-t-md bg-emerald-700"
                style={{ height: `${value}%` }}
              >
                <span className="absolute inset-x-0 top-2 text-[0.625rem] font-bold text-white sm:text-xs">
                  {value}%
                </span>
              </div>
            </div>
            <span className="text-muted-foreground wrap-anywhere">{label}</span>
          </li>
        ))}
      </ul>
      <div className="border-cream-border mt-4 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs">
        <span>
          Target Ketertiban TPP: <strong>90.0%</strong>
        </span>
        <span className="font-bold text-emerald-800 dark:text-emerald-300">{trend.summary}</span>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { unit } = useOutletContext<DashboardOutletContext>();
  const { label: scope, attendance, kpis } = getDashboardScope(unit);
  return (
    <div className="min-w-0 space-y-6 text-stone-900">
      <section
        className={`${panel} flex flex-wrap items-center justify-between gap-4 sm:p-6`}
        aria-labelledby="dashboard-overview"
      >
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <span className={badge}>Apel Pagi Selesai Direkap</span>
            <span className="bg-cream-sand rounded-full px-2.5 py-1 text-xs font-semibold">
              Cakupan: {scope}
            </span>
            <span className="bg-cream-sand rounded-full px-2.5 py-1 text-xs font-semibold">
              Data Demo
            </span>
          </div>
          <h1
            id="dashboard-overview"
            className="text-base font-extrabold tracking-tight sm:text-lg"
          >
            Ringkasan Apel & Koordinasi
          </h1>
          <p className="text-muted-foreground mt-1 text-xs">
            <time dateTime="2026-10-05">Senin, 5 Oktober 2026</time> • Halaman Kantor DPRD Kabupaten
            Tapin
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            to="#presensi"
            className="border-cream-border bg-cream-sand hover:bg-cream-hover rounded-xl border px-3.5 py-2.5 whitespace-nowrap"
          >
            Lihat Presensi
          </Link>
          <Link
            to="/dashboard/survey"
            className="rounded-xl bg-emerald-700 px-3.5 py-2.5 whitespace-nowrap text-white hover:bg-emerald-800"
          >
            Buka Survei
          </Link>
        </div>
      </section>

      <dl aria-label="Indikator apel pagi" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, badge: note, detail }) => (
          <div key={label} className={panel}>
            <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
            <dd className="mt-3 flex flex-wrap items-baseline gap-2">
              <strong className="text-2xl font-extrabold tabular-nums">{value}</strong>
              {note ? (
                <span className={note === 'Pegawai' ? 'text-muted-foreground text-xs' : badge}>
                  {note}
                </span>
              ) : null}
            </dd>
            <dd className="text-muted-foreground mt-1 text-xs">{detail}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-12">
        <AttendanceTrend />
        <section className={`${panel} sm:p-6 xl:col-span-5`} aria-labelledby="dashboard-directives">
          <h2 id="dashboard-directives" className="text-sm font-bold">
            Tindak Lanjut Arahan Apel
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Prioritas instruksi Sekretaris DPRD hari ini
          </p>
          <ul className="mt-4 space-y-3">
            {DASHBOARD_DIRECTIVES.map(({ title, unit, deadline, progress, status }) => (
              <li key={title} className="border-cream-border bg-cream-canvas rounded-xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-xs font-bold">{title}</h3>
                  <span className={badge}>{status}</span>
                </div>
                <p className="text-muted-foreground mt-1 text-xs">
                  {unit} • {deadline}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <progress
                    aria-label={title}
                    value={progress}
                    max={100}
                    className="[&::-webkit-progress-bar]:bg-cream-sand h-1.5 min-w-0 flex-1 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-emerald-700 [&::-webkit-progress-value]:bg-emerald-700"
                  />
                  <span className="text-xs font-semibold tabular-nums">{progress}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section
        id="presensi"
        className={`${panel} scroll-mt-24 sm:p-6`}
        aria-labelledby="dashboard-attendance"
      >
        <h2 id="dashboard-attendance" className="text-sm font-bold">
          Rekap Kehadiran Apel Hari Ini
        </h2>
        <p className="text-muted-foreground mt-1 text-xs">
          Contoh data geotagging untuk evaluasi TPP
        </p>
        <div
          role="region"
          aria-labelledby="dashboard-attendance"
          tabIndex={0}
          className="border-cream-border mt-4 overflow-x-auto rounded-xl border"
        >
          <table
            className="w-full text-left text-xs whitespace-nowrap"
            aria-labelledby="dashboard-attendance"
          >
            <thead className="bg-cream-sand text-muted-foreground tracking-wide uppercase">
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col" className="px-4 py-3 last:text-right">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-cream-border divide-y">
              {attendance.map(([name, unit, time, location, status]) => (
                <tr key={name}>
                  <th scope="row" className="px-4 py-3 font-bold">
                    {name}
                  </th>
                  <td className="px-4 py-3">{unit}</td>
                  <td className="px-4 py-3 tabular-nums">{time}</td>
                  <td className="px-4 py-3">{location}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={
                        status === 'Tepat Waktu'
                          ? badge
                          : `rounded-full px-2.5 py-1 font-semibold ${status === 'Dinas Luar' ? 'bg-sky-100 text-sky-900' : 'bg-amber-100 text-amber-900'}`
                      }
                    >
                      {status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

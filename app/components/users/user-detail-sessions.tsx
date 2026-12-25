import { formatUnixTimestamp } from '@/lib/utils';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

import type { UserDetail } from '@/types/users';

import { Clock, MonitorSmartphone } from 'lucide-react';

interface UserDetailSessionsProps {
  user: UserDetail;
}

export function UserDetailSessions({ user }: UserDetailSessionsProps) {
  return (
    <section className={`${DASHBOARD_PANEL_CLASS} sm:p-6`} aria-labelledby="sessions-info-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="sessions-info-heading" className="text-sm font-bold text-neutral-900">
            Aktivitas & Sesi Aktif
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Riwayat login terakhir dan perangkat yang sedang aktif (maks. 10 sesi terbaru).
          </p>
        </div>
        <Badge className="border-transparent bg-neutral-100 text-neutral-900 tabular-nums">
          {user.activeSessionCount} Sesi Aktif
        </Badge>
      </div>

      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
        <div className="border-rule bg-paper rounded-2xl border p-3.5">
          <dt className="text-muted-foreground flex items-center gap-1.5 font-medium">
            <Clock aria-hidden="true" className="size-3.5 text-amber-600" />
            Login Terakhir
          </dt>
          <dd className="mt-1 font-bold text-neutral-900">
            {formatUnixTimestamp(user.lastLoginAt, 'Belum pernah')}
          </dd>
        </div>
        <div className="border-rule bg-paper rounded-2xl border p-3.5">
          <dt className="text-muted-foreground font-medium">Dibuat Pada</dt>
          <dd className="mt-1 font-bold text-neutral-900">{formatUnixTimestamp(user.createdAt)}</dd>
        </div>
        <div className="border-rule bg-paper rounded-2xl border p-3.5">
          <dt className="text-muted-foreground font-medium">Diperbarui Pada</dt>
          <dd className="mt-1 font-bold text-neutral-900">{formatUnixTimestamp(user.updatedAt)}</dd>
        </div>
      </dl>

      {user.activeSessions.length === 0 ? (
        <Empty className="border-rule bg-paper mt-4 rounded-2xl border border-dashed py-8 md:py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MonitorSmartphone aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm font-bold">Tidak Ada Sesi Aktif</EmptyTitle>
            <EmptyDescription className="text-xs">
              Pengguna ini tidak memiliki sesi perangkat yang sedang aktif saat ini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="mt-4 space-y-2">
          {user.activeSessions.map((session) => (
            <li
              key={session.id}
              className="border-rule bg-paper flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="bg-accent-amber/20 grid size-8 shrink-0 place-items-center rounded-lg text-neutral-900"
                >
                  <MonitorSmartphone className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="max-w-md truncate font-semibold text-neutral-900">
                    {session.userAgent ?? 'Perangkat tidak diketahui'}
                  </p>
                  <p className="text-muted-foreground text-xs-tight tabular-nums">
                    IP: {session.ipAddress ?? '-'} · Aktif terakhir{' '}
                    {formatUnixTimestamp(session.lastUsedAt)} · Kedaluwarsa{' '}
                    {formatUnixTimestamp(session.expiresAt)}
                  </p>
                </div>
              </div>
              <Badge className="border-transparent bg-neutral-100 text-neutral-800">
                {session.remember ? 'Sesi Persisten' : 'Sesi Sementara'}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

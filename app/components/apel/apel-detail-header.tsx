import { useEffect, useRef } from 'react';

import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import { formatApelDate, formatApelWeekday } from '@/lib/apel';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import type { ApelActionData, ApelSessionDetail } from '@/types/apel';

import { APEL_SESSION_STATUS_LABELS } from '@/constants/apel';

import { CalendarDays, Eye, EyeOff, Loader2, Pencil, Trash2 } from 'lucide-react';

interface ApelDetailHeaderProps {
  session: ApelSessionDetail;
  isAdmin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function ApelDetailHeader({ session, isAdmin, onEdit, onDelete }: ApelDetailHeaderProps) {
  const statusFetcher = useFetcher<ApelActionData>();
  const prevStateRef = useRef(statusFetcher.state);
  const isToggling = statusFetcher.state !== 'idle';

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = statusFetcher.state;

    if (prevState !== 'idle' && statusFetcher.state === 'idle' && statusFetcher.data) {
      if (statusFetcher.data.intent !== 'toggle-status') return;
      if (statusFetcher.data.ok) {
        toast.success(statusFetcher.data.message);
      } else {
        toast.error('Gagal mengubah status apel', { description: statusFetcher.data.error });
      }
    }
  }, [statusFetcher.state, statusFetcher.data]);

  function handleToggleStatus() {
    const nextStatus = session.status === 'published' ? 'draft' : 'published';
    const formData = new FormData();
    formData.set('intent', 'toggle-status');
    formData.set('sessionId', session.id);
    formData.set('status', nextStatus);
    void statusFetcher.submit(formData, { method: 'post' });
  }

  const recordedCount =
    session.counts.present + session.counts.excused + session.counts.sick + session.counts.duty;

  return (
    <section className="bg-paper-dark overflow-hidden rounded-3xl border border-neutral-800 p-6 text-white shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="bg-accent-amber grid size-14 shrink-0 place-items-center rounded-2xl text-neutral-900 shadow-sm sm:size-16"
          >
            <CalendarDays className="size-7" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                className={
                  session.status === 'published'
                    ? 'text-xs-tight border-transparent bg-emerald-400/20 px-2.5 py-0.5 font-semibold text-emerald-100'
                    : 'text-xs-tight bg-accent-amber/20 text-accent-amber border-transparent px-2.5 py-0.5 font-semibold'
                }
              >
                {APEL_SESSION_STATUS_LABELS[session.status]}
              </Badge>
              <Badge className="text-xs-tight border-transparent bg-white/10 px-2.5 py-0.5 font-medium text-neutral-200 tabular-nums">
                {recordedCount}/{session.counts.total} Pegawai Terdata
              </Badge>
            </div>
            <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">{session.title}</h1>
            <p className="text-xs text-neutral-300">
              {formatApelWeekday(session.apelDate)}, {formatApelDate(session.apelDate)}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={isToggling}
              onClick={handleToggleStatus}
              className="bg-accent-amber rounded-xl text-xs font-bold text-neutral-900 hover:bg-amber-400"
            >
              {isToggling ? (
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              ) : session.status === 'published' ? (
                <EyeOff aria-hidden="true" className="size-3.5" />
              ) : (
                <Eye aria-hidden="true" className="size-3.5" />
              )}
              {session.status === 'published' ? 'Kembalikan ke Draf' : 'Publikasikan'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onEdit}
              className="rounded-xl border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
            >
              <Pencil aria-hidden="true" className="size-3.5" />
              Edit Apel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={onDelete}
              className="rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              Hapus
            </Button>
          </div>
        ) : null}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4 text-xs sm:grid-cols-5">
        <div className="rounded-2xl bg-white/5 px-3 py-2.5">
          <dt className="text-neutral-300">Hadir</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-emerald-300 tabular-nums">
            {session.counts.present}
          </dd>
        </div>
        <div className="rounded-2xl bg-white/5 px-3 py-2.5">
          <dt className="text-neutral-300">Izin</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-amber-300 tabular-nums">
            {session.counts.excused}
          </dd>
        </div>
        <div className="rounded-2xl bg-white/5 px-3 py-2.5">
          <dt className="text-neutral-300">Sakit</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-rose-300 tabular-nums">
            {session.counts.sick}
          </dd>
        </div>
        <div className="rounded-2xl bg-white/5 px-3 py-2.5">
          <dt className="text-neutral-300">TL (Tugas Luar)</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-sky-300 tabular-nums">
            {session.counts.duty}
          </dd>
        </div>
        <div className="col-span-2 rounded-2xl bg-white/5 px-3 py-2.5 sm:col-span-1">
          <dt className="text-neutral-300">Belum diisi</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-neutral-100 tabular-nums">
            {session.counts.unset}
          </dd>
        </div>
      </dl>
    </section>
  );
}

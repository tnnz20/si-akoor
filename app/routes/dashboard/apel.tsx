import { useCallback, useEffect, useRef, useState } from 'react';

import { parseApelListQuery } from '@/schema/apel';
import { data, useFetcher } from 'react-router';

import { getActiveTranscriptionMode } from '@/lib/apel-transcription.server';
import { executeApelSessionAction, listApelSessions } from '@/lib/apel.server';

import { authUserContext } from '@/middleware/auth.server';

import { ApelTable } from '@/components/apel/apel-table';
import { CreateApelDialog } from '@/components/apel/create-apel-dialog';
import { DeleteApelDialog } from '@/components/apel/delete-apel-dialog';
import { EditApelDialog } from '@/components/apel/edit-apel-dialog';
import { useApelActionFeedback } from '@/components/apel/use-apel-action-feedback';
import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';

import type { ApelActionData, ApelSessionListItem, TranscriptionMode } from '@/types/apel';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import { CalendarPlus } from 'lucide-react';

import type { Route } from './+types/apel';

export async function loader({ request, context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const isAdmin = currentUser.role === 'admin';
  const url = new URL(request.url);
  const parsedQuery = parseApelListQuery(url.searchParams, isAdmin);
  const result = await listApelSessions(parsedQuery, { includeDrafts: isAdmin });

  return {
    ...result,
    query: {
      ...parsedQuery,
      page: result.page,
    },
    isAdmin,
    transcriptionMode: getActiveTranscriptionMode(),
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  const currentUser = context.get(authUserContext);
  const formData = await request.formData();
  const intent = String(formData.get('intent') ?? '');

  if (currentUser.role !== 'admin') {
    return data<ApelActionData>(
      {
        ok: false,
        intent:
          intent === 'edit-session' || intent === 'toggle-status' || intent === 'delete-session'
            ? intent
            : 'create-session',
        error: 'Hanya administrator yang dapat mengelola kegiatan apel.',
      },
      { status: 403 }
    );
  }

  if (
    intent === 'create-session' ||
    intent === 'edit-session' ||
    intent === 'toggle-status' ||
    intent === 'delete-session'
  ) {
    const { status, payload } = await executeApelSessionAction({
      intent,
      formData,
      actorUserId: currentUser.id,
    });
    return data<ApelActionData>(payload, { status });
  }

  return data<ApelActionData>(
    { ok: false, intent: 'create-session', error: 'Aksi tidak dikenali.' },
    { status: 400 }
  );
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: `${
      loaderData?.isAdmin ? DASHBOARD_LINKS.apel.label : DASHBOARD_LINKS.employeeApel.label
    } — Si Akoor`,
  },
];

type DialogTarget = {
  kind: 'edit' | 'delete';
  session: ApelSessionListItem;
} | null;

const TRANSCRIPTION_KPI_DETAIL_TEXT: Record<TranscriptionMode, string> = {
  hybrid: 'Gemini / Whisper / input manual',
  gemini: 'Hasil Gemini / input manual',
  whisper: 'Hasil Whisper / input manual',
  disabled: 'Input manual (transkripsi nonaktif)',
};

export default function ApelPage({ loaderData }: Route.ComponentProps) {
  const { items, totalFiltered, totalPages, summary, query, isAdmin, transcriptionMode } =
    loaderData;
  const [createOpen, setCreateOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<DialogTarget>(null);
  const openRafRef = useRef<number | undefined>(undefined);

  const statusFetcher = useFetcher<ApelActionData>();

  useEffect(() => {
    return () => {
      if (openRafRef.current !== undefined) {
        cancelAnimationFrame(openRafRef.current);
      }
    };
  }, []);

  useApelActionFeedback({
    fetcher: statusFetcher,
    intent: 'toggle-status',
    errorTitle: 'Gagal mengubah status apel',
  });

  const handleCloseDialog = useCallback(() => {
    setDialogTarget(null);
  }, []);

  function openActionDialog(kind: 'edit' | 'delete', session: ApelSessionListItem) {
    if (openRafRef.current !== undefined) {
      cancelAnimationFrame(openRafRef.current);
    }
    openRafRef.current = requestAnimationFrame(() => {
      openRafRef.current = undefined;
      setDialogTarget({ kind, session });
    });
  }

  function handleToggleStatus(session: ApelSessionListItem) {
    const formData = new FormData();
    formData.set('intent', 'toggle-status');
    formData.set('sessionId', session.id);
    formData.set('status', session.status === 'published' ? 'draft' : 'published');
    void statusFetcher.submit(formData, { method: 'post' });
  }

  const kpiCards = isAdmin
    ? [
        {
          label: 'Total Kegiatan Apel',
          value: String(summary.totalSessions),
          detail: `${summary.publishedCount} dipublikasikan · ${summary.draftCount} draf`,
        },
        {
          label: 'Rata-Rata Kehadiran',
          value: `${summary.averageAttendanceRate}%`,
          detail: 'Dari pegawai aktif tercatat',
        },
        {
          label: 'Rekaman Audio',
          value: String(summary.withAudioCount),
          detail: 'Sesi memiliki audio MP3/WAV',
        },
        {
          label: 'Transkrip Tersedia',
          value: String(summary.transcribedCount),
          detail: TRANSCRIPTION_KPI_DETAIL_TEXT[transcriptionMode],
        },
      ]
    : [
        {
          label: 'Kegiatan Dipublikasikan',
          value: String(summary.totalSessions),
          detail: 'Tersedia untuk dilihat seluruh pegawai',
        },
        {
          label: 'Rata-Rata Kehadiran',
          value: `${summary.averageAttendanceRate}%`,
          detail: 'Persentase pegawai hadir',
        },
        {
          label: 'Rekaman Audio',
          value: String(summary.withAudioCount),
          detail: 'Dapat diputar di halaman detail',
        },
        {
          label: 'Transkrip Arahan',
          value: String(summary.transcribedCount),
          detail: 'Ringkasan rekaman siap dibaca',
        },
      ];

  return (
    <div className="min-w-0 space-y-5 text-neutral-900">
      <div className="space-y-1">
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {isAdmin ? DASHBOARD_LINKS.apel.label : DASHBOARD_LINKS.employeeApel.label}
        </h1>
        <p className="text-xs text-neutral-600 sm:text-sm">
          {isAdmin
            ? 'Buat sesi apel baru, kelola kehadiran pegawai (Hadir, Izin, Sakit, TL), unggah rekaman audio, dan atur publikasi.'
            : 'Pantau daftar kegiatan apel pagi yang telah dipublikasikan beserta rekaman audio, transkrip, dan rekap presensi pegawai.'}
        </p>
      </div>

      <dl aria-label="Ringkasan kegiatan apel" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map(({ label, value, detail }) => (
          <div key={label} className={DASHBOARD_PANEL_CLASS}>
            <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
            <dd className="mt-2.5 text-2xl font-extrabold text-neutral-900 tabular-nums">
              {value}
            </dd>
            <dd className="text-muted-foreground mt-1 text-xs">{detail}</dd>
          </div>
        ))}
      </dl>

      <section
        aria-labelledby="apel-list-heading"
        className="border-rule bg-paper-card min-w-0 rounded-3xl border p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="apel-list-heading" className="text-sm font-bold text-neutral-900 sm:text-base">
              Daftar Kegiatan Apel
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              {isAdmin
                ? 'Klik judul atau menu aksi untuk mengelola presensi pegawai, audio, dan transkrip.'
                : 'Klik Lihat Detail untuk memutar audio, membaca transkrip, dan mencari status kehadiran pegawai.'}
            </p>
          </div>
          {isAdmin ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="rounded-xl bg-neutral-900 text-xs font-semibold whitespace-nowrap text-white hover:bg-neutral-800 sm:text-sm"
            >
              <CalendarPlus aria-hidden="true" className="size-4" />
              Tambah Kegiatan Apel
            </Button>
          ) : null}
        </div>

        <ApelTable
          items={items}
          totalFiltered={totalFiltered}
          totalPages={totalPages}
          query={query}
          isAdmin={isAdmin}
          onEdit={(session) => openActionDialog('edit', session)}
          onToggleStatus={handleToggleStatus}
          onDelete={(session) => openActionDialog('delete', session)}
        />
      </section>

      {isAdmin ? (
        <>
          <CreateApelDialog open={createOpen} onOpenChange={setCreateOpen} />
          <EditApelDialog
            session={dialogTarget?.kind === 'edit' ? dialogTarget.session : null}
            open={dialogTarget?.kind === 'edit'}
            onOpenChange={(open) => {
              if (!open) handleCloseDialog();
            }}
          />
          <DeleteApelDialog
            session={dialogTarget?.kind === 'delete' ? dialogTarget.session : null}
            open={dialogTarget?.kind === 'delete'}
            onOpenChange={(open) => {
              if (!open) handleCloseDialog();
            }}
          />
        </>
      ) : null}
    </div>
  );
}

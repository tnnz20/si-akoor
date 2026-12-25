import { useEffect, useRef, useState } from 'react';

import {
  createApelSessionSchema,
  deleteApelSessionSchema,
  editApelSessionSchema,
  extractApelFieldErrors,
  parseApelListQuery,
  toggleApelStatusSchema,
} from '@/schema/apel';
import { data, useFetcher } from 'react-router';
import { toast } from 'sonner';

import { parseWitaIsoDateToEpochMs } from '@/lib/apel';
import {
  createApelSession,
  deleteApelSession,
  listApelSessions,
  updateApelSession,
  updateApelSessionStatus,
} from '@/lib/apel.server';

import { authUserContext } from '@/middleware/auth.server';

import { ApelTable } from '@/components/apel/apel-table';
import { CreateApelDialog } from '@/components/apel/create-apel-dialog';
import { DeleteApelDialog } from '@/components/apel/delete-apel-dialog';
import { EditApelDialog } from '@/components/apel/edit-apel-dialog';
import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';

import type { ApelActionData, ApelSessionListItem } from '@/types/apel';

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

  if (intent === 'create-session') {
    const parsed = createApelSessionSchema.safeParse({
      title: String(formData.get('title') ?? ''),
      apelDate: String(formData.get('apelDate') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent: 'create-session',
          error: 'Mohon periksa kembali judul dan tanggal apel.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const apelDateMs = parseWitaIsoDateToEpochMs(parsed.data.apelDate);
    if (apelDateMs === null) {
      return data<ApelActionData>(
        {
          ok: false,
          intent: 'create-session',
          error: 'Format tanggal apel tidak valid.',
          fieldErrors: { apelDate: 'Format tanggal apel tidak valid.' },
        },
        { status: 400 }
      );
    }

    const result = await createApelSession(parsed.data.title, apelDateMs, currentUser.id);
    return data<ApelActionData>(
      result.ok
        ? {
            ok: true,
            intent: 'create-session',
            message: result.message,
            sessionId: result.sessionId,
          }
        : {
            ok: false,
            intent: 'create-session',
            error: result.error,
            fieldErrors: result.fieldErrors,
          },
      { status: result.ok ? 201 : result.status }
    );
  }

  if (intent === 'edit-session') {
    const parsed = editApelSessionSchema.safeParse({
      sessionId: String(formData.get('sessionId') ?? ''),
      title: String(formData.get('title') ?? ''),
      apelDate: String(formData.get('apelDate') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent: 'edit-session',
          error: 'Mohon periksa kembali judul dan tanggal apel.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const apelDateMs = parseWitaIsoDateToEpochMs(parsed.data.apelDate);
    if (apelDateMs === null) {
      return data<ApelActionData>(
        {
          ok: false,
          intent: 'edit-session',
          error: 'Format tanggal apel tidak valid.',
          fieldErrors: { apelDate: 'Format tanggal apel tidak valid.' },
        },
        { status: 400 }
      );
    }

    const result = await updateApelSession(parsed.data.sessionId, parsed.data.title, apelDateMs);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent: 'edit-session', message: result.message, sessionId: result.sessionId }
        : {
            ok: false,
            intent: 'edit-session',
            error: result.error,
            fieldErrors: result.fieldErrors,
          },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'toggle-status') {
    const parsed = toggleApelStatusSchema.safeParse({
      sessionId: String(formData.get('sessionId') ?? ''),
      status: String(formData.get('status') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        { ok: false, intent: 'toggle-status', error: 'Permintaan perubahan status tidak valid.' },
        { status: 400 }
      );
    }

    const result = await updateApelSessionStatus(parsed.data.sessionId, parsed.data.status);
    return data<ApelActionData>(
      result.ok
        ? {
            ok: true,
            intent: 'toggle-status',
            message: result.message,
            sessionId: result.sessionId,
          }
        : { ok: false, intent: 'toggle-status', error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'delete-session') {
    const parsed = deleteApelSessionSchema.safeParse({
      sessionId: String(formData.get('sessionId') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        { ok: false, intent: 'delete-session', error: 'ID kegiatan apel tidak valid.' },
        { status: 400 }
      );
    }

    const result = await deleteApelSession(parsed.data.sessionId);
    return data<ApelActionData>(
      result.ok
        ? {
            ok: true,
            intent: 'delete-session',
            message: result.message,
            sessionId: result.sessionId,
          }
        : { ok: false, intent: 'delete-session', error: result.error },
      { status: result.ok ? 200 : result.status }
    );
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

export default function ApelPage({ loaderData }: Route.ComponentProps) {
  const { items, totalFiltered, totalPages, summary, query, isAdmin } = loaderData;
  const [createOpen, setCreateOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<DialogTarget>(null);
  const openRafRef = useRef<number | undefined>(undefined);

  const statusFetcher = useFetcher<ApelActionData>();
  const statusStateRef = useRef(statusFetcher.state);

  useEffect(() => {
    return () => {
      if (openRafRef.current !== undefined) {
        cancelAnimationFrame(openRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prev = statusStateRef.current;
    statusStateRef.current = statusFetcher.state;
    if (prev !== 'idle' && statusFetcher.state === 'idle' && statusFetcher.data) {
      if (statusFetcher.data.intent !== 'toggle-status') return;
      if (statusFetcher.data.ok) {
        toast.success(statusFetcher.data.message);
      } else {
        toast.error('Gagal mengubah status apel', { description: statusFetcher.data.error });
      }
    }
  }, [statusFetcher.state, statusFetcher.data]);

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
          detail: 'Hasil Whisper / input manual',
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
              if (!open) setDialogTarget(null);
            }}
          />
          <DeleteApelDialog
            session={dialogTarget?.kind === 'delete' ? dialogTarget.session : null}
            open={dialogTarget?.kind === 'delete'}
            onOpenChange={(open) => {
              if (!open) setDialogTarget(null);
            }}
          />
        </>
      ) : null}
    </div>
  );
}

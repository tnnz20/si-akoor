import { useState } from 'react';

import {
  bulkAttendanceSchema,
  deleteApelSessionSchema,
  editApelSessionSchema,
  extractApelFieldErrors,
  parseApelDetailQuery,
  saveTranscriptSchema,
  toggleApelStatusSchema,
  updateAttendanceSchema,
} from '@/schema/apel';
import { Link, type ShouldRevalidateFunctionArgs, data, useNavigate } from 'react-router';

import { parseWitaIsoDateToEpochMs } from '@/lib/apel';
import { resolveApelAudioMaxBytes } from '@/lib/apel-audio.server';
import { isWhisperEnabled } from '@/lib/apel-transcription.server';
import {
  attachApelAudio,
  bulkUpsertApelAttendance,
  deleteApelSession,
  getApelSessionDetail,
  removeApelAudio,
  retryApelTranscription,
  saveApelTranscript,
  updateApelSession,
  updateApelSessionStatus,
  upsertApelAttendance,
} from '@/lib/apel.server';

import { authUserContext } from '@/middleware/auth.server';

import { ApelAttendanceTable } from '@/components/apel/apel-attendance-table';
import { ApelAudioTranscriptSection } from '@/components/apel/apel-audio-transcript-section';
import { ApelDetailHeader } from '@/components/apel/apel-detail-header';
import { DeleteApelDialog } from '@/components/apel/delete-apel-dialog';
import { EditApelDialog } from '@/components/apel/edit-apel-dialog';
import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';

import type { ApelActionData, ApelActionIntent } from '@/types/apel';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import { ArrowLeft } from 'lucide-react';

import type { Route } from './+types/apel-detail';

const DETAIL_INTENTS: readonly ApelActionIntent[] = [
  'edit-session',
  'toggle-status',
  'delete-session',
  'upload-audio',
  'delete-audio',
  'transcribe-audio',
  'save-transcript',
  'update-attendance',
  'bulk-attendance',
];

function parseIntent(raw: string): ApelActionIntent {
  return DETAIL_INTENTS.find((intent) => intent === raw) ?? 'update-attendance';
}

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const isAdmin = currentUser.role === 'admin';
  const url = new URL(request.url);
  const query = parseApelDetailQuery(url.searchParams);
  const session = await getApelSessionDetail(params.id, query, { includeDrafts: isAdmin });

  if (!session) {
    return data(
      {
        session: null,
        query,
        isAdmin,
        maxAudioBytes: resolveApelAudioMaxBytes(),
        whisperEnabled: isWhisperEnabled(),
      },
      { status: 404 }
    );
  }

  return {
    session,
    query,
    isAdmin,
    maxAudioBytes: resolveApelAudioMaxBytes(),
    whisperEnabled: isWhisperEnabled(),
  };
}

function isSuccessfulDeleteSession(result: unknown): boolean {
  return (
    typeof result === 'object' &&
    result !== null &&
    'ok' in result &&
    result.ok === true &&
    'intent' in result &&
    result.intent === 'delete-session'
  );
}

/**
 * Skip loader revalidation after deleting this apel session so DeleteApelDialog stays mounted
 * long enough to show its success toast and redirect back to /dashboard/apel cleanly.
 */
export function shouldRevalidate({
  actionResult,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (isSuccessfulDeleteSession(actionResult)) {
    return false;
  }
  return defaultShouldRevalidate;
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const currentUser = context.get(authUserContext);
  const sessionId = params.id;

  if (currentUser.role !== 'admin') {
    return data<ApelActionData>(
      {
        ok: false,
        intent: 'update-attendance',
        error: 'Hanya administrator yang dapat mengubah data kegiatan apel.',
      },
      { status: 403 }
    );
  }

  // Guard oversized multipart payloads before buffering FormData into memory.
  const contentType = request.headers.get('Content-Type') ?? '';
  if (contentType.includes('multipart/form-data')) {
    const maxBytes = resolveApelAudioMaxBytes();
    const contentLength = Number(request.headers.get('Content-Length') ?? '0');
    const overheadAllowance = 1 * 1024 * 1024;
    if (Number.isFinite(contentLength) && contentLength > maxBytes + overheadAllowance) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      return data<ApelActionData>(
        {
          ok: false,
          intent: 'upload-audio',
          error: `Ukuran berkas audio melebihi batas ${maxMb} MB.`,
          fieldErrors: { audio: `Ukuran berkas audio melebihi batas ${maxMb} MB.` },
        },
        { status: 413 }
      );
    }
  }

  const formData = await request.formData();
  const intent = parseIntent(String(formData.get('intent') ?? ''));

  if (intent === 'edit-session') {
    const parsed = editApelSessionSchema.safeParse({
      sessionId,
      title: String(formData.get('title') ?? ''),
      apelDate: String(formData.get('apelDate') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent,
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
          intent,
          error: 'Format tanggal apel tidak valid.',
          fieldErrors: { apelDate: 'Format tanggal apel tidak valid.' },
        },
        { status: 400 }
      );
    }

    const result = await updateApelSession(sessionId, parsed.data.title, apelDateMs);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'toggle-status') {
    const parsed = toggleApelStatusSchema.safeParse({
      sessionId,
      status: String(formData.get('status') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        { ok: false, intent, error: 'Permintaan perubahan status tidak valid.' },
        { status: 400 }
      );
    }

    const result = await updateApelSessionStatus(sessionId, parsed.data.status);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'delete-session') {
    const parsed = deleteApelSessionSchema.safeParse({ sessionId });
    if (!parsed.success) {
      return data<ApelActionData>(
        { ok: false, intent, error: 'ID kegiatan apel tidak valid.' },
        { status: 400 }
      );
    }

    const result = await deleteApelSession(sessionId);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'upload-audio') {
    const entry = formData.get('audio');
    if (!(entry instanceof File)) {
      return data<ApelActionData>(
        { ok: false, intent, error: 'Pilih berkas audio MP3 atau WAV terlebih dahulu.' },
        { status: 400 }
      );
    }

    const result = await attachApelAudio(sessionId, entry);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'delete-audio') {
    const result = await removeApelAudio(sessionId);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'transcribe-audio') {
    const result = await retryApelTranscription(sessionId);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'save-transcript') {
    const parsed = saveTranscriptSchema.safeParse({
      sessionId,
      transcript: String(formData.get('transcript') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent,
          error: 'Mohon periksa kembali isi transkrip.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const result = await saveApelTranscript(sessionId, parsed.data.transcript);
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'update-attendance') {
    const parsed = updateAttendanceSchema.safeParse({
      userId: String(formData.get('userId') ?? ''),
      status: String(formData.get('status') ?? ''),
      reason: String(formData.get('reason') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent,
          error: parsed.error.issues[0]?.message ?? 'Data presensi tidak valid.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const result = await upsertApelAttendance(
      sessionId,
      parsed.data.userId,
      parsed.data.status,
      parsed.data.reason,
      currentUser.id
    );
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  if (intent === 'bulk-attendance') {
    const parsed = bulkAttendanceSchema.safeParse({
      userIds: formData.getAll('userIds').map((item) => String(item)),
      status: String(formData.get('status') ?? ''),
      reason: String(formData.get('reason') ?? ''),
    });
    if (!parsed.success) {
      return data<ApelActionData>(
        {
          ok: false,
          intent,
          error: parsed.error.issues[0]?.message ?? 'Data presensi massal tidak valid.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const result = await bulkUpsertApelAttendance(
      sessionId,
      parsed.data.userIds,
      parsed.data.status,
      parsed.data.reason,
      currentUser.id
    );
    return data<ApelActionData>(
      result.ok
        ? { ok: true, intent, message: result.message, sessionId: result.sessionId }
        : { ok: false, intent, error: result.error },
      { status: result.ok ? 200 : result.status }
    );
  }

  return data<ApelActionData>(
    { ok: false, intent, error: 'Aksi tidak dikenali.' },
    { status: 400 }
  );
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: loaderData?.session
      ? `${loaderData.session.title} — Detail Apel — Si Akoor`
      : 'Kegiatan Apel Tidak Ditemukan — Si Akoor',
  },
];

export default function ApelDetailPage({ loaderData }: Route.ComponentProps) {
  const { session, query, isAdmin, maxAudioBytes, whisperEnabled } = loaderData;
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!session) {
    return (
      <div className="min-w-0 space-y-5 text-neutral-900">
        <Link
          to={DASHBOARD_LINKS.apel.href}
          className="border-rule bg-paper-card inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Apel
        </Link>

        <section className={`${DASHBOARD_PANEL_CLASS} py-12 text-center`}>
          <h1 className="text-lg font-extrabold text-neutral-900">Kegiatan Apel Tidak Ditemukan</h1>
          <p className="text-muted-foreground mx-auto mt-2 max-w-md text-xs sm:text-sm">
            Data kegiatan apel yang Anda cari tidak tersedia, belum dipublikasikan, atau telah
            dihapus dari sistem.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6 text-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={DASHBOARD_LINKS.apel.href}
          className="border-rule bg-paper-card inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke Daftar Apel
        </Link>
      </div>

      <ApelDetailHeader
        session={session}
        isAdmin={isAdmin}
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      />

      <ApelAudioTranscriptSection
        session={session}
        isAdmin={isAdmin}
        maxAudioBytes={maxAudioBytes}
        whisperEnabled={whisperEnabled}
      />

      <ApelAttendanceTable
        employees={session.employees}
        totalEmployees={session.counts.total}
        query={query}
        isAdmin={isAdmin}
      />

      {isAdmin ? (
        <>
          <EditApelDialog session={session} open={editOpen} onOpenChange={setEditOpen} />
          <DeleteApelDialog
            session={session}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={() => void navigate(DASHBOARD_LINKS.apel.href)}
          />
        </>
      ) : null}
    </div>
  );
}

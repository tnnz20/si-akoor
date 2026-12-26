import { db } from '@/db/index.server';
import {
  type ApelAttendanceStatus,
  type ApelSessionStatus,
  apelAttendances,
  apelSessions,
  userProfiles,
  users,
} from '@/db/schema/schema';
import {
  createApelSessionSchema,
  deleteApelSessionSchema,
  editApelSessionSchema,
  extractApelFieldErrors,
  toggleApelStatusSchema,
} from '@/schema/apel';
import { type SQL, and, asc, count, desc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import crypto from 'node:crypto';

import { getApelPeriodStartMs, parseWitaIsoDateToEpochMs } from '@/lib/apel';
import { deleteApelAudioFile, saveApelAudioFile } from '@/lib/apel-audio.server';
import { enqueueApelTranscription, isTranscriptionEnabled } from '@/lib/apel-transcription.server';
import { escapeLikePattern } from '@/lib/utils';

import type {
  ApelActionData,
  ApelAttendanceCounts,
  ApelAttendanceRowItem,
  ApelDetailQuery,
  ApelFieldErrors,
  ApelListQuery,
  ApelListResult,
  ApelSessionDetail,
  ApelSessionListItem,
  ApelSummaryKpis,
  AttendanceDisplayStatus,
} from '@/types/apel';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ApelMutationResult =
  | { ok: true; message: string; sessionId?: string }
  | {
      ok: false;
      status: 400 | 403 | 404 | 500;
      error: string;
      fieldErrors?: ApelFieldErrors;
    };

function computeAudioVersion(audioKey: string | null): string | null {
  if (!audioKey) return null;
  return crypto.createHash('sha256').update(audioKey).digest('hex').slice(0, 12);
}

function isUniqueApelDateConflict(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && typeof current === 'object' && current !== null; depth++) {
    const code = 'code' in current && typeof current.code === 'string' ? current.code : '';
    const constraint =
      'constraint' in current && typeof current.constraint === 'string'
        ? current.constraint
        : 'constraint_name' in current && typeof current.constraint_name === 'string'
          ? current.constraint_name
          : '';
    if (code === '23505' && constraint.includes('apel_sessions_apel_date')) {
      return true;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

function emptyCounts(total: number): ApelAttendanceCounts {
  return { present: 0, excused: 0, sick: 0, duty: 0, unset: total, total };
}

function buildListConditions(query: ApelListQuery, includeDrafts: boolean): SQL[] {
  const conditions: SQL[] = [];

  if (!includeDrafts) {
    conditions.push(eq(apelSessions.status, 'published'));
  } else if (query.status) {
    conditions.push(eq(apelSessions.status, query.status));
  }

  const periodStartMs = getApelPeriodStartMs(query.period);
  if (periodStartMs !== null) {
    conditions.push(gte(apelSessions.apelDate, periodStartMs));
  }

  if (query.q) {
    const pattern = `%${escapeLikePattern(query.q)}%`;
    conditions.push(sql`${apelSessions.title} ILIKE ${pattern} ESCAPE '\\'`);
  }

  return conditions;
}

async function getActiveEmployeeCount(): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(users)
    .where(and(eq(users.role, 'employee'), eq(users.isActive, true), isNull(users.deletedAt)));
  return Number(row?.total ?? 0);
}

export async function listApelSessions(
  query: ApelListQuery,
  options: { includeDrafts: boolean }
): Promise<ApelListResult> {
  const { includeDrafts } = options;
  const activeEmployeeCount = await getActiveEmployeeCount();

  const kpiWhere = includeDrafts ? undefined : eq(apelSessions.status, 'published');
  const [kpiAgg] = await db
    .select({
      totalSessions: count(),
      publishedCount: sql<number>`count(*) filter (where ${apelSessions.status} = 'published')::int`,
      draftCount: sql<number>`count(*) filter (where ${apelSessions.status} = 'draft')::int`,
      withAudioCount: sql<number>`count(*) filter (where ${apelSessions.audioKey} is not null)::int`,
      transcribedCount: sql<number>`count(*) filter (where ${apelSessions.transcriptStatus} = 'done')::int`,
    })
    .from(apelSessions)
    .where(kpiWhere);

  const visibleAttendanceTotals = await db
    .select({
      sessionId: apelAttendances.apelSessionId,
      present: sql<number>`count(*) filter (where ${apelAttendances.status} = 'present')::int`,
      markedInactiveOrDeleted: sql<number>`count(*) filter (where ${users.role} <> 'employee' or ${users.isActive} = false or ${users.deletedAt} is not null)::int`,
    })
    .from(apelAttendances)
    .innerJoin(apelSessions, eq(apelSessions.id, apelAttendances.apelSessionId))
    .innerJoin(users, eq(users.id, apelAttendances.userId))
    .where(kpiWhere)
    .groupBy(apelAttendances.apelSessionId);

  let rateSum = 0;
  let ratedSessions = 0;
  for (const row of visibleAttendanceTotals) {
    const denom = activeEmployeeCount + Number(row.markedInactiveOrDeleted ?? 0);
    if (denom > 0) {
      rateSum += (Number(row.present) / denom) * 100;
      ratedSessions++;
    }
  }

  const summary: ApelSummaryKpis = {
    totalSessions: Number(kpiAgg?.totalSessions ?? 0),
    publishedCount: Number(kpiAgg?.publishedCount ?? 0),
    draftCount: includeDrafts ? Number(kpiAgg?.draftCount ?? 0) : 0,
    withAudioCount: Number(kpiAgg?.withAudioCount ?? 0),
    transcribedCount: Number(kpiAgg?.transcribedCount ?? 0),
    averageAttendanceRate: ratedSessions > 0 ? Math.round(rateSum / ratedSessions) : 0,
  };

  const conditions = buildListConditions(query, includeDrafts);
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [filteredCountRow] = await db
    .select({ total: count() })
    .from(apelSessions)
    .where(whereClause);

  const totalFiltered = Number(filteredCountRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalFiltered / query.limit));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const offset = (safePage - 1) * query.limit;

  const sessionRows = await db
    .select({
      id: apelSessions.id,
      title: apelSessions.title,
      apelDate: apelSessions.apelDate,
      status: apelSessions.status,
      audioKey: apelSessions.audioKey,
      audioName: apelSessions.audioName,
      audioSize: apelSessions.audioSize,
      transcriptStatus: apelSessions.transcriptStatus,
      createdAt: apelSessions.createdAt,
      updatedAt: apelSessions.updatedAt,
    })
    .from(apelSessions)
    .where(whereClause)
    .orderBy(desc(apelSessions.apelDate), desc(apelSessions.id))
    .limit(query.limit)
    .offset(offset);

  const sessionIds = sessionRows.map((row) => row.id);
  const countsMap = new Map<string, ApelAttendanceCounts>();

  if (sessionIds.length > 0) {
    const groupedCounts = await db
      .select({
        sessionId: apelAttendances.apelSessionId,
        present: sql<number>`count(*) filter (where ${apelAttendances.status} = 'present')::int`,
        excused: sql<number>`count(*) filter (where ${apelAttendances.status} = 'excused')::int`,
        sick: sql<number>`count(*) filter (where ${apelAttendances.status} = 'sick')::int`,
        duty: sql<number>`count(*) filter (where ${apelAttendances.status} = 'duty')::int`,
        markedInactiveOrDeleted: sql<number>`count(*) filter (where ${users.role} <> 'employee' or ${users.isActive} = false or ${users.deletedAt} is not null)::int`,
      })
      .from(apelAttendances)
      .innerJoin(users, eq(users.id, apelAttendances.userId))
      .where(inArray(apelAttendances.apelSessionId, sessionIds))
      .groupBy(apelAttendances.apelSessionId);

    for (const agg of groupedCounts) {
      const present = Number(agg.present ?? 0);
      const excused = Number(agg.excused ?? 0);
      const sick = Number(agg.sick ?? 0);
      const duty = Number(agg.duty ?? 0);
      const marked = present + excused + sick + duty;
      const total = activeEmployeeCount + Number(agg.markedInactiveOrDeleted ?? 0);
      countsMap.set(agg.sessionId, {
        present,
        excused,
        sick,
        duty,
        unset: Math.max(0, total - marked),
        total,
      });
    }
  }

  const items: ApelSessionListItem[] = sessionRows.map((row) => ({
    id: row.id,
    title: row.title,
    apelDate: row.apelDate,
    status: row.status,
    audioName: row.audioName,
    audioSize: row.audioSize,
    hasAudio: row.audioKey !== null,
    transcriptStatus: row.transcriptStatus,
    counts: countsMap.get(row.id) ?? emptyCounts(activeEmployeeCount),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));

  return {
    items,
    totalFiltered,
    totalPages,
    page: safePage,
    limit: query.limit,
    summary,
  };
}

export async function getApelSessionDetail(
  sessionId: string,
  query: ApelDetailQuery,
  options: { includeDrafts: boolean }
): Promise<ApelSessionDetail | null> {
  if (!UUID_PATTERN.test(sessionId)) return null;

  const sessionConditions: SQL[] = [eq(apelSessions.id, sessionId)];
  if (!options.includeDrafts) {
    sessionConditions.push(eq(apelSessions.status, 'published'));
  }

  const [session] = await db
    .select({
      id: apelSessions.id,
      title: apelSessions.title,
      apelDate: apelSessions.apelDate,
      status: apelSessions.status,
      audioKey: apelSessions.audioKey,
      audioName: apelSessions.audioName,
      audioMimeType: apelSessions.audioMimeType,
      audioSize: apelSessions.audioSize,
      transcript: apelSessions.transcript,
      transcriptStatus: apelSessions.transcriptStatus,
      transcriptError: apelSessions.transcriptError,
      createdAt: apelSessions.createdAt,
      updatedAt: apelSessions.updatedAt,
    })
    .from(apelSessions)
    .where(and(...sessionConditions))
    .limit(1);

  if (!session) return null;

  const rawRows = await db
    .select({
      id: users.id,
      username: users.username,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      status: apelAttendances.status,
      reason: apelAttendances.reason,
      attendanceUpdatedAt: apelAttendances.updatedAt,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .leftJoin(
      apelAttendances,
      and(eq(apelAttendances.userId, users.id), eq(apelAttendances.apelSessionId, session.id))
    )
    .where(
      or(
        and(eq(users.role, 'employee'), eq(users.isActive, true), isNull(users.deletedAt)),
        sql`${apelAttendances.id} IS NOT NULL`
      )
    )
    .orderBy(asc(userProfiles.fullName), asc(users.username));

  const counts: ApelAttendanceCounts = {
    present: 0,
    excused: 0,
    sick: 0,
    duty: 0,
    unset: 0,
    total: rawRows.length,
  };

  const allEmployees: ApelAttendanceRowItem[] = rawRows.map((row) => {
    if (row.status === null) {
      counts.unset++;
    } else {
      counts[row.status]++;
    }

    return {
      id: row.id,
      fullName: row.fullName,
      username: row.username,
      slug: row.slug,
      nip: row.nip,
      employeeType: row.employeeType,
      department: row.department,
      position: row.position,
      isActive: row.isActive,
      isDeleted: row.deletedAt !== null,
      status: row.status,
      reason: row.reason,
      updatedAt: row.attendanceUpdatedAt,
    };
  });

  const normalizedSearch = query.q.trim().toLowerCase();
  const filteredEmployees = allEmployees.filter((employee) => {
    if (query.department && employee.department !== query.department) {
      return false;
    }
    if (query.status) {
      const displayStatus: AttendanceDisplayStatus = employee.status ?? 'unset';
      if (displayStatus !== query.status) {
        return false;
      }
    }
    if (normalizedSearch) {
      const matchesName = employee.fullName.toLowerCase().includes(normalizedSearch);
      const matchesNip = (employee.nip ?? '').toLowerCase().includes(normalizedSearch);
      if (!matchesName && !matchesNip) {
        return false;
      }
    }
    return true;
  });

  return {
    id: session.id,
    title: session.title,
    apelDate: session.apelDate,
    status: session.status,
    audioName: session.audioName,
    audioMimeType: session.audioMimeType,
    audioSize: session.audioSize,
    hasAudio: session.audioKey !== null,
    audioVersion: computeAudioVersion(session.audioKey),
    transcript: session.transcript,
    transcriptStatus: session.transcriptStatus,
    transcriptError: session.transcriptError,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    counts,
    employees: filteredEmployees,
    filteredCount: filteredEmployees.length,
  };
}

export async function getApelSessionAudioMeta(
  sessionId: string,
  options: { includeDrafts: boolean }
): Promise<{ audioKey: string; audioMimeType: string; audioName: string } | null> {
  if (!UUID_PATTERN.test(sessionId)) return null;

  const conditions: SQL[] = [eq(apelSessions.id, sessionId)];
  if (!options.includeDrafts) {
    conditions.push(eq(apelSessions.status, 'published'));
  }

  const [row] = await db
    .select({
      audioKey: apelSessions.audioKey,
      audioMimeType: apelSessions.audioMimeType,
      audioName: apelSessions.audioName,
    })
    .from(apelSessions)
    .where(and(...conditions))
    .limit(1);

  if (!row || !row.audioKey) return null;

  return {
    audioKey: row.audioKey,
    audioMimeType: row.audioMimeType ?? 'audio/mpeg',
    audioName: row.audioName ?? 'apel-audio',
  };
}

export async function createApelSession(
  title: string,
  apelDateMs: number,
  createdBy: string
): Promise<ApelMutationResult> {
  try {
    const [created] = await db
      .insert(apelSessions)
      .values({
        title,
        apelDate: apelDateMs,
        status: 'draft',
        createdBy,
      })
      .returning({ id: apelSessions.id });

    return {
      ok: true,
      sessionId: created.id,
      message: 'Kegiatan apel berhasil dibuat dalam status Draf.',
    };
  } catch (error) {
    if (isUniqueApelDateConflict(error)) {
      return {
        ok: false,
        status: 400,
        error: 'Kegiatan apel untuk tanggal ini sudah terdaftar.',
        fieldErrors: { apelDate: 'Kegiatan apel untuk tanggal ini sudah terdaftar.' },
      };
    }
    throw error;
  }
}

export async function updateApelSession(
  sessionId: string,
  title: string,
  apelDateMs: number
): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  try {
    const [updated] = await db
      .update(apelSessions)
      .set({ title, apelDate: apelDateMs })
      .where(eq(apelSessions.id, sessionId))
      .returning({ id: apelSessions.id });

    if (!updated) {
      return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
    }

    return {
      ok: true,
      sessionId: updated.id,
      message: 'Informasi kegiatan apel berhasil diperbarui.',
    };
  } catch (error) {
    if (isUniqueApelDateConflict(error)) {
      return {
        ok: false,
        status: 400,
        error: 'Kegiatan apel untuk tanggal ini sudah terdaftar.',
        fieldErrors: { apelDate: 'Kegiatan apel untuk tanggal ini sudah terdaftar.' },
      };
    }
    throw error;
  }
}

export async function updateApelSessionStatus(
  sessionId: string,
  status: ApelSessionStatus
): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [updated] = await db
    .update(apelSessions)
    .set({ status })
    .where(eq(apelSessions.id, sessionId))
    .returning({ id: apelSessions.id });

  if (!updated) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  return {
    ok: true,
    sessionId: updated.id,
    message:
      status === 'published'
        ? 'Kegiatan apel dipublikasikan dan kini dapat dilihat pegawai.'
        : 'Kegiatan apel dikembalikan ke status Draf.',
  };
}

export async function deleteApelSession(sessionId: string): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [deleted] = await db
    .delete(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .returning({ id: apelSessions.id, audioKey: apelSessions.audioKey });

  if (!deleted) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  await deleteApelAudioFile(deleted.audioKey);

  return {
    ok: true,
    sessionId: deleted.id,
    message: 'Kegiatan apel berhasil dihapus.',
  };
}

export async function attachApelAudio(sessionId: string, file: File): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [existing] = await db
    .select({ id: apelSessions.id, audioKey: apelSessions.audioKey })
    .from(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const saved = await saveApelAudioFile(sessionId, file);
  if (!saved.ok) {
    return { ok: false, status: 400, error: saved.error, fieldErrors: { audio: saved.error } };
  }

  const transcriptionEnabled = isTranscriptionEnabled();

  try {
    await db
      .update(apelSessions)
      .set({
        audioKey: saved.audioKey,
        audioName: saved.audioName,
        audioMimeType: saved.audioMimeType,
        audioSize: saved.audioSize,
        transcript: null,
        transcriptStatus: transcriptionEnabled ? 'processing' : 'idle',
        transcriptError: null,
      })
      .where(eq(apelSessions.id, sessionId));
  } catch (error) {
    await deleteApelAudioFile(saved.audioKey);
    throw error;
  }

  await deleteApelAudioFile(existing.audioKey);

  if (transcriptionEnabled) {
    enqueueApelTranscription(sessionId, saved.audioKey, saved.audioMimeType, saved.audioName);
  }

  return {
    ok: true,
    sessionId,
    message: transcriptionEnabled
      ? 'Rekaman audio diunggah. Transkripsi otomatis sedang berjalan.'
      : 'Rekaman audio berhasil diunggah.',
  };
}

export async function removeApelAudio(sessionId: string): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [existing] = await db
    .select({ audioKey: apelSessions.audioKey })
    .from(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  await db
    .update(apelSessions)
    .set({
      audioKey: null,
      audioName: null,
      audioMimeType: null,
      audioSize: null,
      transcript: null,
      transcriptStatus: 'idle',
      transcriptError: null,
    })
    .where(eq(apelSessions.id, sessionId));

  await deleteApelAudioFile(existing.audioKey);

  return {
    ok: true,
    sessionId,
    message: 'Rekaman audio berhasil dihapus.',
  };
}

export async function retryApelTranscription(sessionId: string): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  if (!isTranscriptionEnabled()) {
    return {
      ok: false,
      status: 400,
      error: 'Fitur transkripsi otomatis sedang dinonaktifkan pada server.',
    };
  }

  const [existing] = await db
    .select({
      audioKey: apelSessions.audioKey,
      audioMimeType: apelSessions.audioMimeType,
      audioName: apelSessions.audioName,
    })
    .from(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }
  if (!existing.audioKey) {
    return {
      ok: false,
      status: 400,
      error: 'Unggah rekaman audio terlebih dahulu sebelum menjalankan transkripsi.',
    };
  }

  await db
    .update(apelSessions)
    .set({ transcriptStatus: 'processing', transcriptError: null })
    .where(eq(apelSessions.id, sessionId));

  const mimeType = existing.audioMimeType === 'audio/wav' ? 'audio/wav' : 'audio/mpeg';
  enqueueApelTranscription(sessionId, existing.audioKey, mimeType, existing.audioName ?? undefined);

  return {
    ok: true,
    sessionId,
    message: 'Transkripsi ulang audio dimulai.',
  };
}

export async function saveApelTranscript(
  sessionId: string,
  transcript: string | null
): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [updated] = await db
    .update(apelSessions)
    .set({
      transcript,
      transcriptStatus: transcript ? 'done' : 'idle',
      transcriptError: null,
    })
    .where(eq(apelSessions.id, sessionId))
    .returning({ id: apelSessions.id });

  if (!updated) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  return {
    ok: true,
    sessionId,
    message: 'Transkrip apel berhasil disimpan.',
  };
}

export async function upsertApelAttendance(
  sessionId: string,
  userId: string,
  status: ApelAttendanceStatus | 'unset',
  reason: string | null,
  adminId: string
): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [session] = await db
    .select({ id: apelSessions.id })
    .from(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .limit(1);

  if (!session) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [employee] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, 'employee')))
    .limit(1);

  if (!employee) {
    return { ok: false, status: 404, error: 'Pegawai tidak ditemukan.' };
  }

  if (status === 'unset') {
    await db
      .delete(apelAttendances)
      .where(and(eq(apelAttendances.apelSessionId, sessionId), eq(apelAttendances.userId, userId)));

    return {
      ok: true,
      sessionId,
      message: 'Status kehadiran dikembalikan ke Belum diisi.',
    };
  }

  await db
    .insert(apelAttendances)
    .values({
      apelSessionId: sessionId,
      userId,
      status,
      reason,
      updatedBy: adminId,
    })
    .onConflictDoUpdate({
      target: [apelAttendances.apelSessionId, apelAttendances.userId],
      set: {
        status,
        reason,
        updatedBy: adminId,
        updatedAt: Date.now(),
      },
    });

  return {
    ok: true,
    sessionId,
    message: 'Presensi pegawai berhasil diperbarui.',
  };
}

export async function bulkUpsertApelAttendance(
  sessionId: string,
  userIds: readonly string[],
  status: ApelAttendanceStatus | 'unset',
  reason: string | null,
  adminId: string
): Promise<ApelMutationResult> {
  if (!UUID_PATTERN.test(sessionId)) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const [session] = await db
    .select({ id: apelSessions.id })
    .from(apelSessions)
    .where(eq(apelSessions.id, sessionId))
    .limit(1);

  if (!session) {
    return { ok: false, status: 404, error: 'Kegiatan apel tidak ditemukan.' };
  }

  const validEmployees = await db
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, [...userIds]), eq(users.role, 'employee')));

  if (validEmployees.length === 0) {
    return { ok: false, status: 400, error: 'Tidak ada pegawai valid yang dipilih.' };
  }

  const validIds = validEmployees.map((emp) => emp.id);

  await db.transaction(async (tx) => {
    if (status === 'unset') {
      await tx
        .delete(apelAttendances)
        .where(
          and(
            eq(apelAttendances.apelSessionId, sessionId),
            inArray(apelAttendances.userId, validIds)
          )
        );
      return;
    }

    const nowMs = Date.now();
    await tx
      .insert(apelAttendances)
      .values(
        validIds.map((userId) => ({
          apelSessionId: sessionId,
          userId,
          status,
          reason,
          updatedBy: adminId,
          createdAt: nowMs,
          updatedAt: nowMs,
        }))
      )
      .onConflictDoUpdate({
        target: [apelAttendances.apelSessionId, apelAttendances.userId],
        set: {
          status,
          reason,
          updatedBy: adminId,
          updatedAt: nowMs,
        },
      });
  });

  return {
    ok: true,
    sessionId,
    message:
      status === 'unset'
        ? `${validIds.length} pegawai dikembalikan ke Belum diisi.`
        : `Presensi ${validIds.length} pegawai berhasil diperbarui.`,
  };
}

export type ApelSessionActionIntent =
  'create-session' | 'edit-session' | 'toggle-status' | 'delete-session';

/**
 * Shared validation and dispatch for apel session CRUD/status actions across list and detail routes.
 */
export async function executeApelSessionAction(options: {
  intent: ApelSessionActionIntent;
  formData: FormData;
  actorUserId: string;
  sessionIdOverride?: string;
}): Promise<{ status: number; payload: ApelActionData }> {
  const { intent, formData, actorUserId, sessionIdOverride } = options;
  const rawSessionId = sessionIdOverride ?? String(formData.get('sessionId') ?? '');

  if (intent === 'create-session') {
    const parsed = createApelSessionSchema.safeParse({
      title: String(formData.get('title') ?? ''),
      apelDate: String(formData.get('apelDate') ?? ''),
    });
    if (!parsed.success) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Mohon periksa kembali judul dan tanggal apel.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
      };
    }

    const apelDateMs = parseWitaIsoDateToEpochMs(parsed.data.apelDate);
    if (apelDateMs === null) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Format tanggal apel tidak valid.',
          fieldErrors: { apelDate: 'Format tanggal apel tidak valid.' },
        },
      };
    }

    const result = await createApelSession(parsed.data.title, apelDateMs, actorUserId);
    return result.ok
      ? {
          status: 201,
          payload: { ok: true, intent, message: result.message, sessionId: result.sessionId },
        }
      : {
          status: result.status,
          payload: { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
        };
  }

  if (intent === 'edit-session') {
    const parsed = editApelSessionSchema.safeParse({
      sessionId: rawSessionId,
      title: String(formData.get('title') ?? ''),
      apelDate: String(formData.get('apelDate') ?? ''),
    });
    if (!parsed.success) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Mohon periksa kembali judul dan tanggal apel.',
          fieldErrors: extractApelFieldErrors(parsed.error),
        },
      };
    }

    const apelDateMs = parseWitaIsoDateToEpochMs(parsed.data.apelDate);
    if (apelDateMs === null) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Format tanggal apel tidak valid.',
          fieldErrors: { apelDate: 'Format tanggal apel tidak valid.' },
        },
      };
    }

    const result = await updateApelSession(parsed.data.sessionId, parsed.data.title, apelDateMs);
    return result.ok
      ? {
          status: 200,
          payload: { ok: true, intent, message: result.message, sessionId: result.sessionId },
        }
      : {
          status: result.status,
          payload: { ok: false, intent, error: result.error, fieldErrors: result.fieldErrors },
        };
  }

  if (intent === 'toggle-status') {
    const parsed = toggleApelStatusSchema.safeParse({
      sessionId: rawSessionId,
      status: String(formData.get('status') ?? ''),
    });
    if (!parsed.success) {
      return {
        status: 400,
        payload: {
          ok: false,
          intent,
          error: 'Permintaan perubahan status tidak valid.',
        },
      };
    }

    const result = await updateApelSessionStatus(parsed.data.sessionId, parsed.data.status);
    return result.ok
      ? {
          status: 200,
          payload: { ok: true, intent, message: result.message, sessionId: result.sessionId },
        }
      : {
          status: result.status,
          payload: { ok: false, intent, error: result.error },
        };
  }

  const parsed = deleteApelSessionSchema.safeParse({ sessionId: rawSessionId });
  if (!parsed.success) {
    return {
      status: 400,
      payload: {
        ok: false,
        intent,
        error: 'ID kegiatan apel tidak valid.',
      },
    };
  }

  const result = await deleteApelSession(parsed.data.sessionId);
  return result.ok
    ? {
        status: 200,
        payload: { ok: true, intent, message: result.message, sessionId: result.sessionId },
      }
    : {
        status: result.status,
        payload: { ok: false, intent, error: result.error },
      };
}

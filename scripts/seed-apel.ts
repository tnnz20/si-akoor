import { and, asc, count, eq, isNull } from 'drizzle-orm';

import {
  type ApelAttendanceStatus,
  type ApelSessionStatus,
  type ApelTranscriptStatus,
  apelAttendances,
  apelSessions,
  users,
} from '../app/db/schema/schema';
import { getTodayWitaIsoDate, parseWitaIsoDateToEpochMs } from '../app/lib/apel';
import { type ScriptDb, getScriptDb } from './db';
import { isMainModule, isRemoteOrProduction } from './seed-user';

const DAY_MS = 24 * 60 * 60 * 1000;

interface SampleAttendanceEntry {
  employeeIndex: number;
  status: ApelAttendanceStatus;
  reason: string | null;
}

interface SampleApelSeed {
  title: string;
  daysAgo: number;
  status: ApelSessionStatus;
  transcript: string | null;
  transcriptStatus: ApelTranscriptStatus;
  mode: 'all' | 'half';
  overrides: SampleAttendanceEntry[];
}

const SAMPLE_APEL_SESSIONS: SampleApelSeed[] = [
  {
    title: 'Apel Koordinasi Awal Pekan',
    daysAgo: 2,
    status: 'draft',
    transcript: null,
    transcriptStatus: 'idle',
    mode: 'half',
    overrides: [
      { employeeIndex: 1, status: 'excused', reason: 'Keperluan keluarga' },
      { employeeIndex: 2, status: 'duty', reason: 'Monitoring kegiatan lapangan' },
    ],
  },
  {
    title: 'Apel Pagi Senin',
    daysAgo: 7,
    status: 'published',
    transcript:
      'Selamat pagi. Kita mulai apel pagi Senin dengan pengecekan kehadiran seluruh bagian. Setiap unit diminta memperbarui agenda kerja pekan ini sebelum pukul sepuluh WITA dan menuntaskan laporan rapat komisi. Terima kasih, apel selesai.',
    transcriptStatus: 'done',
    mode: 'all',
    overrides: [
      {
        employeeIndex: 2,
        status: 'duty',
        reason: 'Pendampingan rapat komisi di luar kantor',
      },
      { employeeIndex: 4, status: 'excused', reason: 'Keperluan keluarga' },
    ],
  },
  {
    title: 'Apel Hari KORPRI',
    daysAgo: 14,
    status: 'published',
    transcript:
      'Selamat pagi peserta apel Hari KORPRI. Mari terus menjaga disiplin waktu, pelayanan publik yang responsif, dan sinergi antar bagian di lingkungan Sekretariat DPRD Kabupaten Tapin. Selamat bertugas.',
    transcriptStatus: 'done',
    mode: 'all',
    overrides: [{ employeeIndex: 3, status: 'sick', reason: 'Surat keterangan dokter' }],
  },
];

export type SeedApelResult = {
  sessionsInserted: number;
  attendancesInserted: number;
  skipped: boolean;
};

/**
 * Inserts idempotent sample apel sessions and sparse attendance rows for local development.
 */
export async function seedApel(scriptDb: ScriptDb): Promise<SeedApelResult> {
  const { db } = scriptDb;
  const [existing] = await db.select({ total: count() }).from(apelSessions);

  if ((existing?.total ?? 0) > 0) {
    console.log(
      `⏭️ Skipping sample apel sessions: ${existing.total} row(s) already exist in apel_sessions.`
    );
    return { sessionsInserted: 0, attendancesInserted: 0, skipped: true };
  }

  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'admin'), isNull(users.deletedAt)))
    .orderBy(asc(users.createdAt))
    .limit(1);

  const employees = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(and(eq(users.role, 'employee'), eq(users.isActive, true), isNull(users.deletedAt)))
    .orderBy(asc(users.username));

  const todayMs = parseWitaIsoDateToEpochMs(getTodayWitaIsoDate());
  if (todayMs === null) {
    throw new Error('Failed to compute today WITA midnight timestamp.');
  }

  let attendancesInserted = 0;

  await db.transaction(async (tx) => {
    for (const sample of SAMPLE_APEL_SESSIONS) {
      const apelDate = todayMs - sample.daysAgo * DAY_MS;
      const [created] = await tx
        .insert(apelSessions)
        .values({
          title: sample.title,
          apelDate,
          status: sample.status,
          transcript: sample.transcript,
          transcriptStatus: sample.transcriptStatus,
          createdBy: admin?.id ?? null,
          createdAt: apelDate + 7 * 60 * 60 * 1000,
          updatedAt: apelDate + 8 * 60 * 60 * 1000,
        })
        .returning({ id: apelSessions.id });

      if (employees.length === 0) continue;

      const overrideMap = new Map<number, SampleAttendanceEntry>();
      for (const override of sample.overrides) {
        overrideMap.set(override.employeeIndex % employees.length, override);
      }

      const targetEmployees =
        sample.mode === 'half' ? employees.slice(0, Math.ceil(employees.length / 2)) : employees;

      const attendanceRows = targetEmployees.map((employee, index) => {
        const override = overrideMap.get(index);
        return {
          apelSessionId: created.id,
          userId: employee.id,
          status: override?.status ?? 'present',
          reason: override?.reason ?? null,
          updatedBy: admin?.id ?? null,
        };
      });

      if (attendanceRows.length > 0) {
        await tx.insert(apelAttendances).values(attendanceRows);
        attendancesInserted += attendanceRows.length;
      }
    }
  });

  console.log(
    `✅ Seeded ${SAMPLE_APEL_SESSIONS.length} sample apel sessions and ${attendancesInserted} attendance rows.`
  );
  return {
    sessionsInserted: SAMPLE_APEL_SESSIONS.length,
    attendancesInserted,
    skipped: false,
  };
}

async function runCli() {
  if (isRemoteOrProduction() && !process.argv.includes('--allow-sample-seed')) {
    console.log(
      '⏭️ Skipping sample apel seeding with --ssh or NODE_ENV=production. Pass --allow-sample-seed to override intentionally.'
    );
    return;
  }

  let scriptDb: ScriptDb | null = null;
  try {
    scriptDb = await getScriptDb();
    await seedApel(scriptDb);
  } catch (err) {
    console.error('❌ Apel seeding failed:', err);
    process.exitCode = 1;
  } finally {
    if (scriptDb) {
      await scriptDb.close();
    }
  }
}

if (isMainModule(import.meta.url)) {
  runCli().catch((err) => {
    console.error('❌ Apel seed runner failed:', err);
    process.exitCode = 1;
  });
}

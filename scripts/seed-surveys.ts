import { and, asc, count, eq, isNull } from 'drizzle-orm';

import { type SurveyAspectKey } from '../app/constants/survey';
import { surveyResponses, users } from '../app/db/schema/schema';
import { type ScriptDb, getScriptDb } from './db';
import { isMainModule, isRemoteOrProduction } from './seed-user';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

type SampleSurveySeed = {
  employeeIndex: number;
  rating: 1 | 2 | 3 | 4 | 5;
  aspects: SurveyAspectKey[];
  comment: string | null;
  offsetMs: number;
};

const SAMPLE_SURVEYS: SampleSurveySeed[] = [
  {
    employeeIndex: 0,
    rating: 5,
    aspects: ['apel_punctuality', 'directive_clarity', 'attendance_ease'],
    comment: 'Pelaksanaan apel pagi tepat waktu dan arahan pimpinan sangat mudah dipahami.',
    offsetMs: 45 * 60 * 1000,
  },
  {
    employeeIndex: 1,
    rating: 4,
    aspects: ['unit_coordination', 'staff_responsiveness'],
    comment: 'Koordinasi antar bagian berjalan tertib, hanya saja sound system sempat berdengung.',
    offsetMs: 2 * HOUR_MS,
  },
  {
    employeeIndex: 2,
    rating: 5,
    aspects: ['attendance_ease', 'staff_responsiveness'],
    comment: 'Presensi digital jauh lebih praktis dibandingkan tanda tangan manual sebelumnya.',
    offsetMs: 1 * DAY_MS + 3 * HOUR_MS,
  },
  {
    employeeIndex: 3,
    rating: 3,
    aspects: ['audio_transcript_quality'],
    comment: 'Mohon kualitas rekaman audio apel ditingkatkan agar hasil transkrip lebih akurat.',
    offsetMs: 2 * DAY_MS + 2 * HOUR_MS,
  },
  {
    employeeIndex: 4,
    rating: 4,
    aspects: ['apel_punctuality', 'unit_coordination'],
    comment: 'Jadwal apel konsisten pukul 07.30 WITA dan koordinasi tindak lanjut sudah baik.',
    offsetMs: 3 * DAY_MS + 4 * HOUR_MS,
  },
  {
    employeeIndex: 5,
    rating: 5,
    aspects: ['directive_clarity', 'unit_coordination', 'apel_punctuality'],
    comment: null,
    offsetMs: 4 * DAY_MS + 1 * HOUR_MS,
  },
  {
    employeeIndex: 0,
    rating: 4,
    aspects: ['attendance_ease', 'directive_clarity'],
    comment: 'Alur presensi cepat dan tidak menimbulkan antrean di halaman kantor.',
    offsetMs: 5 * DAY_MS + 5 * HOUR_MS,
  },
  {
    employeeIndex: 2,
    rating: 2,
    aspects: ['audio_transcript_quality', 'staff_responsiveness'],
    comment: 'Beberapa poin arahan bagian belakang belum terdengar jelas saat hujan turun.',
    offsetMs: 8 * DAY_MS + 2 * HOUR_MS,
  },
  {
    employeeIndex: 1,
    rating: 5,
    aspects: ['apel_punctuality', 'attendance_ease'],
    comment: 'Sangat puas dengan kedisiplinan apel dan rekap kehadiran yang transparan.',
    offsetMs: 12 * DAY_MS + 3 * HOUR_MS,
  },
  {
    employeeIndex: 3,
    rating: 4,
    aspects: ['unit_coordination', 'directive_clarity'],
    comment: 'Instruksi tindak lanjut rapat sudah lebih terstruktur dan jelas tenggat waktunya.',
    offsetMs: 16 * DAY_MS + 4 * HOUR_MS,
  },
  {
    employeeIndex: 4,
    rating: 3,
    aspects: ['attendance_ease'],
    comment: null,
    offsetMs: 21 * DAY_MS + 2 * HOUR_MS,
  },
  {
    employeeIndex: 5,
    rating: 5,
    aspects: ['staff_responsiveness', 'unit_coordination', 'directive_clarity'],
    comment: 'Petugas sigap membantu kendala teknis dan komunikasi lintas unit sangat solid.',
    offsetMs: 25 * DAY_MS + 6 * HOUR_MS,
  },
];

export type SeedSurveysResult = {
  inserted: number;
  skipped: boolean;
};

/**
 * Inserts idempotent sample survey responses for local development across active employee accounts.
 */
export async function seedSurveys(scriptDb: ScriptDb): Promise<SeedSurveysResult> {
  const { db } = scriptDb;
  const [existing] = await db.select({ total: count() }).from(surveyResponses);

  if ((existing?.total ?? 0) > 0) {
    console.log(
      `⏭️ Skipping sample surveys: ${existing.total} row(s) already exist in survey_responses.`
    );
    return { inserted: 0, skipped: true };
  }

  const employees = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(and(eq(users.role, 'employee'), isNull(users.deletedAt)))
    .orderBy(asc(users.username));

  if (employees.length === 0) {
    console.log('⏭️ Skipping sample surveys: no active employee accounts found.');
    return { inserted: 0, skipped: true };
  }

  const nowMs = Date.now();
  const rows = SAMPLE_SURVEYS.map((sample) => {
    const employee = employees[sample.employeeIndex % employees.length];
    const timestamp = nowMs - sample.offsetMs;
    return {
      userId: employee.id,
      rating: sample.rating,
      aspects: sample.aspects,
      comment: sample.comment,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });

  await db.insert(surveyResponses).values(rows);
  console.log(
    `✅ Seeded ${rows.length} sample survey responses across ${employees.length} employees.`
  );
  return { inserted: rows.length, skipped: false };
}

async function runCli() {
  if (isRemoteOrProduction() && !process.argv.includes('--allow-sample-seed')) {
    console.log(
      '⏭️ Skipping sample survey seeding with --ssh or NODE_ENV=production. Pass --allow-sample-seed to override intentionally.'
    );
    return;
  }

  let scriptDb: ScriptDb | null = null;
  try {
    scriptDb = await getScriptDb();
    await seedSurveys(scriptDb);
  } catch (err) {
    console.error('❌ Survey seeding failed:', err);
    process.exitCode = 1;
  } finally {
    if (scriptDb) {
      await scriptDb.close();
    }
  }
}

if (isMainModule(import.meta.url)) {
  runCli().catch((err) => {
    console.error('❌ Survey seed runner failed:', err);
    process.exitCode = 1;
  });
}

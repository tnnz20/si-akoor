import { type Department, apelSessionStatusEnum, departmentEnum } from '@/db/schema/schema';
import { z } from 'zod';

import { parseWitaIsoDateToEpochMs } from '@/lib/apel';

import type { ApelDetailQuery, ApelFieldErrors, ApelListQuery } from '@/types/apel';

import {
  ALL_ATTENDANCE_STATUSES,
  APEL_PERIOD_VALUES,
  MAX_APEL_AUDIO_BYTES_DEFAULT,
  MAX_APEL_REASON_LENGTH,
  MAX_APEL_SEARCH_LENGTH,
  MAX_APEL_TITLE_LENGTH,
  MAX_APEL_TRANSCRIPT_LENGTH,
} from '@/constants/apel';
import { ALL_FILTER_VALUE, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/table';

const AUDIO_EXTENSION_PATTERN = /\.(wav|mp3)$/i;

export const apelTitleFieldSchema = z
  .string('Judul kegiatan apel wajib diisi.')
  .trim()
  .min(3, 'Judul apel minimal 3 karakter.')
  .max(MAX_APEL_TITLE_LENGTH, `Judul apel maksimal ${MAX_APEL_TITLE_LENGTH} karakter.`);

export const apelIsoDateFieldSchema = z
  .string('Tanggal kegiatan apel wajib diisi.')
  .trim()
  .refine((value) => parseWitaIsoDateToEpochMs(value) !== null, 'Format tanggal apel tidak valid.');

export const createApelSessionSchema = z.object({
  title: apelTitleFieldSchema,
  apelDate: apelIsoDateFieldSchema,
});

export const editApelSessionSchema = z.object({
  sessionId: z.uuid('ID kegiatan apel tidak valid.'),
  title: apelTitleFieldSchema,
  apelDate: apelIsoDateFieldSchema,
});

export const toggleApelStatusSchema = z.object({
  sessionId: z.uuid('ID kegiatan apel tidak valid.'),
  status: z.enum(apelSessionStatusEnum.enumValues, {
    message: 'Status publikasi apel tidak valid.',
  }),
});

export const deleteApelSessionSchema = z.object({
  sessionId: z.uuid('ID kegiatan apel tidak valid.'),
});

export const saveTranscriptSchema = z.object({
  sessionId: z.uuid('ID kegiatan apel tidak valid.'),
  transcript: z
    .string()
    .trim()
    .max(MAX_APEL_TRANSCRIPT_LENGTH, `Transkrip maksimal ${MAX_APEL_TRANSCRIPT_LENGTH} karakter.`)
    .transform((value) => (value.length > 0 ? value : null)),
});

function validateReasonForStatus(
  status: (typeof ALL_ATTENDANCE_STATUSES)[number],
  reason: string,
  ctx: z.RefinementCtx
) {
  if ((status === 'excused' || status === 'sick' || status === 'duty') && reason.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['reason'],
      message: 'Keterangan wajib diisi untuk status Izin, Sakit, atau TL (Tugas Luar).',
    });
  }
}

export const updateAttendanceSchema = z
  .object({
    userId: z.uuid('ID pegawai tidak valid.'),
    status: z.enum(ALL_ATTENDANCE_STATUSES, {
      message: 'Status kehadiran tidak valid.',
    }),
    reason: z
      .string()
      .optional()
      .default('')
      .transform((value) => value.trim())
      .refine(
        (value) => value.length <= MAX_APEL_REASON_LENGTH,
        `Keterangan maksimal ${MAX_APEL_REASON_LENGTH} karakter.`
      ),
  })
  .superRefine(({ status, reason }, ctx) => {
    validateReasonForStatus(status, reason, ctx);
  })
  .transform(({ userId, status, reason }) => ({
    userId,
    status,
    reason: status === 'present' || status === 'unset' ? null : reason,
  }));

export const bulkAttendanceSchema = z
  .object({
    userIds: z
      .array(z.uuid('Terdapat ID pegawai tidak valid.'))
      .min(1, 'Pilih minimal satu pegawai terlebih dahulu.')
      .transform((ids) => Array.from(new Set(ids))),
    status: z.enum(ALL_ATTENDANCE_STATUSES, {
      message: 'Status kehadiran tidak valid.',
    }),
    reason: z
      .string()
      .optional()
      .default('')
      .transform((value) => value.trim())
      .refine(
        (value) => value.length <= MAX_APEL_REASON_LENGTH,
        `Keterangan maksimal ${MAX_APEL_REASON_LENGTH} karakter.`
      ),
  })
  .superRefine(({ status, reason }, ctx) => {
    validateReasonForStatus(status, reason, ctx);
  })
  .transform(({ userIds, status, reason }) => ({
    userIds,
    status,
    reason: status === 'present' || status === 'unset' ? null : reason,
  }));

export function createApelAudioClientFileSchema(maxBytes = MAX_APEL_AUDIO_BYTES_DEFAULT) {
  return z
    .instanceof(File, { message: 'Pilih berkas audio MP3 atau WAV terlebih dahulu.' })
    .refine((file) => AUDIO_EXTENSION_PATTERN.test(file.name), 'Format audio harus MP3 atau WAV.')
    .refine((file) => file.size > 0, 'Berkas audio kosong.')
    .refine(
      (file) => file.size <= maxBytes,
      `Ukuran berkas audio melebihi batas ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
}

export const apelAudioClientFileSchema = createApelAudioClientFileSchema();

export type CreateApelSessionInput = z.infer<typeof createApelSessionSchema>;
export type EditApelSessionInput = z.infer<typeof editApelSessionSchema>;
export type UpdateAttendanceInput = z.output<typeof updateAttendanceSchema>;
export type BulkAttendanceInput = z.output<typeof bulkAttendanceSchema>;

export function parseApelListQuery(
  searchParams: URLSearchParams,
  allowStatusFilter: boolean
): ApelListQuery {
  const q = (searchParams.get('q') ?? '').trim().slice(0, MAX_APEL_SEARCH_LENGTH);

  const rawPeriod = searchParams.get('period') ?? '';
  const period = APEL_PERIOD_VALUES.find((value) => value === rawPeriod) ?? 'all';

  const rawStatus = searchParams.get('status') ?? '';
  const status =
    allowStatusFilter && rawStatus && rawStatus !== ALL_FILTER_VALUE
      ? (apelSessionStatusEnum.enumValues.find((value) => value === rawStatus) ?? null)
      : null;

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawLimit = Number(searchParams.get('limit'));
  const limit = PAGE_SIZE_OPTIONS.find((value) => value === rawLimit) ?? DEFAULT_PAGE_SIZE;

  return { q, period, status, page, limit };
}

export function parseApelDetailQuery(searchParams: URLSearchParams): ApelDetailQuery {
  const q = (searchParams.get('q') ?? '').trim().slice(0, MAX_APEL_SEARCH_LENGTH);

  const rawDepartment = searchParams.get('department') ?? '';
  const department: Department | null =
    rawDepartment && rawDepartment !== ALL_FILTER_VALUE
      ? (departmentEnum.enumValues.find((value) => value === rawDepartment) ?? null)
      : null;

  const rawStatus = searchParams.get('status') ?? '';
  const status =
    rawStatus && rawStatus !== ALL_FILTER_VALUE
      ? (ALL_ATTENDANCE_STATUSES.find((value) => value === rawStatus) ?? null)
      : null;

  return { q, department, status };
}

export function extractApelFieldErrors(error: z.ZodError): ApelFieldErrors {
  const fieldErrors: ApelFieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

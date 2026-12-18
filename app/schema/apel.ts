import { z } from 'zod';

import { ALL_ATTENDANCE_STATUSES } from '@/constants/apel';

const audioExtensionPattern = /\.(wav|mp3)$/i;

export function createApelDateSchema(existingDates: ReadonlySet<string>) {
  return z
    .string()
    .trim()
    .min(1, 'Pilih tanggal kegiatan apel.')
    .refine(
      (value) => !existingDates.has(value),
      'Kegiatan apel untuk tanggal ini sudah terdaftar.'
    );
}

export const apelAudioFileSchema = z
  .instanceof(File, { message: 'Unggah berkas audio WAV atau MP3 terlebih dahulu.' })
  .refine((file) => audioExtensionPattern.test(file.name), 'Pilih berkas WAV atau MP3.')
  .refine((file) => file.size > 0, 'Berkas audio kosong.');

export const apelTranscriptSchema = z
  .object({
    phase: z.enum(['idle', 'processing', 'done', 'failed']),
    transcript: z.string(),
  })
  .superRefine(({ phase, transcript }, ctx) => {
    if (phase !== 'done') {
      ctx.addIssue({
        code: 'custom',
        path: ['transcript'],
        message: 'Selesaikan pemrosesan audio sebelum melanjutkan.',
      });
      return;
    }
    if (!transcript.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['transcript'],
        message: 'Contoh transkrip tidak boleh kosong.',
      });
    }
  });

export const attendanceRowSchema = z
  .object({
    id: z.string().min(1),
    status: z.enum(ALL_ATTENDANCE_STATUSES),
    reason: z.string().optional(),
  })
  .superRefine(({ status, reason }, ctx) => {
    if (status === 'unset') {
      ctx.addIssue({
        code: 'custom',
        path: ['status'],
        message: 'Pilih status kehadiran.',
      });
      return;
    }
    if (status !== 'present' && !reason?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'Isi keterangan untuk status ini.',
      });
    }
  });

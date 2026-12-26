import type {
  ApelAttendanceStatus,
  ApelSessionStatus,
  ApelTranscriptStatus,
} from '@/db/schema/schema';

export const ATTENDANCE_LABELS: Record<ApelAttendanceStatus | 'unset', string> = {
  present: 'Hadir',
  excused: 'Izin',
  sick: 'Sakit',
  duty: 'TL (Tugas Luar)',
  unset: 'Belum diisi',
};

export const ATTENDANCE_SHORT_LABELS: Record<ApelAttendanceStatus | 'unset', string> = {
  present: 'Hadir',
  excused: 'Izin',
  sick: 'Sakit',
  duty: 'TL',
  unset: 'Belum diisi',
};

export const APEL_SESSION_STATUS_LABELS: Record<ApelSessionStatus, string> = {
  draft: 'Draf',
  published: 'Dipublikasikan',
};

export const TRANSCRIPT_STATUS_LABELS: Record<ApelTranscriptStatus, string> = {
  idle: 'Belum ditranskrip',
  processing: 'Memproses transkrip',
  done: 'Transkrip siap',
  failed: 'Transkrip gagal',
};

export const BULK_ATTENDANCE_STATUSES = ['present', 'excused', 'sick', 'duty'] as const;
export const ALL_ATTENDANCE_STATUSES = ['unset', ...BULK_ATTENDANCE_STATUSES] as const;

export const APEL_PERIOD_VALUES = ['all', '30d', '90d', 'year'] as const;
export type ApelPeriod = (typeof APEL_PERIOD_VALUES)[number];

export const APEL_PERIOD_LABELS: Record<ApelPeriod, string> = {
  all: 'Semua Waktu',
  '30d': '30 Hari Terakhir',
  '90d': '90 Hari Terakhir',
  year: 'Tahun Ini',
};

export const MAX_APEL_TITLE_LENGTH = 120;
export const MAX_APEL_REASON_LENGTH = 300;
export const MAX_APEL_TRANSCRIPT_LENGTH = 20_000;
export const MAX_APEL_AUDIO_BYTES_DEFAULT = 25 * 1024 * 1024;
export const MAX_APEL_SEARCH_LENGTH = 100;

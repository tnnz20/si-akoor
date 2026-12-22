export const SURVEY_RATINGS = [
  {
    value: '1',
    label: 'Sangat tidak puas',
    hint: 'Mohon beri tahu kendala utama agar dapat segera kami perbaiki.',
    placeholder: 'Ceritakan kendala yang Anda alami saat apel atau koordinasi...',
  },
  {
    value: '2',
    label: 'Tidak puas',
    hint: 'Masukan Anda sangat membantu kami meningkatkan kualitas layanan.',
    placeholder: 'Bagian mana yang menurut Anda masih perlu dibenahi?',
  },
  {
    value: '3',
    label: 'Netral',
    hint: 'Ada hal spesifik yang bisa kami tingkatkan agar lebih optimal?',
    placeholder: 'Tulis saran peningkatan untuk pelaksanaan apel berikutnya...',
  },
  {
    value: '4',
    label: 'Puas',
    hint: 'Terima kasih! Beri tahu hal yang sudah berjalan baik atau bisa disempurnakan.',
    placeholder: 'Apa yang paling membantu Anda dalam layanan apel hari ini?',
  },
  {
    value: '5',
    label: 'Sangat puas',
    hint: 'Terima kasih atas apresiasi Anda untuk tim Sekretariat DPRD Kab. Tapin.',
    placeholder: 'Bagikan pengalaman positif atau apresiasi Anda di sini...',
  },
] as const;

export const SURVEY_RATING_LABELS: Record<number, string> = {
  1: 'Sangat tidak puas',
  2: 'Tidak puas',
  3: 'Netral',
  4: 'Puas',
  5: 'Sangat puas',
};

export const SURVEY_RATING_VALUES = [1, 2, 3, 4, 5] as const;

export const SURVEY_ASPECT_KEYS = [
  'apel_punctuality',
  'directive_clarity',
  'attendance_ease',
  'audio_transcript_quality',
  'unit_coordination',
  'staff_responsiveness',
] as const;

export type SurveyAspectKey = (typeof SURVEY_ASPECT_KEYS)[number];

export const SURVEY_ASPECT_LABELS: Record<SurveyAspectKey, string> = {
  apel_punctuality: 'Ketepatan Waktu Apel',
  directive_clarity: 'Kejelasan Arahan',
  attendance_ease: 'Kemudahan Presensi',
  audio_transcript_quality: 'Kualitas Audio & Transkrip',
  unit_coordination: 'Koordinasi Antar Unit',
  staff_responsiveness: 'Respons Petugas',
};

export const SURVEY_ASPECT_OPTIONS = SURVEY_ASPECT_KEYS.map((key) => ({
  key,
  label: SURVEY_ASPECT_LABELS[key],
}));

export const SURVEY_PERIOD_VALUES = ['all', 'today', '7d', '30d'] as const;
export type SurveyPeriod = (typeof SURVEY_PERIOD_VALUES)[number];

export const SURVEY_PERIOD_LABELS: Record<SurveyPeriod, string> = {
  all: 'Semua Waktu',
  today: 'Hari Ini',
  '7d': '7 Hari Terakhir',
  '30d': '30 Hari Terakhir',
};

export const DEFAULT_SURVEY_PAGE_SIZE = 10;
export const SURVEY_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

export const SURVEY_QUICK_NOTES = [
  'Pelaksanaan apel tepat waktu dan arahan sangat jelas.',
  'Mohon kualitas audio rekaman apel ditingkatkan agar lebih jernih.',
  'Koordinasi antar unit sudah berjalan tertib dan informatif.',
] as const;

export function getSurveyAspectLabel(key: string): string {
  const matched = SURVEY_ASPECT_KEYS.find((item) => item === key);
  return matched ? SURVEY_ASPECT_LABELS[matched] : key;
}

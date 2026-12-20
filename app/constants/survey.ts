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

export const SURVEY_ASPECTS = [
  'Ketepatan Waktu Apel',
  'Kejelasan Arahan',
  'Kemudahan Presensi',
  'Kualitas Audio & Transkrip',
  'Koordinasi Antar Unit',
  'Respons Petugas',
] as const;

export const SURVEY_QUICK_NOTES = [
  'Pelaksanaan apel tepat waktu dan arahan sangat jelas.',
  'Mohon kualitas audio rekaman apel ditingkatkan agar lebih jernih.',
  'Koordinasi antar unit sudah berjalan tertib dan informatif.',
] as const;

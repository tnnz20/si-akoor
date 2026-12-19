import type { ApelActivity, DemoEmployee } from '@/types/apel';

export const EXAMPLE_TRANSCRIPT =
  'Apel pagi dimulai pukul 08.00. Petugas mengingatkan pegawai untuk memperbarui agenda kerja dan menyelesaikan laporan mingguan. Apel ditutup dengan pengarahan singkat.';

export const DEMO_EMPLOYEES: readonly DemoEmployee[] = [
  { id: 'demo-01', name: 'Alya Pratama', unit: 'Bagian Umum & Keuangan' },
  { id: 'demo-02', name: 'Bagas Saputra', unit: 'Bagian Persidangan & Hukum' },
  { id: 'demo-03', name: 'Citra Lestari', unit: 'Bagian Fasilitasi Penganggaran' },
] as const;

export const DEMO_EMPLOYEE_BY_ID: ReadonlyMap<string, DemoEmployee> = new Map(
  DEMO_EMPLOYEES.map((employee) => [employee.id, employee])
);

export const ATTENDANCE_LABELS = {
  present: 'Hadir',
  excused: 'Izin',
  sick: 'Sakit',
  duty: 'TL (Tindak Lanjut dinas)',
  unset: 'Belum diisi',
} as const;

export const ATTENDANCE_SHORT_LABELS = {
  present: 'Hadir',
  excused: 'Izin',
  sick: 'Sakit',
  duty: 'TL',
  unset: 'Belum diisi',
} as const;

export const PROCESS_LABELS = {
  idle: 'Belum diproses',
  processing: 'Memproses',
  done: 'Selesai',
  failed: 'Gagal',
} as const;

export const BULK_ATTENDANCE_STATUSES = ['present', 'excused', 'sick', 'duty'] as const;
export const ALL_ATTENDANCE_STATUSES = ['unset', ...BULK_ATTENDANCE_STATUSES] as const;

export const INITIAL_APEL_ACTIVITIES: readonly ApelActivity[] = [
  {
    id: 'apel-2026-12-14',
    date: '2026-12-14',
    audioName: 'apel-awal-pekan-2026-12-14.mp3',
    audioSize: 2_458_624,
    transcript:
      'Selamat pagi. Kita mulai apel dengan pengecekan kehadiran. Setiap unit diminta memperbarui agenda pekan ini sebelum pukul sepuluh. Jika ada jadwal yang berbenturan, hubungi petugas piket agar ruang rapat dapat diatur ulang. Terima kasih. Apel selesai.',
    attendance: [
      { id: 'demo-01', status: 'present' },
      { id: 'demo-02', status: 'present' },
      { id: 'demo-03', status: 'duty', reason: 'Pendampingan rapat komisi di luar kantor' },
    ],
  },
  {
    id: 'apel-2026-12-10',
    date: '2026-12-10',
    audioName: 'apel-koordinasi-2026-12-10.wav',
    audioSize: 5_112_832,
    transcript:
      'Selamat pagi. Petugas layanan diminta memeriksa daftar tamu sebelum loket dibuka. Catat permintaan yang belum selesai di buku piket dan sampaikan kepada petugas giliran berikutnya. Untuk kebutuhan tambahan, koordinasikan dengan penanggung jawab unit. Apel selesai.',
    attendance: [
      { id: 'demo-01', status: 'present' },
      { id: 'demo-02', status: 'excused', reason: 'Keperluan keluarga' },
      { id: 'demo-03', status: 'present' },
    ],
  },
  {
    id: 'apel-2026-12-07',
    date: '2026-12-07',
    audioName: 'apel-persiapan-agenda-2026-12-07.mp3',
    audioSize: 1_942_016,
    transcript:
      'Selamat pagi. Mohon periksa perlengkapan ruang rapat dan pastikan bahan agenda sudah dibagikan. Setiap unit menyiapkan satu kontak untuk koordinasi perubahan jadwal. Kita akan meninjau kesiapan kembali setelah istirahat siang. Terima kasih. Apel selesai.',
    attendance: [
      { id: 'demo-01', status: 'present' },
      { id: 'demo-02', status: 'present' },
      { id: 'demo-03', status: 'sick', reason: 'Surat keterangan dokter' },
    ],
  },
] as const;

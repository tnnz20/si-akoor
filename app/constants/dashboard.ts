export const DASHBOARD_UNITS = [
  { key: 'ALL', label: 'Semua Bagian', total: 75, present: 69, outside: 4, excused: 2 },
  {
    key: 'Bag. Umum',
    label: 'Bag. Umum & Keuangan',
    total: 28,
    present: 27,
    outside: 1,
    excused: 0,
  },
  {
    key: 'Bag. Persidangan',
    label: 'Bag. Persidangan',
    total: 25,
    present: 22,
    outside: 2,
    excused: 1,
  },
  {
    key: 'Bag. Penganggaran',
    label: 'Bag. Penganggaran',
    total: 22,
    present: 20,
    outside: 1,
    excused: 1,
  },
] as const;

export type DashboardUnit = (typeof DASHBOARD_UNITS)[number]['key'];

export function getDashboardScope(unit: DashboardUnit) {
  const { label, total, present, outside, excused } =
    DASHBOARD_UNITS.find(({ key }) => key === unit) ?? DASHBOARD_UNITS[0];
  const [rate, onTime, absent, directives] = DASHBOARD_KPIS;
  return {
    label,
    attendance:
      unit === 'ALL' ? DASHBOARD_ATTENDANCE : DASHBOARD_ATTENDANCE.filter((row) => row[1] === unit),
    kpis: [
      {
        ...rate,
        value: `${((present / total) * 100).toFixed(1)}%`,
        badge: unit === 'ALL' ? rate.badge : '',
        detail: `${present} dari ${total} aparatur hadir`,
      },
      { ...onTime, value: String(present) },
      {
        ...absent,
        value: String(outside + excused),
        detail: `${outside} Dinas Luar • ${excused} Izin Resmi`,
      },
      directives,
    ],
  };
}

const DASHBOARD_KPIS = [
  {
    label: 'Tingkat Kehadiran',
    value: '92.0%',
    badge: '+2.4%',
    detail: '69 dari 75 aparatur hadir',
  },
  {
    label: 'Hadir Tepat Waktu',
    value: '69',
    badge: 'Pegawai',
    detail: 'Terverifikasi Radius < 25 m',
  },
  {
    label: 'Dinas Luar & Izin',
    value: '6',
    badge: 'Pegawai',
    detail: '4 Dinas Luar • 2 Izin Resmi',
  },
  {
    label: 'Disposisi Arahan Apel',
    value: '3',
    badge: 'On Track',
    detail: 'Tindak lanjut lintas bagian',
  },
];

export const DASHBOARD_TRENDS = [
  {
    label: 'Minggu Ini',
    summary: 'Rata-rata: 94.2% (Melampaui Target)',
    bars: [
      ['Senin', 92],
      ['Selasa', 95],
      ['Rabu', 91],
      ['Kamis', 96],
      ['Jumat', 97],
    ],
  },
  {
    label: 'Per Bagian',
    summary: 'Tertinggi: Bag. Umum & Keuangan (96.4%)',
    bars: [
      ['Bag. Umum', 96],
      ['Persidangan', 88],
      ['Penganggaran', 91],
      ['Sekretariat', 92],
      ['Target TPP', 90],
    ],
  },
] as const;

export const DASHBOARD_DIRECTIVES = [
  {
    title: 'Fasilitasi Rapat Paripurna RAPBD',
    unit: 'Bag. Persidangan',
    deadline: '09.30 WITA',
    progress: 78,
    status: 'On Schedule',
  },
  {
    title: 'Rekapitulasi Kehadiran & Evaluasi TPP',
    unit: 'Bag. Umum',
    deadline: '10.30 WITA',
    progress: 100,
    status: 'Selesai',
  },
  {
    title: 'Verifikasi Bahan Rapat Komisi I & II',
    unit: 'Bag. Penganggaran',
    deadline: '13.30 WITA',
    progress: 65,
    status: 'Berjalan',
  },
];

export const DASHBOARD_ATTENDANCE_COLUMNS = [
  'Nama Pegawai',
  'Bagian / Unit Kerja',
  'Waktu Presensi',
  'Validasi Lokasi',
  'Status',
] as const;

export const DASHBOARD_ATTENDANCE = [
  [
    'Drs. H. Noor Ifansyah, M.AP',
    'Bag. Umum',
    '07:18 WITA',
    '4.1 m • Halaman Kantor',
    'Tepat Waktu',
  ],
  [
    'Muhammad Rizky Fadillah, S.STP',
    'Bag. Umum',
    '07:21 WITA',
    '6.2 m • Halaman Kantor',
    'Tepat Waktu',
  ],
  [
    'Hj. Siti Rahmah, S.Sos',
    'Bag. Persidangan',
    '07:24 WITA',
    '8.5 m • Halaman Kantor',
    'Tepat Waktu',
  ],
  [
    'Ahmad Syauqi, S.E',
    'Bag. Penganggaran',
    '07:26 WITA',
    '11.0 m • Halaman Kantor',
    'Tepat Waktu',
  ],
  ['Norhaliza Putri, S.H', 'Bag. Persidangan', 'Surat Tugas', 'Pendampingan Komisi', 'Dinas Luar'],
  ['Rina Marlina, S.AP', 'Bag. Penganggaran', 'Surat Izin', 'Terverifikasi Admin', 'Izin Resmi'],
] as const;

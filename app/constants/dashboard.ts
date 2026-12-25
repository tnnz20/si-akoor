import type { Department } from '@/db/schema/schema';

import type { OverviewUnitFilter } from '@/types/overview';

export const DASHBOARD_UNIT_LABELS: Record<OverviewUnitFilter, string> = {
  all: 'Semua Bagian',
  general_affairs: 'Bag. Umum & Keuangan',
  parliamentary_legal: 'Bag. Persidangan & Hukum',
  budget_oversight: 'Bag. Penganggaran',
};

export const DASHBOARD_UNIT_SHORT_LABELS: Record<Department, string> = {
  general_affairs: 'Bag. Umum',
  parliamentary_legal: 'Persidangan',
  budget_oversight: 'Penganggaran',
};

export const DASHBOARD_ATTENDANCE_COLUMNS = [
  'Pegawai',
  'NIP',
  'Bagian',
  'Status',
  'Keterangan',
] as const;

export const ATTENDANCE_TARGET_PERCENT = 90;

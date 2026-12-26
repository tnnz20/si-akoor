import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ATTENDANCE_TARGET_PERCENT,
  DASHBOARD_ATTENDANCE_COLUMNS,
  DASHBOARD_UNIT_LABELS,
} from './dashboard';
import { DASHBOARD_LINKS, getDefaultDashboardPath } from './navigation';

test('dashboard constants expose unit labels, attendance columns, and target threshold', () => {
  assert.equal(DASHBOARD_UNIT_LABELS.all, 'Semua Bagian');
  assert.equal(DASHBOARD_UNIT_LABELS.general_affairs, 'Bag. Umum & Keuangan');
  assert.deepEqual(DASHBOARD_ATTENDANCE_COLUMNS, [
    'Pegawai',
    'NIP',
    'Bagian',
    'Status',
    'Keterangan',
  ]);
  assert.equal(ATTENDANCE_TARGET_PERCENT, 90);
});

test('dashboard navigation exposes active routes and role-aware default paths', () => {
  assert.deepEqual(
    Object.values(DASHBOARD_LINKS).map(({ label, href }) => ({ label, href })),
    [
      { label: 'Ringkasan', href: '/dashboard' },
      { label: 'Ringkasan', href: '/dashboard/overview' },
      { label: 'Survei Kepuasan', href: '/dashboard/survey' },
      { label: 'Hasil Survei', href: '/dashboard/surveys' },
      { label: 'Kelola Apel', href: '/dashboard/apel' },
      { label: 'Daftar Apel', href: '/dashboard/apel' },
      { label: 'Kelola Pengguna', href: '/dashboard/users' },
    ]
  );

  assert.equal(getDefaultDashboardPath('admin'), '/dashboard');
  assert.equal(getDefaultDashboardPath('employee'), '/dashboard/overview');
});

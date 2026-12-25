import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as dashboard from './dashboard';
import { DASHBOARD_LINKS, getDefaultDashboardPath } from './navigation';

test('unit scope filters attendance rows and uses reference totals for KPIs', () => {
  assert.equal(typeof dashboard.getDashboardScope, 'function');
  const scope = dashboard.getDashboardScope('Bag. Persidangan');
  assert.deepEqual(
    scope.attendance.map(([name]) => name),
    ['Hj. Siti Rahmah, S.Sos', 'Norhaliza Putri, S.H']
  );
  assert.deepEqual(
    scope.kpis.slice(0, 3).map(({ value }) => value),
    ['88.0%', '22', '3']
  );
  assert.equal(dashboard.getDashboardScope('ALL').attendance.length, 6);
  assert.equal(dashboard.getDashboardScope('ALL').kpis[0].value, '92.0%');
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

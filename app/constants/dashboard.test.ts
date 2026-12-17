import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as dashboard from './dashboard';
import { DASHBOARD_LINKS } from './navigation';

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

test('dashboard navigation exposes only active primary routes without Riwayat Apel', () => {
  assert.deepEqual(
    Object.values(DASHBOARD_LINKS).map(({ label }) => label),
    ['Ringkasan', 'Survei Kepuasan', 'Kelola Apel']
  );
});

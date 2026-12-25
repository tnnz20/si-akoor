import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DAY_MS,
  formatApelDate,
  formatApelWeekday,
  formatEpochMsToWitaIsoDate,
  formatFileSize,
  getApelPeriodStartMs,
  parseWitaIsoDateToEpochMs,
} from './apel';

test('parseWitaIsoDateToEpochMs converts valid WITA dates to UTC epoch ms and roundtrips', () => {
  // 2026-12-25 00:00:00.000 WITA (UTC+8) = 2026-12-24 16:00:00.000 UTC
  const ms = parseWitaIsoDateToEpochMs('2026-12-25');
  assert.equal(ms, Date.UTC(2026, 11, 24, 16, 0, 0, 0));
  assert.equal(formatEpochMsToWitaIsoDate(ms!), '2026-12-25');
  assert.equal(formatApelWeekday(ms!), 'Jumat');
  assert.match(formatApelDate(ms!), /25 Desember 2026/);
});

test('parseWitaIsoDateToEpochMs rejects invalid formats and overflowing calendar dates', () => {
  assert.equal(parseWitaIsoDateToEpochMs(''), null);
  assert.equal(parseWitaIsoDateToEpochMs('2026-2-5'), null);
  assert.equal(parseWitaIsoDateToEpochMs('2026-02-29'), null);
  assert.equal(parseWitaIsoDateToEpochMs('2026-04-31'), null);
  assert.equal(parseWitaIsoDateToEpochMs('2026-13-01'), null);
  assert.notEqual(parseWitaIsoDateToEpochMs('2028-02-29'), null);
});

test('getApelPeriodStartMs computes inclusive WITA boundaries', () => {
  const nowMs = Date.UTC(2026, 11, 25, 2, 0, 0, 0); // 2026-12-25 10:00 WITA
  const todayStart = parseWitaIsoDateToEpochMs('2026-12-25')!;

  assert.equal(getApelPeriodStartMs('all', nowMs), null);
  assert.equal(getApelPeriodStartMs('30d', nowMs), todayStart - 29 * DAY_MS);
  assert.equal(getApelPeriodStartMs('90d', nowMs), todayStart - 89 * DAY_MS);
  assert.equal(getApelPeriodStartMs('year', nowMs), parseWitaIsoDateToEpochMs('2026-01-01'));
});

test('formatFileSize formats bytes, KB, and MB in Indonesian locale', () => {
  assert.equal(formatFileSize(512), '512 byte');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2_621_440), '2,5 MB');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPeriodStartEpochMs, getWitaDayStartMs } from './surveys.server';

test('getWitaDayStartMs snaps UTC timestamps to WITA (UTC+8) midnight boundaries', () => {
  // 2026-12-22T16:30:00.000Z === 2026-12-23T00:30:00.000+08:00
  const justAfterWitaMidnight = Date.parse('2026-12-22T16:30:00.000Z');
  assert.equal(getWitaDayStartMs(justAfterWitaMidnight), Date.parse('2026-12-22T16:00:00.000Z'));

  // 2026-12-22T15:59:59.999Z === 2026-12-22T23:59:59.999+08:00
  const justBeforeWitaMidnight = Date.parse('2026-12-22T15:59:59.999Z');
  assert.equal(getWitaDayStartMs(justBeforeWitaMidnight), Date.parse('2026-12-21T16:00:00.000Z'));
});

test('getPeriodStartEpochMs computes inclusive WITA day windows', () => {
  const now = Date.parse('2026-12-22T16:30:00.000Z'); // 2026-12-23 00:30 WITA
  const todayStart = Date.parse('2026-12-22T16:00:00.000Z'); // 2026-12-23 00:00 WITA
  const dayMs = 24 * 60 * 60 * 1000;

  assert.equal(getPeriodStartEpochMs('all', now), null);
  assert.equal(getPeriodStartEpochMs('today', now), todayStart);
  assert.equal(getPeriodStartEpochMs('7d', now), todayStart - 6 * dayMs);
  assert.equal(getPeriodStartEpochMs('30d', now), todayStart - 29 * dayMs);
});

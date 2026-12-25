import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DAY_MS, parseWitaIsoDateToEpochMs } from './apel';
import { getWitaWeekRange, parseOverviewUnit } from './overview';

test('getWitaWeekRange anchors week to Monday–Sunday in WITA for Monday, mid-week, and Sunday', () => {
  const expectedStart = parseWitaIsoDateToEpochMs('2026-12-21')!;
  const expectedEnd = parseWitaIsoDateToEpochMs('2026-12-28')!;

  // Monday 00:05 WITA (still Sunday 16:05 UTC!)
  const mondayEdge = expectedStart + 5 * 60 * 1000;
  const monRange = getWitaWeekRange(mondayEdge);
  assert.equal(monRange.weekStartMs, expectedStart);
  assert.equal(monRange.weekEndMs, expectedEnd);
  assert.equal(monRange.prevWeekStartMs, expectedStart - 7 * DAY_MS);
  assert.equal(monRange.prevWeekEndMs, expectedStart);
  assert.equal(monRange.todayIso, '2026-12-21');
  assert.equal(monRange.weekRangeLabel, '21–27 Des 2026');
  assert.deepEqual(
    monRange.weekdays.map((day) => day.label),
    ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']
  );
  assert.deepEqual(monRange.weekendDays, [
    { label: 'Sabtu', dateMs: parseWitaIsoDateToEpochMs('2026-12-26')! },
    { label: 'Minggu', dateMs: parseWitaIsoDateToEpochMs('2026-12-27')! },
  ]);

  // Friday 19:00 WITA
  const fridayMs = parseWitaIsoDateToEpochMs('2026-12-25')! + 19 * 60 * 60 * 1000;
  const friRange = getWitaWeekRange(fridayMs);
  assert.equal(friRange.weekStartMs, expectedStart);
  assert.equal(friRange.weekEndMs, expectedEnd);
  assert.equal(friRange.todayIso, '2026-12-25');

  // Sunday 23:59 WITA still belongs to the same week
  const sundayEnd = parseWitaIsoDateToEpochMs('2026-12-27')! + (DAY_MS - 60 * 1000);
  const sunRange = getWitaWeekRange(sundayEnd);
  assert.equal(sunRange.weekStartMs, expectedStart);
  assert.equal(sunRange.weekEndMs, expectedEnd);
  assert.equal(sunRange.todayIso, '2026-12-27');
});

test('getWitaWeekRange formats cross-month and cross-year week ranges cleanly', () => {
  // Week of Mon 28 Dec 2026 – Sun 3 Jan 2027
  const crossYearMs = parseWitaIsoDateToEpochMs('2026-12-30')! + 9 * 60 * 60 * 1000;
  const crossYear = getWitaWeekRange(crossYearMs);
  assert.equal(crossYear.weekStartMs, parseWitaIsoDateToEpochMs('2026-12-28'));
  assert.equal(crossYear.weekEndMs, parseWitaIsoDateToEpochMs('2027-01-04'));
  assert.equal(crossYear.weekRangeLabel, '28 Des 2026 – 3 Jan 2027');

  // Week of Mon 27 Apr 2026 – Sun 3 May 2026 (cross-month, same year)
  const crossMonthMs = parseWitaIsoDateToEpochMs('2026-05-01')!;
  const crossMonth = getWitaWeekRange(crossMonthMs);
  assert.equal(crossMonth.weekStartMs, parseWitaIsoDateToEpochMs('2026-04-27'));
  assert.equal(crossMonth.weekEndMs, parseWitaIsoDateToEpochMs('2026-05-04'));
  assert.match(crossMonth.weekRangeLabel, /27 Apr.*–.*3 Mei 2026/);
});

test('parseOverviewUnit returns valid department or falls back to all', () => {
  assert.equal(parseOverviewUnit(null), 'all');
  assert.equal(parseOverviewUnit(''), 'all');
  assert.equal(parseOverviewUnit('all'), 'all');
  assert.equal(parseOverviewUnit('invalid_unit'), 'all');
  assert.equal(parseOverviewUnit('general_affairs'), 'general_affairs');
  assert.equal(parseOverviewUnit('parliamentary_legal'), 'parliamentary_legal');
  assert.equal(parseOverviewUnit('budget_oversight'), 'budget_oversight');
});

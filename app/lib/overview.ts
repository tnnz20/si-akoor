import { type Department, departmentEnum } from '@/db/schema/schema';

import { DAY_MS, WITA_OFFSET_MS, formatEpochMsToWitaIsoDate } from '@/lib/apel';

import type { OverviewUnitFilter } from '@/types/overview';

const WEEKDAY_LABELS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] as const;
const WEEKEND_LABELS = ['Sabtu', 'Minggu'] as const;

const longDateWithWeekdayFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Makassar',
});

const dayOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  timeZone: 'Asia/Makassar',
});

const shortDayMonthFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Makassar',
});

const shortDayMonthYearFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Makassar',
});

export interface WitaDaySlot {
  label: string;
  dateMs: number;
}

export interface WitaWeekRange {
  weekStartMs: number;
  weekEndMs: number;
  prevWeekStartMs: number;
  prevWeekEndMs: number;
  weekdays: WitaDaySlot[];
  weekendDays: WitaDaySlot[];
  weekRangeLabel: string;
  todayLabel: string;
  todayIso: string;
}

function formatWeekRangeLabel(weekStartMs: number, weekSundayMs: number): string {
  const startShifted = new Date(weekStartMs + WITA_OFFSET_MS);
  const endShifted = new Date(weekSundayMs + WITA_OFFSET_MS);
  const sameYear = startShifted.getUTCFullYear() === endShifted.getUTCFullYear();
  const sameMonth = sameYear && startShifted.getUTCMonth() === endShifted.getUTCMonth();

  if (sameMonth) {
    return `${dayOnlyFormatter.format(weekStartMs)}–${shortDayMonthYearFormatter.format(weekSundayMs)}`;
  }
  if (sameYear) {
    return `${shortDayMonthFormatter.format(weekStartMs)} – ${shortDayMonthYearFormatter.format(weekSundayMs)}`;
  }
  return `${shortDayMonthYearFormatter.format(weekStartMs)} – ${shortDayMonthYearFormatter.format(weekSundayMs)}`;
}

/**
 * Computes the current Monday–Sunday week range in WITA (Asia/Makassar, UTC+8).
 * `weekEndMs` is the exclusive upper bound (next Monday 00:00:00.000 WITA).
 */
export function getWitaWeekRange(nowMs: number = Date.now()): WitaWeekRange {
  const shifted = new Date(nowMs + WITA_OFFSET_MS);
  const todayStartUtcMs = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  );
  const daysSinceMonday = (shifted.getUTCDay() + 6) % 7;
  const weekStartMs = todayStartUtcMs - daysSinceMonday * DAY_MS - WITA_OFFSET_MS;
  const weekEndMs = weekStartMs + 7 * DAY_MS;
  const weekSundayMs = weekStartMs + 6 * DAY_MS;
  const prevWeekStartMs = weekStartMs - 7 * DAY_MS;
  const prevWeekEndMs = weekStartMs;

  const weekdays: WitaDaySlot[] = WEEKDAY_LABELS.map((label, index) => ({
    label,
    dateMs: weekStartMs + index * DAY_MS,
  }));

  const weekendDays: WitaDaySlot[] = WEEKEND_LABELS.map((label, index) => ({
    label,
    dateMs: weekStartMs + (5 + index) * DAY_MS,
  }));

  return {
    weekStartMs,
    weekEndMs,
    prevWeekStartMs,
    prevWeekEndMs,
    weekdays,
    weekendDays,
    weekRangeLabel: formatWeekRangeLabel(weekStartMs, weekSundayMs),
    todayLabel: longDateWithWeekdayFormatter.format(nowMs),
    todayIso: formatEpochMsToWitaIsoDate(nowMs),
  };
}

export function parseOverviewUnit(raw: string | null | undefined): OverviewUnitFilter {
  if (!raw || raw === 'all') return 'all';
  const matched: Department | undefined = departmentEnum.enumValues.find((dept) => dept === raw);
  return matched ?? 'all';
}

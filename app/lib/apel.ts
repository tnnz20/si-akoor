export const WITA_OFFSET_MS = 8 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeZone: 'Asia/Makassar',
});

const weekdayFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  timeZone: 'Asia/Makassar',
});

/**
 * Parses a strict YYYY-MM-DD calendar date in WITA (UTC+8) into a 13-digit UTC epoch ms
 * representing 00:00:00.000 WITA. Returns null for invalid or overflowing dates.
 */
export function parseWitaIsoDateToEpochMs(isoDate: string): number | null {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcMidnight = Date.UTC(year, month - 1, day);
  const check = new Date(utcMidnight);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return utcMidnight - WITA_OFFSET_MS;
}

/**
 * Formats a 13-digit UTC epoch ms timestamp into a YYYY-MM-DD calendar date in WITA (UTC+8).
 */
export function formatEpochMsToWitaIsoDate(epochMs: number): string {
  const shifted = new Date(epochMs + WITA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in WITA (UTC+8).
 */
export function getTodayWitaIsoDate(nowMs: number = Date.now()): string {
  return formatEpochMsToWitaIsoDate(nowMs);
}

/**
 * Returns the inclusive lower-bound UTC epoch ms for an apel period filter in WITA,
 * or null when period is 'all'.
 */
export function getApelPeriodStartMs(
  period: 'all' | '30d' | '90d' | 'year',
  nowMs: number = Date.now()
): number | null {
  if (period === 'all') return null;

  const todayIso = getTodayWitaIsoDate(nowMs);
  const todayStartMs = parseWitaIsoDateToEpochMs(todayIso);
  if (todayStartMs === null) return null;

  if (period === '30d') return todayStartMs - 29 * DAY_MS;
  if (period === '90d') return todayStartMs - 89 * DAY_MS;

  const year = todayIso.slice(0, 4);
  return parseWitaIsoDateToEpochMs(`${year}-01-01`);
}

export function formatApelDate(epochMs: number): string {
  const parsed = new Date(epochMs);
  if (Number.isNaN(parsed.getTime())) return '-';
  return longDateFormatter.format(parsed);
}

export function formatApelWeekday(epochMs: number): string {
  const parsed = new Date(epochMs);
  if (Number.isNaN(parsed.getTime())) return '';
  return weekdayFormatter.format(parsed);
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) {
    return `${(bytes / 1_048_576).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
  }
  if (bytes >= 1_024) {
    return `${(bytes / 1_024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`;
  }
  return `${bytes.toLocaleString('id-ID')} byte`;
}

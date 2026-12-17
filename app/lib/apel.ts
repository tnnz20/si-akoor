import type { AttendanceRow, BulkAttendanceStatus, ProcessPhase } from '@/types/apel';

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const weekdayFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  timeZone: 'UTC',
});

export function formatApelDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return longDateFormatter.format(parsed);
}

export function formatApelWeekday(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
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

export function audioError(file: File): string {
  if (!/\.(wav|mp3)$/i.test(file.name)) return 'Pilih berkas WAV atau MP3.';
  return file.size === 0 ? 'Berkas audio kosong.' : '';
}

export function transcriptError(phase: ProcessPhase, transcript: string): string {
  if (phase !== 'done') return 'Selesaikan pemrosesan audio sebelum melanjutkan.';
  return transcript.trim() ? '' : 'Contoh transkrip tidak boleh kosong.';
}

export function applyBulkStatus(
  rows: readonly AttendanceRow[],
  selected: ReadonlySet<string>,
  status: BulkAttendanceStatus
): AttendanceRow[] {
  return rows.map((row) => (selected.has(row.id) ? { ...row, status } : row));
}

export function attendanceSummary(rows: readonly AttendanceRow[]) {
  const counts = { present: 0, excused: 0, sick: 0, duty: 0, unset: 0 };
  for (const { status } of rows) counts[status]++;
  return counts;
}

export function attendanceError(row: AttendanceRow): string {
  if (row.status === 'unset') return 'Pilih status kehadiran.';
  return row.status !== 'present' && !row.reason?.trim() ? 'Isi keterangan untuk status ini.' : '';
}

export function apelSnapshot(transcript: string, rows: readonly AttendanceRow[]) {
  return {
    transcript: transcript.trim(),
    attendance: rows.map(({ id, status, reason }) =>
      reason?.trim() ? { id, status, reason: reason.trim() } : { id, status }
    ),
  };
}

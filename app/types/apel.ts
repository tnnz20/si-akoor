import type { ATTENDANCE_LABELS, PROCESS_LABELS } from '@/constants/apel';

export type AttendanceStatus = keyof typeof ATTENDANCE_LABELS;
export type BulkAttendanceStatus = Exclude<AttendanceStatus, 'unset'>;
export type ProcessPhase = keyof typeof PROCESS_LABELS;

export interface DemoEmployee {
  readonly id: string;
  readonly name: string;
  readonly unit: string;
}

export interface AttendanceRow {
  readonly id: string;
  readonly status: AttendanceStatus;
  readonly reason?: string;
}

export interface ApelActivity {
  readonly id: string;
  readonly date: string;
  readonly audioName: string;
  readonly audioSize: number;
  readonly transcript: string;
  readonly attendance: readonly AttendanceRow[];
}

export type AddApelStep = 'date' | 'audio' | 'employees';

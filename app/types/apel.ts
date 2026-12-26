import type {
  ApelAttendanceStatus,
  ApelSessionStatus,
  ApelTranscriptStatus,
  Department,
  EmployeeType,
} from '@/db/schema/schema';

import type { ApelPeriod } from '@/constants/apel';
import type { PageSize } from '@/constants/table';

export type AttendanceDisplayStatus = ApelAttendanceStatus | 'unset';

export type TranscriptionProvider = 'whisper' | 'gemini' | 'hybrid' | 'disabled';
export type TranscriptionMode = TranscriptionProvider;

export interface ApelAttendanceCounts {
  present: number;
  excused: number;
  sick: number;
  duty: number;
  unset: number;
  total: number;
}

export interface ApelSessionListItem {
  id: string;
  title: string;
  apelDate: number;
  status: ApelSessionStatus;
  audioName: string | null;
  audioSize: number | null;
  hasAudio: boolean;
  transcriptStatus: ApelTranscriptStatus;
  counts: ApelAttendanceCounts;
  createdAt: number;
  updatedAt: number;
}

export interface ApelSummaryKpis {
  totalSessions: number;
  publishedCount: number;
  draftCount: number;
  withAudioCount: number;
  transcribedCount: number;
  averageAttendanceRate: number;
}

export interface ApelListQuery {
  q: string;
  period: ApelPeriod;
  status: ApelSessionStatus | null;
  page: number;
  limit: PageSize;
}

export interface ApelListResult {
  items: ApelSessionListItem[];
  totalFiltered: number;
  totalPages: number;
  page: number;
  limit: PageSize;
  summary: ApelSummaryKpis;
}

export interface ApelAttendanceRowItem {
  id: string;
  fullName: string;
  username: string;
  slug: string;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  isActive: boolean;
  isDeleted: boolean;
  status: ApelAttendanceStatus | null;
  reason: string | null;
  updatedAt: number | null;
}

export interface ApelDetailQuery {
  q: string;
  department: Department | null;
  status: AttendanceDisplayStatus | null;
}

export interface ApelSessionDetail {
  id: string;
  title: string;
  apelDate: number;
  status: ApelSessionStatus;
  audioName: string | null;
  audioMimeType: string | null;
  audioSize: number | null;
  hasAudio: boolean;
  audioVersion: string | null;
  transcript: string | null;
  transcriptStatus: ApelTranscriptStatus;
  transcriptError: string | null;
  createdAt: number;
  updatedAt: number;
  counts: ApelAttendanceCounts;
  employees: ApelAttendanceRowItem[];
  filteredCount: number;
}

export interface ApelSessionTarget {
  id: string;
  title: string;
  apelDate: number;
}

export type ApelActionIntent =
  | 'create-session'
  | 'edit-session'
  | 'toggle-status'
  | 'delete-session'
  | 'upload-audio'
  | 'delete-audio'
  | 'transcribe-audio'
  | 'save-transcript'
  | 'update-attendance'
  | 'bulk-attendance';

export type ApelFieldErrors = Record<string, string>;

export type ApelActionData =
  | { ok: true; intent: ApelActionIntent; message: string; sessionId?: string }
  | { ok: false; intent: ApelActionIntent; error: string; fieldErrors?: ApelFieldErrors };

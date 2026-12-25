import type { ApelAttendanceStatus, ApelSessionStatus, Department } from '@/db/schema/schema';

export type OverviewUnitFilter = 'all' | Department;

export interface OverviewDepartmentOption {
  key: OverviewUnitFilter;
  label: string;
  total: number;
}

export type OverviewKpiTone = 'emerald' | 'neutral' | 'rose';

export interface OverviewKpiCard {
  id: 'attendance-rate' | 'total-sessions' | 'duty-and-excused' | 'survey-satisfaction';
  label: string;
  value: string;
  badge: string;
  badgeTone: OverviewKpiTone;
  badgeStyle: 'pill' | 'text';
  detail: string;
}

export interface OverviewTrendBar {
  key: string;
  label: string;
  value: number;
  hasData: boolean;
  isTarget?: boolean;
}

export interface OverviewTrendTab {
  key: 'week' | 'department';
  label: string;
  summary: string;
  hasAnyData: boolean;
  bars: OverviewTrendBar[];
}

export interface OverviewDraftSession {
  id: string;
  title: string;
  apelDate: number;
  hasAudio: boolean;
  recordedCount: number;
  totalCount: number;
  progress: number;
}

export interface OverviewAttendanceRow {
  id: string;
  fullName: string;
  slug: string;
  nip: string | null;
  department: Department | null;
  position: string | null;
  isActive: boolean;
  isDeleted: boolean;
  status: ApelAttendanceStatus | null;
  reason: string | null;
}

export interface OverviewLatestSession {
  id: string;
  title: string;
  apelDate: number;
  status: ApelSessionStatus;
  isCurrentWeek: boolean;
  rows: OverviewAttendanceRow[];
}

export interface AdminOverviewData {
  unit: OverviewUnitFilter;
  scopeLabel: string;
  departmentOptions: OverviewDepartmentOption[];
  todayLabel: string;
  todayIso: string;
  weekRangeLabel: string;
  kpis: OverviewKpiCard[];
  trends: OverviewTrendTab[];
  draftTotalCount: number;
  draftSessions: OverviewDraftSession[];
  latestSession: OverviewLatestSession | null;
}

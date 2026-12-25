import type { Department, EmployeeType, Gender, UserRole } from '@/db/schema/schema';

import type { PageSize } from '@/constants/table';

export interface UserListRow {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: number | null;
  createdAt: number;
  fullName: string;
  slug: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

export interface UserSummaryCounts {
  total: number;
  active: number;
  pns: number;
  pppk: number;
  nonAsn: number;
}

export interface UserListResult {
  items: UserListRow[];
  totalFiltered: number;
  totalPages: number;
  page: number;
  limit: PageSize;
  summary: UserSummaryCounts;
}

export interface UserActiveSession {
  id: string;
  remember: boolean;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: number;
  expiresAt: number;
  createdAt: number;
}

export interface UserDetail extends UserListRow {
  updatedAt: number;
  activeSessionCount: number;
  activeSessions: UserActiveSession[];
}

export type UserFieldErrors = Record<string, string>;
export type UserActionIntent = 'create' | 'edit' | 'reset-password' | 'toggle-status' | 'delete';
export type UserDetailActionIntent = Exclude<UserActionIntent, 'create'>;

export type UserActionData =
  | { ok: true; intent: UserActionIntent; message: string; slug?: string }
  | { ok: false; intent: UserActionIntent; error: string; fieldErrors?: UserFieldErrors };

export interface UserListQuery {
  page: number;
  limit: PageSize;
  q: string;
  department: Department | null;
  employeeType: EmployeeType | null;
}

export type UserActionDialogTarget = {
  kind: UserDetailActionIntent;
  user: UserListRow;
} | null;

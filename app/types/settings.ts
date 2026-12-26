import type { Department, EmployeeType, Gender, UserRole } from '@/db/schema/schema';

export interface SelfProfileData {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  fullName: string;
  slug: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  phone: string | null;
  avatarUrl: string | null;
  lastLoginAt: number | null;
  createdAt: number;
}

export type SettingsFieldErrors = Record<string, string>;

export type ProfileSettingsActionData =
  | { ok: true; message: string; submittedAt: number }
  | { ok: false; error: string; fieldErrors?: SettingsFieldErrors; submittedAt: number };

export type PasswordSettingsActionData = {
  ok: false;
  error: string;
  fieldErrors?: SettingsFieldErrors;
  submittedAt: number;
};

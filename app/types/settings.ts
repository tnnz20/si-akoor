import type { Department, EmployeeType, Gender, UserRole } from '@/db/schema/schema';

export interface SelfProfileData {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  fullName: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  phone: string | null;
  lastLoginAt: number | null;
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

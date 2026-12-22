import {
  type Department,
  type EmployeeType,
  departmentEnum,
  employeeTypeEnum,
  genderEnum,
  userRoleEnum,
} from '@/db/schema/schema';
import { z } from 'zod';

import {
  ALL_FILTER_VALUE,
  DEFAULT_USER_PAGE_SIZE,
  UNASSIGNED_DEPARTMENT_VALUE,
  USER_PAGE_SIZE_OPTIONS,
  type UserPageSize,
} from '@/constants/users';

const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
const NIP_PATTERN = /^\d{18}$/;
const MAX_SEARCH_LENGTH = 100;

function emptyToNull(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
}

export const nipFieldSchema = z.preprocess(
  emptyToNull,
  z.string().regex(NIP_PATTERN, 'NIP harus terdiri dari 18 digit angka.').nullable()
);

export const emailFieldSchema = z.preprocess(
  emptyToNull,
  z
    .email('Format email dinas tidak valid.')
    .max(160, 'Email dinas tidak boleh melebihi 160 karakter.')
    .transform((value) => value.toLowerCase())
    .nullable()
);

export const departmentFieldSchema = z.preprocess(
  (value) => {
    const normalized = emptyToNull(value);
    return normalized === UNASSIGNED_DEPARTMENT_VALUE ? null : normalized;
  },
  z.enum(departmentEnum.enumValues, { message: 'Pilih bagian / unit kerja yang valid.' }).nullable()
);

function nullableTrimmedMax(max: number, label: string) {
  return z.preprocess(
    emptyToNull,
    z.string().max(max, `${label} tidak boleh melebihi ${max} karakter.`).nullable()
  );
}

export const createUserSchema = z.object({
  fullName: z
    .string('Nama lengkap wajib diisi.')
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(120, 'Nama lengkap tidak boleh melebihi 120 karakter.'),
  username: z
    .string('Username wajib diisi.')
    .trim()
    .toLowerCase()
    .min(3, 'Username minimal 3 karakter.')
    .max(50, 'Username tidak boleh melebihi 50 karakter.')
    .regex(USERNAME_PATTERN, 'Username hanya boleh berisi huruf kecil, angka, titik, _, atau -.'),
  gender: z.enum(genderEnum.enumValues, { message: 'Pilih jenis kelamin yang valid.' }),
  role: z.enum(userRoleEnum.enumValues, { message: 'Pilih peran akun yang valid.' }),
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  nip: nipFieldSchema,
  email: emailFieldSchema,
  department: departmentFieldSchema,
  position: nullableTrimmedMax(120, 'Jabatan'),
  phone: nullableTrimmedMax(30, 'Nomor telepon'),
});

export const editUserSchema = z.object({
  userId: z.uuid('ID pengguna tidak valid.'),
  nip: nipFieldSchema,
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  department: departmentFieldSchema,
  position: nullableTrimmedMax(120, 'Jabatan'),
});

export const userIdActionSchema = z.object({
  userId: z.uuid('ID pengguna tidak valid.'),
});

export const toggleUserStatusSchema = z.object({
  userId: z.uuid('ID pengguna tidak valid.'),
  isActive: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .transform((value) => value === true || value === 'true'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type EditUserInput = z.infer<typeof editUserSchema>;
export type UserFieldErrors = Record<string, string>;
export type UserActionIntent = 'create' | 'edit' | 'reset-password' | 'toggle-status' | 'delete';
export type UserActionData =
  | { ok: true; intent: UserActionIntent; message: string; slug?: string }
  | { ok: false; intent: UserActionIntent; error: string; fieldErrors?: UserFieldErrors };

export interface UserListQuery {
  page: number;
  limit: UserPageSize;
  q: string;
  department: Department | null;
  employeeType: EmployeeType | null;
}

function isPageSize(value: number): value is UserPageSize {
  return USER_PAGE_SIZE_OPTIONS.some((option) => option === value);
}

function parseOptionalDepartment(raw: string | null): Department | null {
  if (!raw || raw === ALL_FILTER_VALUE) return null;
  return departmentEnum.enumValues.includes(raw as Department) ? (raw as Department) : null;
}

function parseOptionalEmployeeType(raw: string | null): EmployeeType | null {
  if (!raw || raw === ALL_FILTER_VALUE) return null;
  return employeeTypeEnum.enumValues.includes(raw as EmployeeType) ? (raw as EmployeeType) : null;
}

/**
 * Parses and safely clamps URL search params for the Admin User Management table.
 * Invalid filter values gracefully fall back to defaults instead of throwing 400s.
 */
export function parseUserListQuery(searchParams: URLSearchParams): UserListQuery {
  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawLimit = Number(searchParams.get('limit'));
  const limit =
    Number.isInteger(rawLimit) && isPageSize(rawLimit) ? rawLimit : DEFAULT_USER_PAGE_SIZE;

  const q = (searchParams.get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  const department = parseOptionalDepartment(searchParams.get('department'));
  const employeeType = parseOptionalEmployeeType(searchParams.get('employeeType'));

  return { page, limit, q, department, employeeType };
}

export function extractUserFieldErrors(error: z.ZodError): UserFieldErrors {
  const fieldErrors: UserFieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

import {
  type Department,
  type EmployeeType,
  departmentEnum,
  employeeTypeEnum,
  genderEnum,
} from '@/db/schema/schema';
import { z } from 'zod';

import type { UserFieldErrors, UserListQuery } from '@/types/users';

import { ALL_FILTER_VALUE, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/table';
import { UNASSIGNED_DEPARTMENT_VALUE } from '@/constants/users';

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

export const fullNameFieldSchema = z
  .string('Nama lengkap wajib diisi.')
  .trim()
  .min(2, 'Nama lengkap minimal 2 karakter.')
  .max(120, 'Nama lengkap tidak boleh melebihi 120 karakter.');

export const usernameFieldSchema = z
  .string('Username wajib diisi.')
  .trim()
  .toLowerCase()
  .min(3, 'Username minimal 3 karakter.')
  .max(50, 'Username tidak boleh melebihi 50 karakter.')
  .regex(USERNAME_PATTERN, 'Username hanya boleh berisi huruf kecil, angka, titik, _, atau -.');

export const positionFieldSchema = nullableTrimmedMax(120, 'Jabatan');
export const phoneFieldSchema = nullableTrimmedMax(30, 'Nomor telepon');

export const createUserSchema = z.object({
  fullName: fullNameFieldSchema,
  username: usernameFieldSchema,
  gender: z.enum(genderEnum.enumValues, { message: 'Pilih jenis kelamin yang valid.' }),
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  nip: nipFieldSchema,
  email: emailFieldSchema,
  department: departmentFieldSchema,
  position: positionFieldSchema,
  phone: phoneFieldSchema,
});

export const editUserSchema = z.object({
  userId: z.uuid('ID pengguna tidak valid.'),
  nip: nipFieldSchema,
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  department: departmentFieldSchema,
  position: positionFieldSchema,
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

function parseOptionalDepartment(raw: string | null): Department | null {
  if (!raw || raw === ALL_FILTER_VALUE) return null;
  return departmentEnum.enumValues.find((value) => value === raw) ?? null;
}

function parseOptionalEmployeeType(raw: string | null): EmployeeType | null {
  if (!raw || raw === ALL_FILTER_VALUE) return null;
  return employeeTypeEnum.enumValues.find((value) => value === raw) ?? null;
}

/**
 * Parses and safely clamps URL search params for the Admin User Management table.
 * Invalid filter values gracefully fall back to defaults instead of throwing 400s.
 */
export function parseUserListQuery(searchParams: URLSearchParams): UserListQuery {
  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawLimit = Number(searchParams.get('limit'));
  const limit = PAGE_SIZE_OPTIONS.find((value) => value === rawLimit) ?? DEFAULT_PAGE_SIZE;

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

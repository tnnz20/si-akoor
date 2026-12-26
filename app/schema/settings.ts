import { employeeTypeEnum, genderEnum } from '@/db/schema/schema';
import { departmentFieldSchema, emailFieldSchema, nipFieldSchema } from '@/schema/user-management';
import { z } from 'zod';

import type { SettingsFieldErrors } from '@/types/settings';

const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export function hasLetterAndNumber(value: string): boolean {
  return /[a-zA-Z]/.test(value) && /\d/.test(value);
}

function emptyToNull(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
}

function nullableTrimmedMax(max: number, label: string) {
  return z.preprocess(
    emptyToNull,
    z.string().max(max, `${label} tidak boleh melebihi ${max} karakter.`).nullable()
  );
}

/**
 * Employee self-profile schema. Intentionally omits username, nip, employeeType,
 * department, and position so Zod strips any tampered restricted fields.
 */
export const updateEmployeeProfileSchema = z.object({
  fullName: z
    .string('Nama lengkap wajib diisi.')
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(120, 'Nama lengkap tidak boleh melebihi 120 karakter.'),
  email: emailFieldSchema,
  gender: z.enum(genderEnum.enumValues, { message: 'Pilih jenis kelamin yang valid.' }),
  phone: nullableTrimmedMax(30, 'Nomor telepon'),
});

/**
 * Admin self-profile schema extending personal fields with account & HR attributes.
 */
export const updateAdminProfileSchema = updateEmployeeProfileSchema.extend({
  username: z
    .string('Username wajib diisi.')
    .trim()
    .toLowerCase()
    .min(3, 'Username minimal 3 karakter.')
    .max(50, 'Username tidak boleh melebihi 50 karakter.')
    .regex(USERNAME_PATTERN, 'Username hanya boleh berisi huruf kecil, angka, titik, _, atau -.'),
  nip: nipFieldSchema,
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  department: departmentFieldSchema,
  position: nullableTrimmedMax(120, 'Jabatan'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string('Kata sandi saat ini wajib diisi.')
      .min(1, 'Kata sandi saat ini wajib diisi.'),
    newPassword: z
      .string('Kata sandi baru wajib diisi.')
      .min(PASSWORD_MIN_LENGTH, `Kata sandi baru minimal ${PASSWORD_MIN_LENGTH} karakter.`)
      .max(PASSWORD_MAX_LENGTH, `Kata sandi baru maksimal ${PASSWORD_MAX_LENGTH} karakter.`)
      .refine(hasLetterAndNumber, 'Kata sandi baru harus mengandung kombinasi huruf dan angka.'),
    confirmPassword: z
      .string('Konfirmasi kata sandi baru wajib diisi.')
      .min(1, 'Konfirmasi kata sandi baru wajib diisi.'),
  })
  .superRefine((value, ctx) => {
    if (value.currentPassword && value.newPassword && value.currentPassword === value.newPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['newPassword'],
        message: 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.',
      });
    }
    if (value.confirmPassword && value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Konfirmasi kata sandi baru tidak cocok.',
      });
    }
  });

export type UpdateEmployeeProfileInput = z.infer<typeof updateEmployeeProfileSchema>;
export type UpdateAdminProfileInput = z.infer<typeof updateAdminProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export function extractSettingsFieldErrors(error: z.ZodError): SettingsFieldErrors {
  const fieldErrors: SettingsFieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

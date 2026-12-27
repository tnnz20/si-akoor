import { employeeTypeEnum, genderEnum } from '@/db/schema/schema';
import { createPasswordSchema } from '@/schema/auth';
import {
  departmentFieldSchema,
  emailFieldSchema,
  fullNameFieldSchema,
  nipFieldSchema,
  phoneFieldSchema,
  positionFieldSchema,
  usernameFieldSchema,
} from '@/schema/user-management';
import { z } from 'zod';

import type { SettingsFieldErrors } from '@/types/settings';

/**
 * Employee self-profile schema. Intentionally omits username, nip, employeeType,
 * department, and position so Zod strips any tampered restricted fields.
 */
export const updateEmployeeProfileSchema = z.object({
  fullName: fullNameFieldSchema,
  email: emailFieldSchema,
  gender: z.enum(genderEnum.enumValues, { message: 'Pilih jenis kelamin yang valid.' }),
  phone: phoneFieldSchema,
});

/**
 * Admin self-profile schema extending personal fields with account & HR attributes.
 */
export const updateAdminProfileSchema = updateEmployeeProfileSchema.extend({
  username: usernameFieldSchema,
  nip: nipFieldSchema,
  employeeType: z.enum(employeeTypeEnum.enumValues, {
    message: 'Pilih status kepegawaian yang valid.',
  }),
  department: departmentFieldSchema,
  position: positionFieldSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string('Kata sandi saat ini wajib diisi.')
      .min(1, 'Kata sandi saat ini wajib diisi.'),
    newPassword: createPasswordSchema('Kata sandi baru'),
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

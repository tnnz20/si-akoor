import { z } from 'zod';

const MAX_IDENTIFIER_LENGTH = 100;
const MAX_PASSWORD_LENGTH = 100;

export const loginSchema = z.object({
  identifier: z
    .string('NIP atau username wajib diisi.')
    .trim()
    .min(1, 'NIP atau username wajib diisi.')
    .max(
      MAX_IDENTIFIER_LENGTH,
      `NIP atau username tidak boleh melebihi ${MAX_IDENTIFIER_LENGTH} karakter.`
    ),
  password: z
    .string('Kata sandi wajib diisi.')
    .min(1, 'Kata sandi wajib diisi.')
    .max(MAX_PASSWORD_LENGTH, `Kata sandi tidak boleh melebihi ${MAX_PASSWORD_LENGTH} karakter.`),
  rememberMe: z
    .union([z.boolean(), z.literal('true'), z.literal('false'), z.literal('on')])
    .optional()
    .transform((value) => value === true || value === 'true' || value === 'on'),
  redirectTo: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export type LoginFieldErrors = {
  identifier?: string;
  password?: string;
};

export function extractLoginFieldErrors(error: z.ZodError): LoginFieldErrors {
  const fieldErrors: LoginFieldErrors = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field === 'identifier' && !fieldErrors.identifier) {
      fieldErrors.identifier = issue.message;
    }
    if (field === 'password' && !fieldErrors.password) {
      fieldErrors.password = issue.message;
    }
  }

  return fieldErrors;
}

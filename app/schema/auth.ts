import { z } from 'zod';

const MAX_IDENTIFIER_LENGTH = 100;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export function hasUppercaseLetter(value: string): boolean {
  return /[A-Z]/.test(value);
}

export function hasSymbolCharacter(value: string): boolean {
  return /[^A-Za-z0-9\s]/.test(value);
}

export function createPasswordSchema(label = 'Kata sandi') {
  return z
    .string(`${label} wajib diisi.`)
    .min(1, `${label} wajib diisi.`)
    .min(PASSWORD_MIN_LENGTH, `${label} minimal ${PASSWORD_MIN_LENGTH} karakter.`)
    .max(PASSWORD_MAX_LENGTH, `${label} maksimal ${PASSWORD_MAX_LENGTH} karakter.`)
    .refine(hasUppercaseLetter, `${label} harus mengandung minimal 1 huruf kapital.`)
    .refine(hasSymbolCharacter, `${label} harus mengandung minimal 1 simbol.`);
}

export const loginSchema = z.object({
  identifier: z
    .string('NIP atau username wajib diisi.')
    .trim()
    .min(1, 'NIP atau username wajib diisi.')
    .max(
      MAX_IDENTIFIER_LENGTH,
      `NIP atau username tidak boleh melebihi ${MAX_IDENTIFIER_LENGTH} karakter.`
    ),
  password: createPasswordSchema('Kata sandi'),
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

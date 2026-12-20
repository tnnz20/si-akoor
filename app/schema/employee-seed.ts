import { z } from 'zod';

import { departmentEnum, employeeTypeEnum, genderEnum, userRoleEnum } from '../db/schema/schema';

export const EMPLOYEE_SEED_HEADERS = [
  'username',
  'email',
  'role',
  'full_name',
  'slug',
  'gender',
  'nip',
  'employee_type',
  'department',
  'position',
  'phone',
] as const;

const nullableTrimmed = (schema: z.ZodType<string, string> = z.string()) =>
  z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(schema.nullable());

const nullableDepartment = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.enum(departmentEnum.enumValues).nullable());

export const employeeSeedCsvRowSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(1, 'username is required')
      .transform((value) => value.toLowerCase()),
    email: nullableTrimmed(z.email('email must be a valid email address')).transform((value) =>
      value ? value.toLowerCase() : null
    ),
    role: z.string().trim().pipe(z.enum(userRoleEnum.enumValues)),
    full_name: z.string().trim().min(1, 'full_name is required'),
    slug: z
      .string()
      .trim()
      .min(1, 'slug is required')
      .transform((value) => value.toLowerCase()),
    gender: z.string().trim().pipe(z.enum(genderEnum.enumValues)),
    nip: nullableTrimmed(),
    employee_type: z.string().trim().pipe(z.enum(employeeTypeEnum.enumValues)),
    department: nullableDepartment,
    position: nullableTrimmed(),
    phone: nullableTrimmed(),
  })
  .transform((row) => ({
    username: row.username,
    email: row.email,
    role: row.role,
    fullName: row.full_name,
    slug: row.slug,
    gender: row.gender,
    nip: row.nip,
    employeeType: row.employee_type,
    department: row.department,
    position: row.position,
    phone: row.phone,
  }));

export type EmployeeSeed = z.infer<typeof employeeSeedCsvRowSchema>;

import type { Department, EmployeeType, Gender, UserRole } from '@/db/schema/schema';

export const DEPARTMENT_LABELS: Record<Department, string> = {
  general_affairs: 'Bagian Umum & Keuangan',
  parliamentary_legal: 'Bagian Persidangan & Hukum',
  budget_oversight: 'Bagian Penganggaran & Pengawasan',
};

export const EMPLOYEE_TYPE_LABELS: Record<EmployeeType, string> = {
  pns: 'PNS',
  pppk: 'PPPK',
  non_asn: 'Non-ASN',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  employee: 'Pegawai',
};

export const GENDER_LABELS: Record<Gender, string> = {
  male: 'Laki-laki',
  female: 'Perempuan',
};

export const UNASSIGNED_DEPARTMENT_VALUE = '__none__';
export const UNASSIGNED_DEPARTMENT_LABEL = 'Lintas Bagian / Sekretariat';

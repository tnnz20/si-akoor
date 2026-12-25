import type { Department, EmployeeType, UserRole } from '@/db/schema/schema';

export interface AuthUserIdentity {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  fullName: string;
  slug: string;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  avatarUrl: string | null;
}

export interface AuthUserPayload extends AuthUserIdentity {
  sid: string;
}

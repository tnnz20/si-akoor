import { and, eq, isNull, sql } from 'drizzle-orm';

import {
  type Department,
  type EmployeeType,
  type Gender,
  type UserRole,
  userProfiles,
  users,
} from '../app/db/schema/schema';
import { hashPassword } from '../app/lib/password.server';
import { type ScriptDb, getScriptDb } from './db';

type EmployeeSeed = {
  username: string;
  email: string | null;
  role: UserRole;
  fullName: string;
  slug: string;
  gender: Gender;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string;
  phone: string | null;
};

const SEED_EMPLOYEES: readonly EmployeeSeed[] = [
  {
    username: 'noor.ifansyah',
    email: 'setwan@tapinkab.go.id',
    role: 'admin',
    fullName: 'Drs. H. Noor Ifansyah, M.AP',
    slug: 'noor-ifansyah',
    gender: 'male',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: null,
    position: 'Secretary of DPRD',
    phone: '081250000001',
  },
  {
    username: 'rizky.fadillah',
    email: 'rizky.fadillah@tapinkab.go.id',
    role: 'employee',
    fullName: 'Muhammad Rizky Fadillah, S.STP',
    slug: 'rizky-fadillah',
    gender: 'male',
    nip: '199308152016091002',
    employeeType: 'pns',
    department: 'general_affairs',
    position: 'Head of General Affairs & Finance',
    phone: '081250000002',
  },
  {
    username: 'budi.santoso',
    email: null,
    role: 'employee',
    fullName: 'Budi Santoso',
    slug: 'budi-santoso',
    gender: 'male',
    nip: null,
    employeeType: 'non_asn',
    department: 'general_affairs',
    position: 'Operational Support Staff',
    phone: '081250000003',
  },
  {
    username: 'siti.rahmah',
    email: 'siti.rahmah@tapinkab.go.id',
    role: 'employee',
    fullName: 'Hj. Siti Rahmah, S.Sos',
    slug: 'siti-rahmah',
    gender: 'female',
    nip: '198405202009032007',
    employeeType: 'pns',
    department: 'parliamentary_legal',
    position: 'Head of Parliamentary & Legal Affairs',
    phone: '081250000004',
  },
  {
    username: 'norhaliza.putri',
    email: 'norhaliza.putri@tapinkab.go.id',
    role: 'employee',
    fullName: 'Norhaliza Putri, S.H',
    slug: 'norhaliza-putri',
    gender: 'female',
    nip: '199611032023212011',
    employeeType: 'pppk',
    department: 'parliamentary_legal',
    position: 'Legal Analyst',
    phone: '081250000005',
  },
  {
    username: 'ahmad.syauqi',
    email: 'ahmad.syauqi@tapinkab.go.id',
    role: 'employee',
    fullName: 'Ahmad Syauqi, S.E',
    slug: 'ahmad-syauqi',
    gender: 'male',
    nip: '198802142014021003',
    employeeType: 'pns',
    department: 'budget_oversight',
    position: 'Head of Budget & Oversight Facilitation',
    phone: '081250000006',
  },
  {
    username: 'rina.marlina',
    email: 'rina.marlina@tapinkab.go.id',
    role: 'employee',
    fullName: 'Rina Marlina, S.AP',
    slug: 'rina-marlina',
    gender: 'female',
    nip: '199409282024212008',
    employeeType: 'pppk',
    department: 'budget_oversight',
    position: 'Budget Facilitation Staff',
    phone: '081250000007',
  },
];

export async function seedEmployees(context?: ScriptDb) {
  const ownContext = !context ? await getScriptDb() : null;
  const db = context?.db ?? ownContext!.db;

  try {
    const defaultPassword = process.env.DEFAULT_USER_PASSWORD || 'Tapin2026!';
    console.log(`🌱 Seeding ${SEED_EMPLOYEES.length} sample employee accounts...`);

    for (const employee of SEED_EMPLOYEES) {
      const normalizedUsername = employee.username.toLowerCase();
      const normalizedEmail = employee.email ? employee.email.toLowerCase() : null;
      const passwordHash = hashPassword(defaultPassword);

      const [existingUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(sql`lower(${users.username}) = ${normalizedUsername}`, isNull(users.deletedAt)))
        .limit(1);

      let userId: string;

      if (existingUser) {
        userId = existingUser.id;
        await db
          .update(users)
          .set({
            username: normalizedUsername,
            email: normalizedEmail,
            passwordHash,
            role: employee.role,
            isActive: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId));
      } else {
        const [newUser] = await db
          .insert(users)
          .values({
            username: normalizedUsername,
            email: normalizedEmail,
            passwordHash,
            role: employee.role,
            isActive: true,
          })
          .returning({ id: users.id });
        userId = newUser.id;
      }

      const [existingProfile] = await db
        .select({ id: userProfiles.id })
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);

      if (existingProfile) {
        await db
          .update(userProfiles)
          .set({
            fullName: employee.fullName,
            slug: employee.slug,
            gender: employee.gender,
            nip: employee.nip,
            employeeType: employee.employeeType,
            department: employee.department,
            position: employee.position,
            phone: employee.phone,
            deletedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(userProfiles.id, existingProfile.id));
      } else {
        await db.insert(userProfiles).values({
          userId,
          fullName: employee.fullName,
          slug: employee.slug,
          gender: employee.gender,
          nip: employee.nip,
          employeeType: employee.employeeType,
          department: employee.department,
          position: employee.position,
          phone: employee.phone,
        });
      }
    }

    console.log(`✅ Seeded ${SEED_EMPLOYEES.length} sample employee accounts successfully.`);
  } finally {
    if (ownContext) {
      await ownContext.close();
    }
  }
}

if (process.argv[1]?.includes('seed-employees')) {
  seedEmployees()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Failed to seed employees:', err);
      process.exit(1);
    });
}

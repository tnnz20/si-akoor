import type { Department, EmployeeType, Gender, UserRole } from '../app/db/schema/schema';
import { type ScriptDb, getScriptDb } from './db';
import {
  isMainModule,
  isRemoteOrProduction,
  resolveSeedPassword,
  upsertSeedUser,
} from './seed-user';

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
  if (isRemoteOrProduction() && !process.argv.includes('--allow-sample-seed')) {
    throw new Error(
      'Refusing to seed sample employees with --ssh or NODE_ENV=production. Pass --allow-sample-seed if this is intentional (e.g., staging).'
    );
  }

  const defaultPassword = resolveSeedPassword('DEFAULT_USER_PASSWORD', 'Tapin2026!');

  let ownContext: ScriptDb | null = null;
  const scriptDb = context ?? (ownContext = await getScriptDb());

  try {
    console.log(`🌱 Seeding ${SEED_EMPLOYEES.length} sample employee accounts...`);

    const counts = { created: 0, repaired: 0, skipped: 0 };

    for (const employee of SEED_EMPLOYEES) {
      const result = await upsertSeedUser(scriptDb.db, {
        ...employee,
        password: defaultPassword,
      });

      if (result.status === 'created') counts.created += 1;
      else if (result.status === 'profile-repaired') counts.repaired += 1;
      else counts.skipped += 1;
    }

    console.log(
      `✅ Sample employees processed: ${counts.created} created, ${counts.repaired} profile-repaired, ${counts.skipped} skipped.`
    );
  } finally {
    if (ownContext) {
      await ownContext.close();
    }
  }
}

if (isMainModule(import.meta.url)) {
  seedEmployees().catch((err) => {
    console.error('❌ Failed to seed employees:', err);
    process.exitCode = 1;
  });
}

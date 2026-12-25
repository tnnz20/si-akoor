import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Unix timestamp helpers (milliseconds, 13-digit UTC epoch stored as PostgreSQL bigint)
const unixNowMs = () => Date.now();
const unixNowMsSql = sql`(floor(extract(epoch from now()) * 1000))::bigint`;

// ---------------------------------------------------------------------------
// 1. Enums
// ---------------------------------------------------------------------------

// User access role (Hak akses sistem)
export const userRoleEnum = pgEnum('user_role', [
  'admin', // Administrator Sistem
  'employee', // Pegawai Sekretariat DPRD
]);

// Gender (Jenis kelamin)
export const genderEnum = pgEnum('gender', [
  'male', // Laki-laki
  'female', // Perempuan
]);

// Indonesian employment status (Status kepegawaian — UU No. 20/2023 tentang ASN, Pasal 5)
// Note: ASN is the umbrella category encompassing both PNS and PPPK.
export const employeeTypeEnum = pgEnum('employee_type', [
  'pns', // PNS (Pegawai Negeri Sipil) — permanent ASN
  'pppk', // PPPK (Pegawai Pemerintah dengan Perjanjian Kerja) — contract ASN
  'non_asn', // Non-ASN (Tenaga Alih Daya / Honorer / support staff)
]);

// Sekretariat DPRD core departments (Bagian pada Sekretariat DPRD)
// Nullable on user_profiles for system admins or Sekretaris DPRD who oversee all 3 departments
export const departmentEnum = pgEnum('department', [
  'general_affairs', // Bagian Umum dan Keuangan
  'parliamentary_legal', // Bagian Rapat, Risalah, Persidangan, dan Perundang-undangan
  'budget_oversight', // Bagian Fasilitasi Penganggaran dan Pengawasan
]);

// ---------------------------------------------------------------------------
// 2. Users Table (Auth, Identity & RBAC)
// ---------------------------------------------------------------------------
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull(),
    email: text('email'),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').default('employee').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    lastLoginAt: bigint('last_login_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' }).default(unixNowMsSql).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .default(unixNowMsSql)
      .$onUpdate(unixNowMs)
      .notNull(),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('users_username_active_idx')
      .on(sql`lower(${table.username})`)
      .where(sql`${table.deletedAt} IS NULL`),
    uniqueIndex('users_email_active_idx')
      .on(sql`lower(${table.email})`)
      .where(sql`${table.deletedAt} IS NULL AND ${table.email} IS NOT NULL`),
  ]
);

// ---------------------------------------------------------------------------
// 3. User Profiles Table (Indonesian ASN Profile & Admin Detail Metadata)
// ---------------------------------------------------------------------------
export const userProfiles = pgTable(
  'user_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    slug: text('slug').notNull(),
    gender: genderEnum('gender').notNull(),
    nip: text('nip'),
    employeeType: employeeTypeEnum('employee_type').default('pns').notNull(),
    department: departmentEnum('department'),
    position: text('position'),
    phone: text('phone'),
    avatarUrl: text('avatar_url'),
    createdAt: bigint('created_at', { mode: 'number' }).default(unixNowMsSql).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .default(unixNowMsSql)
      .$onUpdate(unixNowMs)
      .notNull(),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('user_profiles_slug_active_idx')
      .on(sql`lower(${table.slug})`)
      .where(sql`${table.deletedAt} IS NULL`),
    uniqueIndex('user_profiles_nip_active_idx')
      .on(table.nip)
      .where(sql`${table.deletedAt} IS NULL AND ${table.nip} IS NOT NULL`),
    index('user_profiles_department_idx').on(table.department),
    index('user_profiles_employee_type_idx').on(table.employeeType),
  ]
);

// ---------------------------------------------------------------------------
// 4. Auth Sessions Table (Hashed Refresh Tokens & Per-Device Revocation)
// ---------------------------------------------------------------------------
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    remember: boolean('remember').default(false).notNull(),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }).default(unixNowMsSql).notNull(),
    revokedAt: bigint('revoked_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' }).default(unixNowMsSql).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .default(unixNowMsSql)
      .$onUpdate(unixNowMs)
      .notNull(),
  },
  (table) => [
    uniqueIndex('sessions_refresh_token_hash_idx').on(table.refreshTokenHash),
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ]
);

// ---------------------------------------------------------------------------
// 5. Survey Responses Table (Employee Satisfaction Feedback)
// ---------------------------------------------------------------------------
export const surveyResponses = pgTable(
  'survey_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rating: smallint('rating').notNull(),
    aspects: text('aspects')
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    comment: text('comment'),
    createdAt: bigint('created_at', { mode: 'number' }).default(unixNowMsSql).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .default(unixNowMsSql)
      .$onUpdate(unixNowMs)
      .notNull(),
  },
  (table) => [
    check('survey_responses_rating_check', sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
    index('survey_responses_user_id_created_at_idx').on(table.userId, table.createdAt),
    index('survey_responses_created_at_idx').on(table.createdAt),
    index('survey_responses_rating_idx').on(table.rating),
  ]
);

// ---------------------------------------------------------------------------
// 6. Relations
// ---------------------------------------------------------------------------
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  sessions: many(sessions),
  surveyResponses: many(surveyResponses),
}));

export const userProfilesRelations = relations(userProfiles, ({ one }) => ({
  user: one(users, {
    fields: [userProfiles.userId],
    references: [users.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const surveyResponsesRelations = relations(surveyResponses, ({ one }) => ({
  user: one(users, {
    fields: [surveyResponses.userId],
    references: [users.id],
  }),
}));

// ---------------------------------------------------------------------------
// 7. Inferred TypeScript Types
// ---------------------------------------------------------------------------
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type Gender = (typeof genderEnum.enumValues)[number];
export type EmployeeType = (typeof employeeTypeEnum.enumValues)[number];
export type Department = (typeof departmentEnum.enumValues)[number];

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type UserProfile = typeof userProfiles.$inferSelect;
export type NewUserProfile = typeof userProfiles.$inferInsert;

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

export type SurveyResponse = typeof surveyResponses.$inferSelect;
export type NewSurveyResponse = typeof surveyResponses.$inferInsert;

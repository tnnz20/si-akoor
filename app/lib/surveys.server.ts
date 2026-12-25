import { db } from '@/db/index.server';
import {
  type Department,
  type EmployeeType,
  surveyResponses,
  userProfiles,
  users,
} from '@/db/schema/schema';
import type { ParsedSurveyInput, SubmittedSurveySummary, SurveyListQuery } from '@/schema/survey';
import { type SQL, and, count, desc, eq, gte, or, sql } from 'drizzle-orm';

import { escapeLikePattern } from '@/lib/utils';

import {
  SURVEY_ASPECT_KEYS,
  SURVEY_RATING_VALUES,
  type SurveyAspectKey,
  type SurveyPeriod,
} from '@/constants/survey';

const WITA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SurveyRatingDistributionItem {
  rating: (typeof SURVEY_RATING_VALUES)[number];
  count: number;
  percentage: number;
}

export interface SurveyAspectBreakdownItem {
  key: SurveyAspectKey;
  count: number;
  percentage: number;
}

export interface SurveySummary {
  total: number;
  todayCount: number;
  averageRating: number;
  satisfiedCount: number;
  satisfiedRate: number;
  topAspect: SurveyAspectBreakdownItem | null;
}

export interface SurveyResponseEmployee {
  id: string;
  fullName: string;
  username: string;
  slug: string;
  nip: string | null;
  employeeType: EmployeeType;
  department: Department | null;
  position: string | null;
  isDeleted: boolean;
}

export interface SurveyResponseListItem {
  id: string;
  rating: number;
  aspects: SurveyAspectKey[];
  comment: string | null;
  createdAt: number;
  employee: SurveyResponseEmployee;
}

export interface SurveyListResult {
  items: SurveyResponseListItem[];
  totalFiltered: number;
  totalPages: number;
  page: number;
  limit: SurveyListQuery['limit'];
  summary: SurveySummary;
  ratingDistribution: SurveyRatingDistributionItem[];
  aspectBreakdown: SurveyAspectBreakdownItem[];
}

/**
 * Returns the UTC epoch ms corresponding to 00:00:00.000 WITA (Asia/Makassar, UTC+8)
 * for the calendar day containing `nowMs`.
 */
export function getWitaDayStartMs(nowMs: number = Date.now()): number {
  const shifted = nowMs + WITA_OFFSET_MS;
  const midnightShifted = shifted - (((shifted % DAY_MS) + DAY_MS) % DAY_MS);
  return midnightShifted - WITA_OFFSET_MS;
}

/**
 * Returns the inclusive lower-bound UTC epoch ms for a survey period filter in WITA,
 * or `null` when `period` is `'all'`.
 */
export function getPeriodStartEpochMs(
  period: SurveyPeriod,
  nowMs: number = Date.now()
): number | null {
  if (period === 'all') return null;

  const todayStart = getWitaDayStartMs(nowMs);
  if (period === 'today') return todayStart;
  if (period === '7d') return todayStart - 6 * DAY_MS;
  return todayStart - 29 * DAY_MS;
}

function toSurveyAspectKeys(values: readonly string[]): SurveyAspectKey[] {
  const result: SurveyAspectKey[] = [];
  for (const value of values) {
    const matched = SURVEY_ASPECT_KEYS.find((key) => key === value);
    if (matched) {
      result.push(matched);
    }
  }
  return result;
}

/**
 * Fetches the signed-in employee's most recent survey submissions.
 */
export async function getEmployeeRecentSurveys(
  userId: string,
  limit: number = 5
): Promise<SubmittedSurveySummary[]> {
  const rows = await db
    .select({
      id: surveyResponses.id,
      rating: surveyResponses.rating,
      aspects: surveyResponses.aspects,
      comment: surveyResponses.comment,
      createdAt: surveyResponses.createdAt,
    })
    .from(surveyResponses)
    .where(eq(surveyResponses.userId, userId))
    .orderBy(desc(surveyResponses.createdAt), desc(surveyResponses.id))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    aspects: toSurveyAspectKeys(row.aspects),
  }));
}

/**
 * Persists a validated employee satisfaction survey response.
 */
export async function createSurveyResponse(
  userId: string,
  input: ParsedSurveyInput
): Promise<SubmittedSurveySummary> {
  const [created] = await db
    .insert(surveyResponses)
    .values({
      userId,
      rating: Number(input.rating),
      aspects: input.aspects,
      comment: input.comment,
    })
    .returning({
      id: surveyResponses.id,
      rating: surveyResponses.rating,
      aspects: surveyResponses.aspects,
      comment: surveyResponses.comment,
      createdAt: surveyResponses.createdAt,
    });

  return {
    ...created,
    aspects: toSurveyAspectKeys(created.aspects),
  };
}

/**
 * Queries global survey analytics plus filtered, paginated responses for the admin dashboard.
 */
export async function listSurveyResponses(query: SurveyListQuery): Promise<SurveyListResult> {
  const nowMs = Date.now();
  const todayStart = getWitaDayStartMs(nowMs);
  const periodStart = getPeriodStartEpochMs(query.period, nowMs);

  const filterConditions: (SQL | undefined)[] = [];

  if (query.q.length > 0) {
    const pattern = `%${escapeLikePattern(query.q)}%`;
    filterConditions.push(
      or(
        sql`${userProfiles.fullName} ILIKE ${pattern} ESCAPE '\\'`,
        sql`${userProfiles.nip} ILIKE ${pattern} ESCAPE '\\'`,
        sql`${surveyResponses.comment} ILIKE ${pattern} ESCAPE '\\'`
      )
    );
  }

  if (query.department) {
    filterConditions.push(eq(userProfiles.department, query.department));
  }

  if (query.rating !== null) {
    filterConditions.push(eq(surveyResponses.rating, query.rating));
  }

  if (periodStart !== null) {
    filterConditions.push(gte(surveyResponses.createdAt, periodStart));
  }

  const whereFiltered = filterConditions.length > 0 ? and(...filterConditions) : undefined;

  const [[summaryRow], ratingRows, aspectRows, [filteredCountRow]] = await Promise.all([
    db
      .select({
        total: count(),
        todayCount: sql<number>`count(*) filter (where ${surveyResponses.createdAt} >= ${todayStart})::int`,
        sumRating: sql<number>`coalesce(sum(${surveyResponses.rating}), 0)::int`,
        satisfiedCount: sql<number>`count(*) filter (where ${surveyResponses.rating} >= 4)::int`,
      })
      .from(surveyResponses),
    db
      .select({
        rating: surveyResponses.rating,
        total: count(),
      })
      .from(surveyResponses)
      .groupBy(surveyResponses.rating),
    db
      .select({
        aspect: sql<string>`aspect`,
        total: sql<number>`count(*)::int`,
      })
      .from(sql`${surveyResponses}, unnest(${surveyResponses.aspects}) as aspect`)
      .groupBy(sql`aspect`),
    db
      .select({ total: count() })
      .from(surveyResponses)
      .innerJoin(users, eq(surveyResponses.userId, users.id))
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(whereFiltered),
  ]);

  const total = summaryRow?.total ?? 0;
  const todayCount = summaryRow?.todayCount ?? 0;
  const sumRating = summaryRow?.sumRating ?? 0;
  const satisfiedCount = summaryRow?.satisfiedCount ?? 0;
  const averageRating = total > 0 ? Number((sumRating / total).toFixed(1)) : 0;
  const satisfiedRate = total > 0 ? Math.round((satisfiedCount / total) * 100) : 0;

  const ratingCountMap = new Map<number, number>();
  for (const row of ratingRows) {
    ratingCountMap.set(row.rating, row.total);
  }

  const ratingDistribution: SurveyRatingDistributionItem[] = [...SURVEY_RATING_VALUES]
    .reverse()
    .map((rating) => {
      const value = ratingCountMap.get(rating) ?? 0;
      return {
        rating,
        count: value,
        percentage: total > 0 ? Math.round((value / total) * 100) : 0,
      };
    });

  const aspectCountMap = new Map<string, number>();
  for (const row of aspectRows) {
    aspectCountMap.set(row.aspect, row.total);
  }

  const aspectBreakdown: SurveyAspectBreakdownItem[] = SURVEY_ASPECT_KEYS.map((key) => {
    const value = aspectCountMap.get(key) ?? 0;
    return {
      key,
      count: value,
      percentage: total > 0 ? Math.round((value / total) * 100) : 0,
    };
  }).sort((a, b) => b.count - a.count);

  const topAspect = aspectBreakdown[0] && aspectBreakdown[0].count > 0 ? aspectBreakdown[0] : null;

  const totalFiltered = filteredCountRow?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / query.limit));
  const page = Math.min(Math.max(1, query.page), totalPages);
  const offset = (page - 1) * query.limit;

  const rawItems = await db
    .select({
      id: surveyResponses.id,
      rating: surveyResponses.rating,
      aspects: surveyResponses.aspects,
      comment: surveyResponses.comment,
      createdAt: surveyResponses.createdAt,
      employeeId: users.id,
      username: users.username,
      userDeletedAt: users.deletedAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      nip: userProfiles.nip,
      employeeType: userProfiles.employeeType,
      department: userProfiles.department,
      position: userProfiles.position,
      profileDeletedAt: userProfiles.deletedAt,
    })
    .from(surveyResponses)
    .innerJoin(users, eq(surveyResponses.userId, users.id))
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(whereFiltered)
    .orderBy(desc(surveyResponses.createdAt), desc(surveyResponses.id))
    .limit(query.limit)
    .offset(offset);

  const items: SurveyResponseListItem[] = rawItems.map((row) => ({
    id: row.id,
    rating: row.rating,
    aspects: toSurveyAspectKeys(row.aspects),
    comment: row.comment,
    createdAt: row.createdAt,
    employee: {
      id: row.employeeId,
      fullName: row.fullName,
      username: row.username,
      slug: row.slug,
      nip: row.nip,
      employeeType: row.employeeType,
      department: row.department,
      position: row.position,
      isDeleted: row.userDeletedAt !== null || row.profileDeletedAt !== null,
    },
  }));

  return {
    items,
    totalFiltered,
    totalPages,
    page,
    limit: query.limit,
    summary: {
      total,
      todayCount,
      averageRating,
      satisfiedCount,
      satisfiedRate,
      topAspect,
    },
    ratingDistribution,
    aspectBreakdown,
  };
}

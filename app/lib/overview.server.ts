import { db } from '@/db/index.server';
import {
  type ApelAttendanceStatus,
  type Department,
  apelAttendances,
  apelSessions,
  departmentEnum,
  surveyResponses,
  userProfiles,
  users,
} from '@/db/schema/schema';
import {
  type SQL,
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';

import { getWitaWeekRange } from '@/lib/overview';

import type {
  AdminOverviewData,
  OverviewAttendanceRow,
  OverviewDepartmentOption,
  OverviewDraftSession,
  OverviewKpiCard,
  OverviewLatestSession,
  OverviewTrendBar,
  OverviewTrendTab,
  OverviewUnitFilter,
} from '@/types/overview';

import {
  ATTENDANCE_TARGET_PERCENT,
  DASHBOARD_UNIT_LABELS,
  DASHBOARD_UNIT_SHORT_LABELS,
} from '@/constants/dashboard';

const DRAFT_LIST_LIMIT = 5;

function activeEmployeeFilter(unit: OverviewUnitFilter): SQL {
  const base = and(eq(users.role, 'employee'), eq(users.isActive, true), isNull(users.deletedAt));
  return unit === 'all' ? base! : and(base, eq(userProfiles.department, unit))!;
}

async function getActiveEmployeeCountsByDept(): Promise<{
  allTotal: number;
  byDept: Map<Department, number>;
}> {
  const rows = await db
    .select({
      department: userProfiles.department,
      total: count(),
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(activeEmployeeFilter('all'))
    .groupBy(userProfiles.department);

  const byDept = new Map<Department, number>();
  let allTotal = 0;

  for (const row of rows) {
    const qty = Number(row.total ?? 0);
    allTotal += qty;
    if (row.department) {
      byDept.set(row.department, qty);
    }
  }

  return { allTotal, byDept };
}

function buildDepartmentOptions(
  allTotal: number,
  byDept: ReadonlyMap<Department, number>
): OverviewDepartmentOption[] {
  return [
    { key: 'all', label: DASHBOARD_UNIT_LABELS.all, total: allTotal },
    ...departmentEnum.enumValues.map((dept) => ({
      key: dept,
      label: DASHBOARD_UNIT_LABELS[dept],
      total: byDept.get(dept) ?? 0,
    })),
  ];
}

interface ScopedAttendanceSummary {
  present: number;
  excused: number;
  duty: number;
  totalSlots: number;
}

async function computePeriodAttendance(
  sessionIds: readonly string[],
  activeByDept: ReadonlyMap<Department, number>,
  activeInScope: number,
  unit: OverviewUnitFilter,
  includeByDept: boolean
): Promise<{
  totals: ScopedAttendanceSummary;
  bySession: Map<string, { present: number; total: number }>;
  byDept: Map<Department, { present: number; total: number }>;
}> {
  const bySession = new Map<string, { present: number; total: number }>();
  const byDept = new Map<Department, { present: number; total: number }>();
  const totals: ScopedAttendanceSummary = { present: 0, excused: 0, duty: 0, totalSlots: 0 };

  if (sessionIds.length === 0) {
    return { totals, bySession, byDept };
  }

  // When `includeByDept` is true, fetch all departments so `Per Bagian` always reflects real
  // sibling department rates while `totals` and `bySession` remain scoped to `unit` in memory.
  const whereConditions: SQL[] = [inArray(apelAttendances.apelSessionId, [...sessionIds])];
  if (!includeByDept && unit !== 'all') {
    whereConditions.push(eq(userProfiles.department, unit));
  }

  const attendanceRows = await db
    .select({
      sessionId: apelAttendances.apelSessionId,
      status: apelAttendances.status,
      department: userProfiles.department,
      role: users.role,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
    })
    .from(apelAttendances)
    .innerJoin(users, eq(users.id, apelAttendances.userId))
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(and(...whereConditions));

  const inactiveMarkedBySession = new Map<string, number>();
  const presentBySession = new Map<string, number>();
  const deptPresentCounts = new Map<Department, number>();
  const deptInactiveCounts = new Map<Department, number>();

  for (const row of attendanceRows) {
    const isInactiveOrDeleted = row.role !== 'employee' || !row.isActive || row.deletedAt !== null;
    const inScope = unit === 'all' || row.department === unit;

    if (includeByDept && row.department) {
      if (row.status === 'present') {
        deptPresentCounts.set(row.department, (deptPresentCounts.get(row.department) ?? 0) + 1);
      }
      if (isInactiveOrDeleted) {
        deptInactiveCounts.set(row.department, (deptInactiveCounts.get(row.department) ?? 0) + 1);
      }
    }

    if (!inScope) continue;

    if (row.status === 'present') {
      totals.present++;
      presentBySession.set(row.sessionId, (presentBySession.get(row.sessionId) ?? 0) + 1);
    } else if (row.status === 'excused') {
      totals.excused++;
    } else if (row.status === 'duty') {
      totals.duty++;
    }

    if (isInactiveOrDeleted) {
      inactiveMarkedBySession.set(
        row.sessionId,
        (inactiveMarkedBySession.get(row.sessionId) ?? 0) + 1
      );
    }
  }

  for (const sessionId of sessionIds) {
    const sessionTotal = activeInScope + (inactiveMarkedBySession.get(sessionId) ?? 0);
    const sessionPresent = presentBySession.get(sessionId) ?? 0;
    totals.totalSlots += sessionTotal;
    bySession.set(sessionId, { present: sessionPresent, total: sessionTotal });
  }

  if (includeByDept) {
    for (const dept of departmentEnum.enumValues) {
      const deptSlots =
        (activeByDept.get(dept) ?? 0) * sessionIds.length + (deptInactiveCounts.get(dept) ?? 0);
      byDept.set(dept, {
        present: deptPresentCounts.get(dept) ?? 0,
        total: deptSlots,
      });
    }
  }

  return { totals, bySession, byDept };
}

async function getWeeklySurveySummary(
  weekStartMs: number,
  weekEndMs: number,
  unit: OverviewUnitFilter
): Promise<{ count: number; averageRating: number }> {
  const conditions: SQL[] = [
    gte(surveyResponses.createdAt, weekStartMs),
    lt(surveyResponses.createdAt, weekEndMs),
  ];

  if (unit !== 'all') {
    conditions.push(eq(userProfiles.department, unit));
    const [row] = await db
      .select({
        total: count(),
        avgRating: sql<number>`coalesce(avg(${surveyResponses.rating}), 0)::float`,
      })
      .from(surveyResponses)
      .innerJoin(userProfiles, eq(userProfiles.userId, surveyResponses.userId))
      .where(and(...conditions));
    return {
      count: Number(row?.total ?? 0),
      averageRating: Number(row?.avgRating ?? 0),
    };
  }

  const [row] = await db
    .select({
      total: count(),
      avgRating: sql<number>`coalesce(avg(${surveyResponses.rating}), 0)::float`,
    })
    .from(surveyResponses)
    .where(and(...conditions));

  return {
    count: Number(row?.total ?? 0),
    averageRating: Number(row?.avgRating ?? 0),
  };
}

async function getDraftApelSessions(
  activeEmployeeCount: number
): Promise<{ total: number; items: OverviewDraftSession[] }> {
  const [totalRow] = await db
    .select({ total: count() })
    .from(apelSessions)
    .where(eq(apelSessions.status, 'draft'));

  const total = Number(totalRow?.total ?? 0);
  if (total === 0) {
    return { total: 0, items: [] };
  }

  const rows = await db
    .select({
      id: apelSessions.id,
      title: apelSessions.title,
      apelDate: apelSessions.apelDate,
      audioKey: apelSessions.audioKey,
    })
    .from(apelSessions)
    .where(eq(apelSessions.status, 'draft'))
    .orderBy(desc(apelSessions.apelDate), desc(apelSessions.id))
    .limit(DRAFT_LIST_LIMIT);

  const draftIds = rows.map((row) => row.id);
  const grouped = await db
    .select({
      sessionId: apelAttendances.apelSessionId,
      recorded: count(),
      markedInactiveOrDeleted: sql<number>`count(*) filter (where ${users.role} <> 'employee' or ${users.isActive} = false or ${users.deletedAt} is not null)::int`,
    })
    .from(apelAttendances)
    .innerJoin(users, eq(users.id, apelAttendances.userId))
    .where(inArray(apelAttendances.apelSessionId, draftIds))
    .groupBy(apelAttendances.apelSessionId);

  const aggMap = new Map<string, { recorded: number; inactive: number }>();
  for (const agg of grouped) {
    aggMap.set(agg.sessionId, {
      recorded: Number(agg.recorded ?? 0),
      inactive: Number(agg.markedInactiveOrDeleted ?? 0),
    });
  }

  const items: OverviewDraftSession[] = rows.map((row) => {
    const agg = aggMap.get(row.id) ?? { recorded: 0, inactive: 0 };
    const totalCount = activeEmployeeCount + agg.inactive;
    const progress = totalCount > 0 ? Math.round((agg.recorded / totalCount) * 100) : 0;

    return {
      id: row.id,
      title: row.title,
      apelDate: row.apelDate,
      hasAudio: row.audioKey !== null,
      recordedCount: agg.recorded,
      totalCount,
      progress,
    };
  });

  return { total, items };
}

async function getLatestSessionAttendance(
  latestWeekly: {
    id: string;
    title: string;
    apelDate: number;
    status: 'draft' | 'published';
  } | null,
  unit: OverviewUnitFilter
): Promise<OverviewLatestSession | null> {
  let target = latestWeekly;
  const isCurrentWeek = latestWeekly !== null;

  if (!target) {
    const [fallback] = await db
      .select({
        id: apelSessions.id,
        title: apelSessions.title,
        apelDate: apelSessions.apelDate,
        status: apelSessions.status,
      })
      .from(apelSessions)
      .orderBy(desc(apelSessions.apelDate), desc(apelSessions.id))
      .limit(1);
    target = fallback ?? null;
  }

  if (!target) return null;

  const baseEligibility = or(
    and(eq(users.role, 'employee'), eq(users.isActive, true), isNull(users.deletedAt)),
    sql`${apelAttendances.id} IS NOT NULL`
  );
  const whereClause =
    unit === 'all' ? baseEligibility : and(baseEligibility, eq(userProfiles.department, unit));

  const rawRows = await db
    .select({
      id: users.id,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
      fullName: userProfiles.fullName,
      slug: userProfiles.slug,
      nip: userProfiles.nip,
      department: userProfiles.department,
      position: userProfiles.position,
      status: apelAttendances.status,
      reason: apelAttendances.reason,
    })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .leftJoin(
      apelAttendances,
      and(eq(apelAttendances.userId, users.id), eq(apelAttendances.apelSessionId, target.id))
    )
    .where(whereClause)
    .orderBy(asc(userProfiles.fullName), asc(users.username));

  const rows: OverviewAttendanceRow[] = rawRows.map((row) => {
    const status: ApelAttendanceStatus | null = row.status;
    return {
      id: row.id,
      fullName: row.fullName,
      slug: row.slug,
      nip: row.nip,
      department: row.department,
      position: row.position,
      isActive: row.isActive,
      isDeleted: row.deletedAt !== null,
      status,
      reason: row.reason,
    };
  });

  return {
    id: target.id,
    title: target.title,
    apelDate: target.apelDate,
    status: target.status,
    isCurrentWeek,
    rows,
  };
}

/**
 * Loads all real database metrics for the Admin Overview (/dashboard) scoped to the current
 * Monday–Sunday WITA week and the active sidebar unit filter.
 */
export async function getAdminOverviewData(
  unit: OverviewUnitFilter,
  nowMs: number = Date.now()
): Promise<AdminOverviewData> {
  const week = getWitaWeekRange(nowMs);

  const [activeCounts, weeklySessions, prevWeekSessions, weeklySurvey] = await Promise.all([
    getActiveEmployeeCountsByDept(),
    db
      .select({
        id: apelSessions.id,
        title: apelSessions.title,
        apelDate: apelSessions.apelDate,
        status: apelSessions.status,
      })
      .from(apelSessions)
      .where(
        and(gte(apelSessions.apelDate, week.weekStartMs), lt(apelSessions.apelDate, week.weekEndMs))
      )
      .orderBy(desc(apelSessions.apelDate), desc(apelSessions.id)),
    db
      .select({ id: apelSessions.id })
      .from(apelSessions)
      .where(
        and(
          gte(apelSessions.apelDate, week.prevWeekStartMs),
          lt(apelSessions.apelDate, week.prevWeekEndMs)
        )
      ),
    getWeeklySurveySummary(week.weekStartMs, week.weekEndMs, unit),
  ]);

  const activeAllCount = activeCounts.allTotal;
  const activeScopeCount = unit === 'all' ? activeAllCount : (activeCounts.byDept.get(unit) ?? 0);

  const [weeklyAttendance, prevAttendance, draftResult, latestSession] = await Promise.all([
    computePeriodAttendance(
      weeklySessions.map((s) => s.id),
      activeCounts.byDept,
      activeScopeCount,
      unit,
      true
    ),
    computePeriodAttendance(
      prevWeekSessions.map((s) => s.id),
      activeCounts.byDept,
      activeScopeCount,
      unit,
      false
    ),
    getDraftApelSessions(activeAllCount),
    getLatestSessionAttendance(weeklySessions[0] ?? null, unit),
  ]);

  const { totals } = weeklyAttendance;
  const currentRate = totals.totalSlots > 0 ? (totals.present / totals.totalSlots) * 100 : 0;
  const hasPrevBaseline = prevAttendance.totals.totalSlots > 0 && totals.totalSlots > 0;
  const prevRate = hasPrevBaseline
    ? (prevAttendance.totals.present / prevAttendance.totals.totalSlots) * 100
    : 0;
  const rateDelta = hasPrevBaseline ? currentRate - prevRate : null;

  const publishedCount = weeklySessions.filter((s) => s.status === 'published').length;
  const draftCount = weeklySessions.length - publishedCount;

  const kpis: OverviewKpiCard[] = [
    {
      id: 'attendance-rate',
      label: 'Tingkat Kehadiran',
      value: `${currentRate.toFixed(1)}%`,
      badge: rateDelta === null ? '' : `${rateDelta >= 0 ? '+' : ''}${rateDelta.toFixed(1)}%`,
      badgeTone: rateDelta === null || rateDelta >= 0 ? 'emerald' : 'rose',
      badgeStyle: 'pill',
      detail:
        totals.totalSlots > 0
          ? `${totals.present} dari ${totals.totalSlots} slot apel minggu ini`
          : 'Belum ada kegiatan apel minggu ini',
    },
    {
      id: 'total-sessions',
      label: 'Total Kegiatan',
      value: String(weeklySessions.length),
      badge: 'Sesi',
      badgeTone: 'neutral',
      badgeStyle: 'text',
      detail: `${publishedCount} dipublikasikan · ${draftCount} draf`,
    },
    {
      id: 'duty-and-excused',
      label: 'Dinas Luar & Izin',
      value: String(totals.duty + totals.excused),
      badge: 'Pegawai',
      badgeTone: 'neutral',
      badgeStyle: 'text',
      detail: `${totals.duty} Dinas Luar · ${totals.excused} Izin`,
    },
    {
      id: 'survey-satisfaction',
      label: 'Survei Kepuasan',
      value: weeklySurvey.count > 0 ? `${weeklySurvey.averageRating.toFixed(1)} / 5` : '—',
      badge: `${weeklySurvey.count} Respon`,
      badgeTone: weeklySurvey.count > 0 ? 'emerald' : 'neutral',
      badgeStyle: 'pill',
      detail:
        weeklySurvey.count > 0
          ? 'Rata-rata survei pegawai minggu ini'
          : 'Belum ada respon survei minggu ini',
    },
  ];

  // Weekly trend bars (Mon–Fri, plus Sat/Sun dynamically when weekend sessions exist)
  const sessionByDate = new Map<number, string>();
  for (const session of weeklySessions) {
    sessionByDate.set(session.apelDate, session.id);
  }

  const displayedDays = [
    ...week.weekdays,
    ...week.weekendDays.filter((day) => sessionByDate.has(day.dateMs)),
  ];

  const weekBars: OverviewTrendBar[] = displayedDays.map(({ label, dateMs }) => {
    const sessionId = sessionByDate.get(dateMs);
    if (!sessionId) {
      return { key: label, label, value: 0, hasData: false };
    }
    const stat = weeklyAttendance.bySession.get(sessionId);
    const pct = stat && stat.total > 0 ? Math.round((stat.present / stat.total) * 100) : 0;
    return { key: label, label, value: pct, hasData: true };
  });

  const hasWeekData = weekBars.some((bar) => bar.hasData);
  const weekSummary = !hasWeekData
    ? 'Belum ada sesi apel minggu ini'
    : `Rata-rata: ${currentRate.toFixed(1)}% (${
        currentRate >= ATTENDANCE_TARGET_PERCENT ? 'Melampaui Target' : 'Di Bawah Target'
      })`;

  // Department trend bars across this week's sessions
  const deptBars: OverviewTrendBar[] = departmentEnum.enumValues.map((dept) => {
    const stat = weeklyAttendance.byDept.get(dept);
    const hasData = Boolean(stat && stat.total > 0);
    const pct = hasData && stat ? Math.round((stat.present / stat.total) * 100) : 0;
    return {
      key: dept,
      label: DASHBOARD_UNIT_SHORT_LABELS[dept],
      value: pct,
      hasData,
    };
  });

  const topDeptBar = [...deptBars]
    .filter((bar) => bar.hasData)
    .sort((a, b) => b.value - a.value)[0];

  const deptSummary = topDeptBar
    ? `Tertinggi: ${topDeptBar.label} (${topDeptBar.value}%)`
    : 'Belum ada data kehadiran per bagian';

  const trends: OverviewTrendTab[] = [
    {
      key: 'week',
      label: 'Minggu Ini',
      summary: weekSummary,
      hasAnyData: hasWeekData,
      bars: weekBars,
    },
    {
      key: 'department',
      label: 'Per Bagian',
      summary: deptSummary,
      hasAnyData: Boolean(topDeptBar),
      bars: [
        ...deptBars,
        {
          key: 'target',
          label: 'Target TPP',
          value: ATTENDANCE_TARGET_PERCENT,
          hasData: true,
          isTarget: true,
        },
      ],
    },
  ];

  const departmentOptions = buildDepartmentOptions(activeCounts.allTotal, activeCounts.byDept);

  return {
    unit,
    scopeLabel: DASHBOARD_UNIT_LABELS[unit],
    departmentOptions,
    todayLabel: week.todayLabel,
    todayIso: week.todayIso,
    weekRangeLabel: week.weekRangeLabel,
    kpis,
    trends,
    draftTotalCount: draftResult.total,
    draftSessions: draftResult.items,
    latestSession,
  };
}

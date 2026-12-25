import type { Department, EmployeeType } from '@/db/schema/schema';

import type { SURVEY_RATING_VALUES, SurveyAspectKey, SurveyPeriod } from '@/constants/survey';
import type { PageSize } from '@/constants/table';

export type SurveyFieldErrors = Partial<Record<'rating' | 'aspects' | 'comment', string>>;

export interface SubmittedSurveySummary {
  id: string;
  rating: number;
  aspects: SurveyAspectKey[];
  comment: string | null;
  createdAt: number;
}

export type SurveyActionData =
  | { ok: true; message: string; response: SubmittedSurveySummary }
  | { ok: false; error: string; fieldErrors?: SurveyFieldErrors };

export interface SurveyListQuery {
  q: string;
  department: Department | null;
  rating: (typeof SURVEY_RATING_VALUES)[number] | null;
  period: SurveyPeriod;
  page: number;
  limit: PageSize;
}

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
  limit: PageSize;
  summary: SurveySummary;
  ratingDistribution: SurveyRatingDistributionItem[];
  aspectBreakdown: SurveyAspectBreakdownItem[];
}

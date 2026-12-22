import { type Department, departmentEnum } from '@/db/schema/schema';
import { z } from 'zod';

import {
  DEFAULT_SURVEY_PAGE_SIZE,
  SURVEY_ASPECT_KEYS,
  SURVEY_PAGE_SIZE_OPTIONS,
  SURVEY_PERIOD_VALUES,
  SURVEY_RATING_VALUES,
  type SurveyAspectKey,
  type SurveyPeriod,
} from '@/constants/survey';

export const MAX_COMMENT_LENGTH = 500;

export const surveySchema = z.object({
  rating: z.enum(['1', '2', '3', '4', '5'], 'Pilih salah satu nilai kepuasan terlebih dahulu.'),
  aspects: z
    .array(z.enum(SURVEY_ASPECT_KEYS, 'Aspek penilaian tidak valid.'))
    .default([])
    .transform((items) => Array.from(new Set(items))),
  comment: z
    .string()
    .trim()
    .max(MAX_COMMENT_LENGTH, `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter.`)
    .transform((value) => (value.length > 0 ? value : null)),
});

export type SurveyFormInput = z.input<typeof surveySchema>;
export type ParsedSurveyInput = z.output<typeof surveySchema>;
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

export function extractSurveyFieldErrors(error: z.ZodError): SurveyFieldErrors {
  const fieldErrors: SurveyFieldErrors = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field === 'rating' && !fieldErrors.rating) {
      fieldErrors.rating = issue.message;
    } else if (field === 'aspects' && !fieldErrors.aspects) {
      fieldErrors.aspects = issue.message;
    } else if (field === 'comment' && !fieldErrors.comment) {
      fieldErrors.comment = issue.message;
    }
  }

  return fieldErrors;
}

export interface SurveyListQuery {
  q: string;
  department: Department | null;
  rating: (typeof SURVEY_RATING_VALUES)[number] | null;
  period: SurveyPeriod;
  page: number;
  limit: (typeof SURVEY_PAGE_SIZE_OPTIONS)[number];
}

export function parseSurveyListQuery(searchParams: URLSearchParams): SurveyListQuery {
  const q = (searchParams.get('q') ?? '').trim().slice(0, 100);

  const rawDepartment = searchParams.get('department') ?? '';
  const department = departmentEnum.enumValues.find((value) => value === rawDepartment) ?? null;

  const rawRating = Number(searchParams.get('rating'));
  const rating = SURVEY_RATING_VALUES.find((value) => value === rawRating) ?? null;

  const rawPeriod = searchParams.get('period') ?? '';
  const period = SURVEY_PERIOD_VALUES.find((value) => value === rawPeriod) ?? 'all';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawLimit = Number(searchParams.get('limit'));
  const limit =
    SURVEY_PAGE_SIZE_OPTIONS.find((value) => value === rawLimit) ?? DEFAULT_SURVEY_PAGE_SIZE;

  return { q, department, rating, period, page, limit };
}

import type { Department } from '@/db/schema/schema';

export const SURVEY_SENTIMENT_TONE: Record<number, string> = {
  1: 'border-rose-200 bg-rose-50 text-rose-900',
  2: 'border-amber-200 bg-amber-50 text-amber-900',
  3: 'border-rule bg-neutral-100 text-neutral-800',
  4: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  5: 'border-emerald-300 bg-emerald-100/80 text-emerald-950',
};

export const SURVEY_RATING_BADGE_CLASS: Record<number, string> = {
  1: 'border-transparent bg-rose-100 text-rose-900',
  2: 'border-transparent bg-amber-100 text-amber-900',
  3: 'border-transparent bg-neutral-100 text-neutral-800',
  4: 'border-transparent bg-emerald-100 text-emerald-900',
  5: 'border-transparent bg-emerald-100 text-emerald-950',
};

export const SURVEY_DEPARTMENT_BADGE_CLASS: Record<Department, string> = {
  general_affairs: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  parliamentary_legal: 'border-indigo-200 bg-indigo-100 text-indigo-900',
  budget_oversight: 'border-amber-200 bg-amber-100 text-amber-900',
};

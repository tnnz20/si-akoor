import type { Department } from '@/db/schema/schema';

export const DEPARTMENT_BADGE_CLASS: Record<Department, string> = {
  general_affairs: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  parliamentary_legal: 'border-indigo-200 bg-indigo-100 text-indigo-900',
  budget_oversight: 'border-amber-200 bg-amber-100 text-amber-900',
};

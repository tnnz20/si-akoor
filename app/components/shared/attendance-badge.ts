import type { AttendanceDisplayStatus } from '@/types/apel';

export const ATTENDANCE_BADGE_CLASS: Record<AttendanceDisplayStatus, string> = {
  present: 'border-transparent bg-emerald-100 text-emerald-900',
  excused: 'border-transparent bg-amber-100 text-amber-900',
  sick: 'border-transparent bg-rose-100 text-rose-900',
  duty: 'border-transparent bg-sky-100 text-sky-900',
  unset: 'border-transparent bg-neutral-100 text-neutral-700',
};

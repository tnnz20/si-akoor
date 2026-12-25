import { Link } from 'react-router';

import type { SurveyResponseListItem } from '@/lib/surveys.server';
import { formatUnixTimestamp } from '@/lib/utils';

import { SURVEY_RATING_BADGE_CLASS } from '@/components/survey/survey-display';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { SURVEY_ASPECT_LABELS, SURVEY_RATING_LABELS } from '@/constants/survey';
import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  UNASSIGNED_DEPARTMENT_LABEL,
} from '@/constants/users';

import { ArrowUpRight, Clock, MessageSquareText, Star, Tag } from 'lucide-react';

interface SurveyDetailDialogProps {
  item: SurveyResponseListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SurveyDetailDialog({ item, open, onOpenChange }: SurveyDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-rule bg-paper-card dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:w-full sm:max-w-lg">
        {item ? (
          <>
            <div className="border-rule shrink-0 border-b px-5 pt-5 pr-12 pb-4 sm:px-6 sm:pr-12">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge
                  className={`gap-1 font-bold tabular-nums ${SURVEY_RATING_BADGE_CLASS[item.rating] ?? 'border-transparent bg-neutral-100 text-neutral-800'}`}
                >
                  <Star aria-hidden="true" className="size-3 fill-amber-400 text-amber-500" />
                  {item.rating}/5 · {SURVEY_RATING_LABELS[item.rating] ?? `Rating ${item.rating}`}
                </Badge>
                <Badge className="gap-1 border-transparent bg-neutral-100 text-neutral-700 tabular-nums">
                  <Clock aria-hidden="true" className="size-3" />
                  {formatUnixTimestamp(item.createdAt)} WITA
                </Badge>
              </div>
              <DialogHeader className="text-left">
                <DialogTitle className="text-lg font-extrabold tracking-tight text-neutral-900">
                  {item.employee.fullName}
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-600 sm:text-sm">
                  @{item.employee.username}
                  {item.employee.position ? ` · ${item.employee.position}` : ''}
                  {item.employee.isDeleted ? ' · Akun dihapus' : ''}
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs sm:px-6">
              <dl className="grid gap-2.5 sm:grid-cols-2">
                <div className="border-rule bg-paper min-w-0 rounded-2xl border p-3.5 sm:col-span-2">
                  <dt className="text-ink-muted font-medium">Bagian / Unit Kerja</dt>
                  <dd className="mt-0.5 font-bold text-neutral-900">
                    {item.employee.department
                      ? DEPARTMENT_LABELS[item.employee.department]
                      : UNASSIGNED_DEPARTMENT_LABEL}
                  </dd>
                </div>
                <div className="border-rule bg-paper min-w-0 rounded-2xl border p-3.5">
                  <dt className="text-ink-muted font-medium">Status</dt>
                  <dd className="mt-0.5 font-bold text-neutral-900">
                    {EMPLOYEE_TYPE_LABELS[item.employee.employeeType]}
                  </dd>
                </div>
                <div className="border-rule bg-paper min-w-0 rounded-2xl border p-3.5">
                  <dt className="text-ink-muted font-medium">NIP</dt>
                  <dd className="mt-0.5 font-bold text-neutral-900 tabular-nums">
                    {item.employee.nip ?? '-'}
                  </dd>
                </div>
              </dl>

              <section aria-labelledby="survey-detail-aspects-heading" className="space-y-2">
                <h3
                  id="survey-detail-aspects-heading"
                  className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-neutral-700 uppercase"
                >
                  <Tag aria-hidden="true" className="size-3.5 text-emerald-700" />
                  Aspek Dipilih ({item.aspects.length})
                </h3>
                {item.aspects.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {item.aspects.map((aspectKey) => (
                      <Badge
                        key={aspectKey}
                        className="border-transparent bg-emerald-100 text-emerald-900"
                      >
                        {SURVEY_ASPECT_LABELS[aspectKey]}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-ink-muted italic">Tidak ada aspek spesifik yang dipilih.</p>
                )}
              </section>

              <section aria-labelledby="survey-detail-comment-heading" className="space-y-2">
                <h3
                  id="survey-detail-comment-heading"
                  className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-neutral-700 uppercase"
                >
                  <MessageSquareText aria-hidden="true" className="size-3.5 text-emerald-700" />
                  Komentar / Saran
                </h3>
                <p className="border-rule bg-paper rounded-2xl border p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-neutral-800">
                  {item.comment ? (
                    item.comment
                  ) : (
                    <span className="text-ink-muted italic">Responden tidak menulis komentar.</span>
                  )}
                </p>
              </section>
            </div>

            <div className="border-rule bg-paper/70 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 sm:px-6">
              {item.employee.isDeleted ? (
                <span className="text-ink-muted text-xs">Profil pegawai telah dihapus.</span>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="border-rule bg-paper-card rounded-xl text-xs font-semibold text-neutral-900 hover:bg-neutral-100"
                >
                  <Link to={`/dashboard/users/${item.employee.slug}`}>
                    Lihat Profil Pegawai
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="border-rule bg-paper-card rounded-xl whitespace-nowrap hover:bg-neutral-100"
              >
                Tutup
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

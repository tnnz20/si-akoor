import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { MAX_COMMENT_LENGTH, extractSurveyFieldErrors, surveySchema } from '@/schema/survey';
import { toast } from 'sonner';

import { formatUnixTimestamp } from '@/lib/utils';

import { SURVEY_SENTIMENT_TONE } from '@/components/survey/survey-display';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

import type { SubmittedSurveySummary, SurveyFieldErrors } from '@/types/survey';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import {
  SURVEY_ASPECT_LABELS,
  SURVEY_ASPECT_OPTIONS,
  SURVEY_QUICK_NOTES,
  SURVEY_RATINGS,
  SURVEY_RATING_LABELS,
  type SurveyAspectKey,
} from '@/constants/survey';

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';

export interface SurveyFormSubmitPayload {
  rating: '1' | '2' | '3' | '4' | '5';
  aspects: SurveyAspectKey[];
  comment: string;
}

interface SurveyFormProps {
  recentResponses: SubmittedSurveySummary[];
  isSubmitting?: boolean;
  submittedResponse?: SubmittedSurveySummary | null;
  serverFieldErrors?: SurveyFieldErrors;
  onSubmit: (payload: SurveyFormSubmitPayload) => void;
  onSubmitAnother?: () => void;
}

function SurveyConfirmationCard({
  response,
  onSubmitAnother,
}: {
  response: SubmittedSurveySummary;
  onSubmitAnother?: () => void;
}) {
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    statusRef.current?.focus();
  }, []);

  const ratingLabel = SURVEY_RATING_LABELS[response.rating] ?? '';

  return (
    <div
      ref={statusRef}
      tabIndex={-1}
      role="status"
      className="border-rule bg-paper-card space-y-5 rounded-3xl border p-6 shadow-sm focus-visible:outline-none sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"
        >
          <CheckCircle2 className="size-6" />
        </span>
        <div className="min-w-0">
          <Badge className="border-transparent bg-emerald-100 text-emerald-900">Tersimpan</Badge>
          <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-neutral-900">
            Terima kasih atas masukan Anda!
          </h2>
          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            Penilaian Anda telah tersimpan pada{' '}
            <span className="font-semibold text-neutral-800">
              {formatUnixTimestamp(response.createdAt)} WITA
            </span>
            .
          </p>
        </div>
      </div>

      <div className="border-rule bg-paper space-y-3 rounded-2xl border p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-neutral-600">Penilaian Anda</span>
          <span className="inline-flex items-center gap-1.5 font-bold text-neutral-900">
            <span aria-hidden="true" className="text-base tracking-widest text-amber-500">
              {'★'.repeat(response.rating)}
              {'☆'.repeat(5 - response.rating)}
            </span>
            {ratingLabel ? `(${ratingLabel})` : ''}
          </span>
        </div>

        {response.aspects.length > 0 ? (
          <div className="border-rule border-t pt-3">
            <p className="mb-2 font-semibold text-neutral-600">Aspek Dipilih</p>
            <div className="flex flex-wrap gap-1.5">
              {response.aspects.map((aspectKey) => (
                <Badge
                  key={aspectKey}
                  className="border-transparent bg-emerald-100 text-emerald-900"
                >
                  {SURVEY_ASPECT_LABELS[aspectKey]}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {response.comment ? (
          <div className="border-rule border-t pt-3">
            <p className="mb-1 font-semibold text-neutral-600">Komentar / Saran</p>
            <p className="leading-relaxed whitespace-pre-wrap text-neutral-800">
              {response.comment}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          onClick={onSubmitAnother}
          className="rounded-xl bg-neutral-900 whitespace-nowrap text-white hover:bg-neutral-800"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Isi Survei Lagi
        </Button>
      </div>
    </div>
  );
}

function SurveyHistoryCard({ responses }: { responses: SubmittedSurveySummary[] }) {
  return (
    <section
      aria-labelledby="survey-history-heading"
      className="border-rule bg-paper-card space-y-3 rounded-3xl border p-5 text-xs shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="survey-history-heading"
          className="flex items-center gap-1.5 text-sm font-bold text-neutral-900"
        >
          <History aria-hidden="true" className="size-4 text-amber-600" />
          Riwayat Survei Anda
        </h2>
        <Badge className="border-transparent bg-neutral-100 text-neutral-800 tabular-nums">
          {responses.length} terbaru
        </Badge>
      </div>

      {responses.length === 0 ? (
        <Empty className="border-rule bg-paper rounded-2xl border border-dashed py-6 md:py-7">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <History aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm font-bold">Belum Ada Riwayat Survei</EmptyTitle>
            <EmptyDescription className="text-xs">
              Belum ada survei yang Anda kirimkan.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="space-y-2.5">
          {responses.map((item) => (
            <li
              key={item.id}
              className="border-rule bg-paper space-y-1.5 rounded-2xl border px-3.5 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-neutral-900 tabular-nums">
                  <span aria-hidden="true" className="text-amber-500">
                    {'★'.repeat(item.rating)}
                    {'☆'.repeat(5 - item.rating)}
                  </span>
                  {item.rating}/5
                </span>
                <span className="text-xs-tight text-ink-muted tabular-nums">
                  {formatUnixTimestamp(item.createdAt)}
                </span>
              </div>
              <p className="text-neutral-700">
                {item.comment ? (
                  <span className="line-clamp-2">{item.comment}</span>
                ) : (
                  <span className="text-ink-muted italic">Tanpa komentar tambahan</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SurveyForm({
  recentResponses,
  isSubmitting = false,
  submittedResponse = null,
  serverFieldErrors = {},
  onSubmit,
  onSubmitAnother,
}: SurveyFormProps) {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [aspects, setAspects] = useState<SurveyAspectKey[]>([]);
  const [comment, setComment] = useState('');
  const [localErrors, setLocalErrors] = useState<SurveyFieldErrors>({});
  const [clearedServerFields, setClearedServerFields] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  const activeRating = hoveredRating || rating;
  const displayedOption = activeRating > 0 ? SURVEY_RATINGS[activeRating - 1] : null;
  const selectedOption = rating > 0 ? SURVEY_RATINGS[rating - 1] : null;
  const hasDraft = rating > 0 || aspects.length > 0 || comment.trim().length > 0;

  const progressScore =
    (rating > 0 ? 50 : 0) + (aspects.length > 0 ? 25 : 0) + (comment.trim().length > 0 ? 25 : 0);

  function getFieldError(field: keyof SurveyFieldErrors): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && serverFieldErrors[field]) {
      return serverFieldErrors[field];
    }
    return undefined;
  }

  function clearFieldError(field: keyof SurveyFieldErrors) {
    setClearedServerFields((current) => {
      if (current.has(field)) return current;
      const next = new Set(current);
      next.add(field);
      return next;
    });
    if (localErrors[field]) {
      setLocalErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  function toggleAspect(aspectKey: SurveyAspectKey) {
    if (isSubmitting) return;
    setAspects((current) =>
      current.includes(aspectKey)
        ? current.filter((item) => item !== aspectKey)
        : [...current, aspectKey]
    );
    clearFieldError('aspects');
  }

  function resetDraft() {
    setRating(0);
    setHoveredRating(0);
    setAspects([]);
    setComment('');
    setLocalErrors({});
    setClearedServerFields(new Set(['rating', 'aspects', 'comment']));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || submittedResponse) return;

    const formData = new FormData(event.currentTarget);
    const parsed = surveySchema.safeParse({
      rating: formData.get('rating'),
      aspects,
      comment,
    });

    if (!parsed.success) {
      setLocalErrors(extractSurveyFieldErrors(parsed.error));
      toast.error('Mohon lengkapi penilaian survei terlebih dahulu.');
      return;
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
    onSubmit({
      rating: parsed.data.rating,
      aspects: parsed.data.aspects,
      comment: parsed.data.comment ?? '',
    });
  }

  const ratingError = getFieldError('rating');
  const aspectsError = getFieldError('aspects');
  const commentError = getFieldError('comment');

  return (
    <div className="min-w-0 space-y-6 text-neutral-900">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-accent-amber/25 border-transparent text-neutral-900">
            Portal Pegawai
          </Badge>
          <Badge className="border-transparent bg-emerald-100 text-emerald-900">
            Evaluasi Layanan Apel
          </Badge>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {DASHBOARD_LINKS.survey.label}
        </h1>
        <p className="text-xs text-neutral-600 sm:text-sm">
          Berikan penilaian atas pelaksanaan apel pagi dan koordinasi Sekretariat DPRD Kab. Tapin.
          Masukan Anda tercatat atas nama akun Anda untuk membantu peningkatan mutu layanan.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7 xl:col-span-8">
          {submittedResponse ? (
            <SurveyConfirmationCard
              response={submittedResponse}
              onSubmitAnother={onSubmitAnother}
            />
          ) : (
            <form
              className="border-rule bg-paper-card space-y-6 rounded-3xl border p-5 shadow-sm sm:p-6"
              noValidate
              onSubmit={handleSubmit}
            >
              <fieldset
                className="min-w-0 space-y-3 disabled:opacity-60"
                disabled={isSubmitting}
                aria-describedby={ratingError ? 'survey-rating-error' : undefined}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="text-sm font-bold text-neutral-900">
                    Seberapa puas Anda dengan layanan hari ini?{' '}
                    <span className="text-destructive">*</span>
                  </legend>
                  <span className="text-ink-muted text-xs font-semibold tabular-nums">
                    {rating > 0 ? `${rating} / 5 bintang` : 'Wajib dipilih'}
                  </span>
                </div>

                <div
                  className="grid grid-cols-5 gap-2 sm:gap-2.5"
                  onMouseLeave={() => setHoveredRating(0)}
                >
                  {SURVEY_RATINGS.map(({ value, label }) => {
                    const numeric = Number(value);
                    const isLit = numeric <= activeRating;
                    const isExactSelected = numeric === rating;

                    return (
                      <label
                        key={value}
                        onMouseEnter={() => setHoveredRating(numeric)}
                        className={`group relative flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-2xl border px-1 py-3 text-center transition-[transform,background-color,border-color,box-shadow] duration-150 has-disabled:cursor-default sm:px-2 sm:py-4 ${
                          isExactSelected
                            ? 'border-amber-400 bg-amber-50/90 shadow-xs'
                            : isLit
                              ? '-translate-y-0.5 border-amber-300/80 bg-amber-50/50'
                              : 'border-rule bg-paper hover:-translate-y-0.5 hover:border-amber-300 hover:bg-neutral-100/70'
                        }`}
                      >
                        <input
                          type="radio"
                          name="rating"
                          value={value}
                          checked={rating === numeric}
                          required
                          aria-invalid={Boolean(ratingError)}
                          onChange={() => {
                            setRating(numeric);
                            clearFieldError('rating');
                          }}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`peer-focus-visible:outline-ring text-2xl leading-none transition-transform duration-150 peer-focus-visible:rounded peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 sm:text-3xl ${
                            isLit
                              ? 'scale-110 text-amber-500'
                              : 'text-neutral-400 group-hover:text-amber-500'
                          }`}
                        >
                          {isLit ? '★' : '☆'}
                        </span>
                        <span className="mt-1.5 text-xs font-extrabold text-neutral-800 tabular-nums">
                          {value}
                        </span>
                        <span className="text-2xs mt-0.5 hidden w-full truncate font-medium text-neutral-600 sm:block">
                          {label}
                        </span>
                        <span className="sr-only">
                          {value} bintang — {label}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                    displayedOption
                      ? SURVEY_SENTIMENT_TONE[Number(displayedOption.value)]
                      : 'border-rule bg-paper text-neutral-600'
                  }`}
                >
                  <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0">
                    {displayedOption ? (
                      <>
                        <p className="font-bold">
                          {displayedOption.value} dari 5 bintang — {displayedOption.label}
                        </p>
                        <p className="mt-0.5 opacity-90">{displayedOption.hint}</p>
                      </>
                    ) : (
                      <p className="font-medium">
                        Pilih 1–5 bintang untuk menilai pengalaman pelaksanaan apel & koordinasi.
                      </p>
                    )}
                  </div>
                </div>

                {ratingError ? (
                  <p
                    id="survey-rating-error"
                    className="flex items-center gap-1.5 text-xs font-semibold text-rose-500"
                    role="alert"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    {ratingError}
                  </p>
                ) : null}
              </fieldset>

              <div className="border-rule space-y-2.5 border-t pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p id="survey-aspects-label" className="text-sm font-bold text-neutral-900">
                    Aspek yang paling berkesan{' '}
                    <span className="text-ink-muted font-normal">(opsional)</span>
                  </p>
                  {aspects.length > 0 ? (
                    <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                      {aspects.length} dipilih
                    </span>
                  ) : null}
                </div>
                <div
                  role="group"
                  aria-labelledby="survey-aspects-label"
                  aria-describedby={aspectsError ? 'survey-aspects-error' : undefined}
                  className="flex flex-wrap gap-2"
                >
                  {SURVEY_ASPECT_OPTIONS.map(({ key, label }) => {
                    const active = aspects.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={isSubmitting}
                        aria-pressed={active}
                        onClick={() => toggleAspect(key)}
                        className={`focus-visible:outline-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-[background-color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                          active
                            ? 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'border-rule bg-paper text-neutral-700 hover:bg-neutral-100'
                        }`}
                      >
                        {active ? <Check aria-hidden="true" className="size-3.5" /> : null}
                        {label}
                      </button>
                    );
                  })}
                </div>
                {aspectsError ? (
                  <p
                    id="survey-aspects-error"
                    className="flex items-center gap-1.5 text-xs font-semibold text-rose-500"
                    role="alert"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    {aspectsError}
                  </p>
                ) : null}
              </div>

              <div className="border-rule space-y-2.5 border-t pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <MessageSquareText aria-hidden="true" className="size-4 text-emerald-700" />
                    <label htmlFor="survey-comment" className="text-sm font-bold text-neutral-900">
                      Komentar atau saran (opsional)
                    </label>
                  </span>
                  <span className="text-ink-muted text-xs font-medium tabular-nums">
                    {comment.length}/{MAX_COMMENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="survey-comment"
                  name="comment"
                  rows={4}
                  maxLength={MAX_COMMENT_LENGTH}
                  disabled={isSubmitting}
                  value={comment}
                  placeholder={
                    selectedOption?.placeholder ??
                    'Tulis komentar, apresiasi, atau saran perbaikan Anda di sini...'
                  }
                  aria-invalid={Boolean(commentError)}
                  aria-describedby={commentError ? 'survey-comment-error' : undefined}
                  onChange={(event) => {
                    setComment(event.currentTarget.value);
                    clearFieldError('comment');
                  }}
                  className="border-rule bg-paper focus-visible:outline-ring w-full rounded-xl border p-3.5 text-sm text-neutral-900 placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 aria-invalid:border-rose-500 aria-invalid:focus-visible:outline-rose-500"
                />
                {commentError ? (
                  <p
                    id="survey-comment-error"
                    className="flex items-center gap-1.5 text-xs font-semibold text-rose-500"
                    role="alert"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    {commentError}
                  </p>
                ) : null}

                {comment.length === 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-ink-muted text-xs font-medium">Atau pilih contoh cepat:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SURVEY_QUICK_NOTES.map((note) => (
                        <button
                          key={note}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            setComment(note);
                            clearFieldError('comment');
                          }}
                          className="border-rule bg-paper-card focus-visible:outline-ring cursor-pointer rounded-lg border px-2.5 py-1 text-left text-xs text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-2"
                        >
                          &ldquo;{note}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="border-rule flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                {hasDraft ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={resetDraft}
                    className="border-rule bg-paper-card rounded-xl whitespace-nowrap hover:bg-neutral-100"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    Reset
                  </Button>
                ) : (
                  <span className="text-ink-muted text-xs">
                    Pilih minimal rating bintang untuk mengirim.
                  </span>
                )}
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-neutral-900 whitespace-nowrap text-white hover:bg-neutral-800"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      Mengirim…
                    </>
                  ) : (
                    <>
                      <Send aria-hidden="true" className="size-4" />
                      Kirim Survei
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:col-span-5 xl:col-span-4">
          <section
            aria-labelledby="survey-preview-heading"
            className="border-rule bg-paper-card space-y-4 rounded-3xl border p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="survey-preview-heading" className="text-sm font-bold text-neutral-900">
                Pratinjau Jawaban
              </h2>
              <Badge className="bg-accent-amber/25 border-transparent font-bold text-neutral-900 tabular-nums">
                {progressScore}%
              </Badge>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-neutral-900 transition-[width] duration-300"
                  style={{ width: `${progressScore}%` }}
                />
              </div>
              <p className="text-ink-muted text-xs">
                {rating === 0
                  ? 'Pilih bintang kepuasan untuk melengkapi bagian wajib.'
                  : progressScore === 100
                    ? 'Seluruh bagian survei sudah terisi lengkap.'
                    : 'Bagian wajib selesai. Anda dapat menambah aspek atau komentar.'}
              </p>
            </div>

            <dl className="border-rule space-y-3 border-t pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-muted font-medium">Rating</dt>
                <dd className="font-bold text-neutral-900 tabular-nums">
                  {selectedOption ? `${selectedOption.value}/5 · ${selectedOption.label}` : '—'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-ink-muted shrink-0 font-medium">Aspek</dt>
                <dd className="text-right font-semibold text-neutral-800">
                  {aspects.length > 0 ? `${aspects.length} topik dipilih` : 'Belum dipilih'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-ink-muted shrink-0 font-medium">Komentar</dt>
                <dd className="text-right font-semibold text-neutral-800 tabular-nums">
                  {comment.trim().length > 0 ? `${comment.trim().length} karakter` : 'Kosong'}
                </dd>
              </div>
            </dl>
          </section>

          <SurveyHistoryCard responses={recentResponses} />

          <section
            aria-labelledby="survey-info-heading"
            className="border-rule bg-paper-card space-y-3 rounded-3xl border p-5 text-xs shadow-sm"
          >
            <h2 id="survey-info-heading" className="text-sm font-bold text-neutral-900">
              Informasi Layanan
            </h2>
            <p className="flex items-start gap-2.5 text-neutral-700">
              <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>
                Apel rutin Sekretariat DPRD Kab. Tapin dilaksanakan setiap hari kerja pukul 07.30
                WITA.
              </span>
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

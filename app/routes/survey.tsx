import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { MAX_COMMENT_LENGTH, surveySchema } from '@/schema/survey';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { DASHBOARD_LINKS } from '@/constants/navigation';
import { SURVEY_ASPECTS, SURVEY_QUICK_NOTES, SURVEY_RATINGS } from '@/constants/survey';

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

import type { Route } from './+types/survey';

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.survey.label} — Si Akoor` },
];

const SENTIMENT_TONE: Record<number, string> = {
  1: 'border-rose-200 bg-rose-50 text-rose-900',
  2: 'border-amber-200 bg-amber-50 text-amber-900',
  3: 'border-cream-border bg-cream-sand/70 text-stone-800',
  4: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  5: 'border-emerald-300 bg-emerald-100/80 text-emerald-950',
};

const Survey: (props: Route.ComponentProps) => React.JSX.Element = function Survey() {
  const [phase, setPhase] = useState<'idle' | 'invalid' | 'sending' | 'sent'>('idle');
  const [ratingError, setRatingError] = useState('');
  const [commentError, setCommentError] = useState('');
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [aspects, setAspects] = useState<string[]>([]);
  const [comment, setComment] = useState('');

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const statusRef = useRef<HTMLDivElement>(null);

  const activeRating = hoveredRating || rating;
  const displayedOption = activeRating > 0 ? SURVEY_RATINGS[activeRating - 1] : null;
  const selectedOption = rating > 0 ? SURVEY_RATINGS[rating - 1] : null;
  const invalid = phase === 'invalid';
  const sending = phase === 'sending';
  const hasDraft = rating > 0 || aspects.length > 0 || comment.trim().length > 0;

  const progressScore =
    (rating > 0 ? 50 : 0) + (aspects.length > 0 ? 25 : 0) + (comment.trim().length > 0 ? 25 : 0);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (phase === 'sent') statusRef.current?.focus();
  }, [phase]);

  function toggleAspect(aspect: string) {
    if (sending) return;
    setAspects((current) =>
      current.includes(aspect) ? current.filter((item) => item !== aspect) : [...current, aspect]
    );
  }

  function resetForm() {
    clearTimeout(timer.current);
    timer.current = undefined;
    setPhase('idle');
    setRatingError('');
    setCommentError('');
    setRating(0);
    setHoveredRating(0);
    setAspects([]);
    setComment('');
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (timer.current !== undefined || phase === 'sent') return;

    const formData = new FormData(event.currentTarget);
    const parsed = surveySchema.safeParse({
      rating: formData.get('rating'),
      aspects,
      comment,
    });

    if (!parsed.success) {
      const nextRatingError = parsed.error.issues.find((issue) => issue.path[0] === 'rating');
      const nextCommentError = parsed.error.issues.find((issue) => issue.path[0] === 'comment');
      setRatingError(nextRatingError?.message ?? '');
      setCommentError(nextCommentError?.message ?? '');
      setPhase('invalid');
      return;
    }

    setRatingError('');
    setCommentError('');
    setPhase('sending');
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setPhase('sent');
      toast.success('Survei demo berhasil dikirim.', {
        description: 'Ini hanya simulasi — jawaban tidak disimpan ke server.',
      });
    }, 800);
  }

  return (
    <div className="min-w-0 space-y-6 text-stone-900">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-cream-sand rounded-full px-2.5 py-0.5 text-xs font-semibold text-stone-700">
            Data Demo · Simulasi
          </span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
            Evaluasi Layanan Apel
          </span>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {DASHBOARD_LINKS.survey.label}
        </h1>
        <p className="text-xs text-stone-600 sm:text-sm">
          Berikan penilaian atas pelaksanaan apel pagi dan koordinasi Sekretariat DPRD Kab. Tapin.
          Ini hanya simulasi. Jawaban tidak dikirim atau disimpan.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7 xl:col-span-8">
          {phase !== 'sent' ? (
            <form
              className="border-cream-border bg-cream-surface space-y-6 rounded-2xl border p-5 shadow-sm sm:p-6"
              noValidate
              onSubmit={submit}
            >
              <fieldset
                className="min-w-0 space-y-3 disabled:opacity-60"
                disabled={sending}
                aria-describedby={invalid ? 'survey-rating-error' : undefined}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="text-sm font-bold text-stone-900">
                    Seberapa puas Anda dengan layanan hari ini?{' '}
                    <span className="text-destructive">*</span>
                  </legend>
                  <span className="text-xs font-semibold text-stone-500 tabular-nums">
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
                        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border px-1 py-3 text-center transition-[transform,background-color,border-color,box-shadow] duration-150 has-disabled:cursor-default sm:px-2 sm:py-4 ${
                          isExactSelected
                            ? 'border-amber-400 bg-amber-50/90 shadow-xs'
                            : isLit
                              ? '-translate-y-0.5 border-amber-300/80 bg-amber-50/50'
                              : 'border-cream-border bg-paper hover:bg-cream-hover/60 hover:-translate-y-0.5 hover:border-amber-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="rating"
                          value={value}
                          checked={rating === numeric}
                          required
                          aria-invalid={invalid}
                          onChange={() => {
                            setRating(numeric);
                            setRatingError('');
                            if (invalid && !commentError) setPhase('idle');
                          }}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`peer-focus-visible:outline-ring text-2xl leading-none transition-transform duration-150 peer-focus-visible:rounded peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 sm:text-3xl ${
                            isLit
                              ? 'scale-110 text-amber-500'
                              : 'text-stone-400 group-hover:text-amber-500'
                          }`}
                        >
                          {isLit ? '★' : '☆'}
                        </span>
                        <span className="mt-1.5 text-xs font-extrabold text-stone-800 tabular-nums">
                          {value}
                        </span>
                        <span className="text-2xs mt-0.5 hidden truncate font-medium text-stone-600 sm:block">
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
                      ? SENTIMENT_TONE[Number(displayedOption.value)]
                      : 'border-cream-border bg-paper text-stone-600'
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
                    className="text-destructive flex items-center gap-1.5 text-xs font-semibold"
                    role="alert"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    {ratingError}
                  </p>
                ) : null}
              </fieldset>

              <div className="border-cream-border space-y-2.5 border-t pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p id="survey-aspects-label" className="text-sm font-bold text-stone-900">
                    Aspek yang paling berkesan{' '}
                    <span className="font-normal text-stone-500">(opsional)</span>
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
                  className="flex flex-wrap gap-2"
                >
                  {SURVEY_ASPECTS.map((aspect) => {
                    const active = aspects.includes(aspect);
                    return (
                      <button
                        key={aspect}
                        type="button"
                        disabled={sending}
                        aria-pressed={active}
                        onClick={() => toggleAspect(aspect)}
                        className={`focus-visible:outline-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                          active
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-cream-border bg-paper hover:bg-cream-hover text-stone-700'
                        }`}
                      >
                        {active ? <Check aria-hidden="true" className="size-3.5" /> : null}
                        {aspect}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-cream-border space-y-2.5 border-t pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <MessageSquareText aria-hidden="true" className="size-4 text-emerald-700" />
                    <label htmlFor="survey-comment" className="text-sm font-bold text-stone-900">
                      Komentar atau saran (opsional)
                    </label>
                  </span>
                  <span className="text-xs font-medium text-stone-500 tabular-nums">
                    {comment.length}/{MAX_COMMENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="survey-comment"
                  rows={4}
                  maxLength={MAX_COMMENT_LENGTH}
                  disabled={sending}
                  value={comment}
                  placeholder={
                    selectedOption?.placeholder ??
                    'Tulis komentar, apresiasi, atau saran perbaikan Anda di sini...'
                  }
                  aria-invalid={Boolean(commentError)}
                  aria-describedby={commentError ? 'survey-comment-error' : undefined}
                  onChange={(event) => {
                    setComment(event.currentTarget.value);
                    if (commentError) setCommentError('');
                  }}
                  className="border-cream-border bg-paper focus-visible:outline-ring w-full rounded-xl border p-3.5 text-sm text-stone-900 placeholder:text-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
                />
                {commentError ? (
                  <p
                    id="survey-comment-error"
                    className="text-destructive flex items-center gap-1.5 text-xs font-semibold"
                    role="alert"
                  >
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    {commentError}
                  </p>
                ) : null}

                {comment.length === 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-stone-500">Atau pilih contoh cepat:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SURVEY_QUICK_NOTES.map((note) => (
                        <button
                          key={note}
                          type="button"
                          disabled={sending}
                          onClick={() => setComment(note)}
                          className="border-cream-border bg-cream-surface hover:bg-cream-hover focus-visible:outline-ring cursor-pointer rounded-lg border px-2.5 py-1 text-left text-xs text-stone-700 transition-colors focus-visible:outline-2"
                        >
                          &ldquo;{note}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="border-cream-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                {hasDraft ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={sending}
                    onClick={resetForm}
                    className="border-cream-border rounded-xl whitespace-nowrap"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    Reset
                  </Button>
                ) : (
                  <span className="text-xs text-stone-500">
                    Pilih minimal rating bintang untuk mengirim.
                  </span>
                )}
                <Button
                  type="submit"
                  disabled={sending}
                  className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
                >
                  {sending ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      Mengirim…
                    </>
                  ) : (
                    <>
                      <Send aria-hidden="true" className="size-4" />
                      Kirim Survei Demo
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : (
            <div
              ref={statusRef}
              tabIndex={-1}
              role="status"
              className="border-cream-border bg-cream-surface space-y-5 rounded-2xl border p-6 shadow-sm focus-visible:outline-none sm:p-8"
            >
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"
                >
                  <CheckCircle2 className="size-6" />
                </span>
                <div className="min-w-0">
                  <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                    Simulasi Selesai
                  </span>
                  <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-stone-900">
                    Terima kasih telah mengisi survei demo!
                  </h2>
                  <p className="mt-1 text-xs text-stone-600 sm:text-sm">
                    Masukan Anda telah ditampilkan pada ringkasan di bawah. Jawaban tidak dikirim
                    atau disimpan ke server.
                  </p>
                </div>
              </div>

              <div className="border-cream-border bg-paper space-y-3 rounded-xl border p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-stone-600">Penilaian Anda</span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-stone-900">
                    <span aria-hidden="true" className="text-base tracking-widest text-amber-500">
                      {'★'.repeat(rating)}
                      {'☆'.repeat(5 - rating)}
                    </span>
                    {selectedOption ? `(${selectedOption.label})` : ''}
                  </span>
                </div>

                {aspects.length > 0 ? (
                  <div className="border-cream-border border-t pt-3">
                    <p className="mb-2 font-semibold text-stone-600">Aspek Dipilih</p>
                    <div className="flex flex-wrap gap-1.5">
                      {aspects.map((aspect) => (
                        <span
                          key={aspect}
                          className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900"
                        >
                          {aspect}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {comment.trim() ? (
                  <div className="border-cream-border border-t pt-3">
                    <p className="mb-1 font-semibold text-stone-600">Komentar / Saran</p>
                    <p className="leading-relaxed whitespace-pre-wrap text-stone-800">
                      {comment.trim()}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl bg-emerald-700 whitespace-nowrap text-white hover:bg-emerald-800"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  Isi Survei Lagi
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:col-span-5 xl:col-span-4">
          <section
            aria-labelledby="survey-preview-heading"
            className="border-cream-border bg-cream-surface space-y-4 rounded-2xl border p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="survey-preview-heading" className="text-sm font-bold text-stone-900">
                Pratinjau Jawaban
              </h2>
              <span className="bg-cream-sand rounded-full px-2.5 py-0.5 text-xs font-bold text-stone-700 tabular-nums">
                {progressScore}%
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="bg-cream-sand h-2 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-emerald-700 transition-[width] duration-300"
                  style={{ width: `${progressScore}%` }}
                />
              </div>
              <p className="text-xs text-stone-500">
                {rating === 0
                  ? 'Pilih bintang kepuasan untuk melengkapi bagian wajib.'
                  : progressScore === 100
                    ? 'Seluruh bagian survei sudah terisi lengkap.'
                    : 'Bagian wajib selesai. Anda dapat menambah aspek atau komentar.'}
              </p>
            </div>

            <dl className="border-cream-border space-y-3 border-t pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-medium text-stone-500">Rating</dt>
                <dd className="font-bold text-stone-900 tabular-nums">
                  {selectedOption ? `${selectedOption.value}/5 · ${selectedOption.label}` : '—'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="shrink-0 font-medium text-stone-500">Aspek</dt>
                <dd className="text-right font-semibold text-stone-800">
                  {aspects.length > 0 ? `${aspects.length} topik dipilih` : 'Belum dipilih'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="shrink-0 font-medium text-stone-500">Komentar</dt>
                <dd className="text-right font-semibold text-stone-800 tabular-nums">
                  {comment.trim().length > 0 ? `${comment.trim().length} karakter` : 'Kosong'}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="survey-info-heading"
            className="border-cream-border bg-cream-sand/50 space-y-3 rounded-2xl border p-5 text-xs"
          >
            <h2 id="survey-info-heading" className="text-sm font-bold text-stone-900">
              Informasi Simulasi
            </h2>
            <ul className="space-y-2.5 text-stone-700">
              <li className="flex items-start gap-2.5">
                <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700" />
                <span>
                  Halaman ini berjalan dalam mode demo lokal. Jawaban tidak dikirim atau disimpan.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <span>
                  Apel rutin Sekretariat DPRD Kab. Tapin dilaksanakan setiap hari kerja pukul 07.30
                  WITA.
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      {phase === 'sending' ? (
        <p className="text-muted-foreground text-xs" role="status">
          Simulasi pengiriman sedang berlangsung…
        </p>
      ) : null}
    </div>
  );
};

export default Survey;

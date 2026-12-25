import { type ChangeEvent, type SubmitEvent, useEffect, useRef, useState } from 'react';

import {
  createApelAudioClientFileSchema,
  extractApelFieldErrors,
  saveTranscriptSchema,
} from '@/schema/apel';
import { useFetcher, useRevalidator } from 'react-router';
import { toast } from 'sonner';

import { formatFileSize } from '@/lib/apel';

import {
  DASHBOARD_PANEL_CLASS,
  FIELD_ERROR_CLASS,
  INPUT_ERROR_CLASS,
} from '@/components/shared/ui-classes';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

import type { ApelActionData, ApelSessionDetail } from '@/types/apel';

import { TRANSCRIPT_STATUS_LABELS } from '@/constants/apel';
import { DASHBOARD_LINKS } from '@/constants/navigation';

import {
  AlertCircle,
  CheckCircle2,
  FileAudio,
  FileText,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';

interface ApelAudioTranscriptSectionProps {
  session: ApelSessionDetail;
  isAdmin: boolean;
  maxAudioBytes: number;
  whisperEnabled: boolean;
}

const TRANSCRIPT_BADGE_CLASS = {
  idle: 'border-transparent bg-neutral-100 text-neutral-700',
  processing: 'border-transparent bg-amber-100 text-amber-900',
  done: 'border-transparent bg-emerald-100 text-emerald-800',
  failed: 'border-transparent bg-rose-100 text-rose-800',
} as const;

export function ApelAudioTranscriptSection({
  session,
  isAdmin,
  maxAudioBytes,
  whisperEnabled,
}: ApelAudioTranscriptSectionProps) {
  const uploadFetcher = useFetcher<ApelActionData>();
  const deleteAudioFetcher = useFetcher<ApelActionData>();
  const retryFetcher = useFetcher<ApelActionData>();
  const transcriptFetcher = useFetcher<ApelActionData>();
  const revalidator = useRevalidator();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadStateRef = useRef(uploadFetcher.state);
  const deleteStateRef = useRef(deleteAudioFetcher.state);
  const retryStateRef = useRef(retryFetcher.state);
  const transcriptStateRef = useRef(transcriptFetcher.state);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);

  const [transcriptText, setTranscriptText] = useState(session.transcript ?? '');
  const [prevSessionTranscript, setPrevSessionTranscript] = useState(session.transcript);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [prevUploadData, setPrevUploadData] = useState(uploadFetcher.data);
  const [prevDeleteData, setPrevDeleteData] = useState(deleteAudioFetcher.data);
  const [prevTranscriptData, setPrevTranscriptData] = useState(transcriptFetcher.data);

  if (session.transcript !== prevSessionTranscript) {
    setPrevSessionTranscript(session.transcript);
    setTranscriptText(session.transcript ?? '');
  }
  if (uploadFetcher.data !== prevUploadData) {
    setPrevUploadData(uploadFetcher.data);
    if (uploadFetcher.data?.intent === 'upload-audio' && uploadFetcher.data.ok) {
      setSelectedFile(null);
      setAudioError(null);
    }
  }
  if (deleteAudioFetcher.data !== prevDeleteData) {
    setPrevDeleteData(deleteAudioFetcher.data);
    if (deleteAudioFetcher.data?.intent === 'delete-audio' && deleteAudioFetcher.data.ok) {
      setRemoveDialogOpen(false);
    }
  }
  if (transcriptFetcher.data !== prevTranscriptData) {
    setPrevTranscriptData(transcriptFetcher.data);
    if (transcriptFetcher.data?.intent === 'save-transcript' && transcriptFetcher.data.ok) {
      setTranscriptError(null);
    }
  }

  const uploadServerError =
    uploadFetcher.state === 'idle' &&
    uploadFetcher.data &&
    !uploadFetcher.data.ok &&
    uploadFetcher.data.intent === 'upload-audio'
      ? uploadFetcher.data.error
      : null;
  const displayedAudioError = audioError ?? uploadServerError;

  const transcriptServerError =
    transcriptFetcher.state === 'idle' &&
    transcriptFetcher.data &&
    !transcriptFetcher.data.ok &&
    transcriptFetcher.data.intent === 'save-transcript'
      ? (transcriptFetcher.data.fieldErrors?.transcript ?? transcriptFetcher.data.error)
      : null;
  const displayedTranscriptError = transcriptError ?? transcriptServerError;

  // Poll every 3s while local Whisper is transcribing in the background.
  useEffect(() => {
    if (session.transcriptStatus !== 'processing') return;
    const timer = setInterval(() => {
      if (revalidator.state === 'idle') {
        void revalidator.revalidate();
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [session.transcriptStatus, revalidator]);

  useEffect(() => {
    const prev = uploadStateRef.current;
    uploadStateRef.current = uploadFetcher.state;
    if (prev !== 'idle' && uploadFetcher.state === 'idle' && uploadFetcher.data) {
      if (uploadFetcher.data.intent !== 'upload-audio') return;
      if (uploadFetcher.data.ok) {
        toast.success(uploadFetcher.data.message);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        toast.error('Gagal mengunggah audio', { description: uploadFetcher.data.error });
      }
    }
  }, [uploadFetcher.state, uploadFetcher.data]);

  useEffect(() => {
    const prev = deleteStateRef.current;
    deleteStateRef.current = deleteAudioFetcher.state;
    if (prev !== 'idle' && deleteAudioFetcher.state === 'idle' && deleteAudioFetcher.data) {
      if (deleteAudioFetcher.data.intent !== 'delete-audio') return;
      if (deleteAudioFetcher.data.ok) {
        toast.success(deleteAudioFetcher.data.message);
      } else {
        toast.error('Gagal menghapus audio', { description: deleteAudioFetcher.data.error });
      }
    }
  }, [deleteAudioFetcher.state, deleteAudioFetcher.data]);

  useEffect(() => {
    const prev = retryStateRef.current;
    retryStateRef.current = retryFetcher.state;
    if (prev !== 'idle' && retryFetcher.state === 'idle' && retryFetcher.data) {
      if (retryFetcher.data.intent !== 'transcribe-audio') return;
      if (retryFetcher.data.ok) {
        toast.success(retryFetcher.data.message);
      } else {
        toast.error('Gagal memulai transkripsi', { description: retryFetcher.data.error });
      }
    }
  }, [retryFetcher.state, retryFetcher.data]);

  useEffect(() => {
    const prev = transcriptStateRef.current;
    transcriptStateRef.current = transcriptFetcher.state;
    if (prev !== 'idle' && transcriptFetcher.state === 'idle' && transcriptFetcher.data) {
      if (transcriptFetcher.data.intent !== 'save-transcript') return;
      if (transcriptFetcher.data.ok) {
        toast.success(transcriptFetcher.data.message);
      } else {
        toast.error('Gagal menyimpan transkrip', { description: transcriptFetcher.data.error });
      }
    }
  }, [transcriptFetcher.state, transcriptFetcher.data]);

  const isUploading = uploadFetcher.state !== 'idle';
  const isDeletingAudio = deleteAudioFetcher.state !== 'idle';
  const isRetrying = retryFetcher.state !== 'idle';
  const isSavingTranscript = transcriptFetcher.state !== 'idle';

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      setAudioError(null);
      return;
    }

    const parsed = createApelAudioClientFileSchema(maxAudioBytes).safeParse(file);
    setAudioError(
      parsed.success ? null : (parsed.error.issues[0]?.message ?? 'Audio tidak valid.')
    );
  }

  function handleUploadSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createApelAudioClientFileSchema(maxAudioBytes).safeParse(selectedFile);
    if (!parsed.success) {
      setAudioError(parsed.error.issues[0]?.message ?? 'Pilih berkas audio MP3 atau WAV.');
      toast.error('Berkas audio tidak valid.');
      return;
    }

    const formData = new FormData();
    formData.set('intent', 'upload-audio');
    formData.set('audio', parsed.data);
    void uploadFetcher.submit(formData, {
      method: 'post',
      encType: 'multipart/form-data',
    });
  }

  function handleDeleteAudio() {
    const formData = new FormData();
    formData.set('intent', 'delete-audio');
    formData.set('sessionId', session.id);
    void deleteAudioFetcher.submit(formData, { method: 'post' });
  }

  function handleRetryTranscription() {
    const formData = new FormData();
    formData.set('intent', 'transcribe-audio');
    formData.set('sessionId', session.id);
    void retryFetcher.submit(formData, { method: 'post' });
  }

  function handleSaveTranscript(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = saveTranscriptSchema.safeParse({
      sessionId: session.id,
      transcript: transcriptText,
    });
    if (!parsed.success) {
      const errors = extractApelFieldErrors(parsed.error);
      setTranscriptError(errors.transcript ?? 'Transkrip tidak valid.');
      return;
    }

    setTranscriptError(null);
    const formData = new FormData();
    formData.set('intent', 'save-transcript');
    formData.set('sessionId', session.id);
    formData.set('transcript', transcriptText);
    void transcriptFetcher.submit(formData, { method: 'post' });
  }

  const maxMb = Math.round(maxAudioBytes / (1024 * 1024));
  const audioSrc = `${DASHBOARD_LINKS.apel.href}/${session.id}/audio?v=${session.updatedAt}`;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={`${DASHBOARD_PANEL_CLASS} sm:p-6`} aria-labelledby="apel-audio-heading">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id="apel-audio-heading"
              className="flex items-center gap-2 text-sm font-bold text-neutral-900"
            >
              <FileAudio aria-hidden="true" className="size-4 text-amber-600" />
              Rekaman Audio Apel
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Format yang didukung: MP3 atau WAV (maks. {maxMb} MB).
            </p>
          </div>
          {isAdmin && session.hasAudio ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isDeletingAudio}
              onClick={() => setRemoveDialogOpen(true)}
              className="border-rule h-8 rounded-lg px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              Hapus Audio
            </Button>
          ) : null}
        </div>

        {session.hasAudio ? (
          <div className="border-rule bg-paper mt-4 space-y-3 rounded-2xl border p-4">
            <div className="flex items-center gap-3 text-xs">
              <span
                aria-hidden="true"
                className="bg-accent-amber/20 grid size-9 shrink-0 place-items-center rounded-xl text-neutral-900"
              >
                <FileAudio className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-neutral-900">
                  {session.audioName ?? 'Rekaman apel'}
                </p>
                <p className="text-muted-foreground tabular-nums">
                  {session.audioSize !== null ? formatFileSize(session.audioSize) : '-'}
                </p>
              </div>
            </div>
            <audio
              key={audioSrc}
              controls
              preload="metadata"
              src={audioSrc}
              className="w-full"
              aria-label={`Pemutar audio ${session.title}`}
            >
              Browser Anda tidak mendukung pemutaran audio HTML5.
            </audio>
          </div>
        ) : (
          <div className="border-rule bg-paper mt-4 rounded-2xl border border-dashed px-4 py-7 text-center text-xs text-neutral-600">
            Belum ada rekaman audio untuk kegiatan apel ini.
          </div>
        )}

        {isAdmin ? (
          <form onSubmit={handleUploadSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <Label htmlFor="apel-audio-file" className="text-xs font-semibold text-neutral-800">
                {session.hasAudio ? 'Ganti Rekaman Audio' : 'Unggah Rekaman Audio'}
              </Label>
              <input
                ref={fileInputRef}
                id="apel-audio-file"
                name="audio"
                type="file"
                accept=".mp3,.wav,audio/mpeg,audio/wav"
                onChange={handleFileChange}
                aria-invalid={displayedAudioError ? 'true' : undefined}
                aria-describedby={displayedAudioError ? 'apel-audio-error' : undefined}
                className={`border-rule bg-paper mt-1.5 block w-full cursor-pointer rounded-xl border px-3 py-2 text-xs text-neutral-800 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-neutral-800 ${
                  displayedAudioError ? INPUT_ERROR_CLASS : ''
                }`}
              />
              {displayedAudioError ? (
                <p id="apel-audio-error" role="alert" className={FIELD_ERROR_CLASS}>
                  {displayedAudioError}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs-tight">
                {whisperEnabled
                  ? 'Transkripsi Bahasa Indonesia (Whisper) berjalan otomatis setelah unggah.'
                  : 'Transkripsi otomatis sedang dinonaktifkan; isi transkrip secara manual.'}
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={isUploading || !selectedFile}
                className="rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                {isUploading ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                    Mengunggah...
                  </>
                ) : (
                  <>
                    <Upload aria-hidden="true" className="size-3.5" />
                    {session.hasAudio ? 'Ganti Audio' : 'Unggah Audio'}
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : null}
      </section>

      <section
        className={`${DASHBOARD_PANEL_CLASS} flex flex-col sm:p-6`}
        aria-labelledby="apel-transcript-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id="apel-transcript-heading"
              className="flex items-center gap-2 text-sm font-bold text-neutral-900"
            >
              <FileText aria-hidden="true" className="size-4 text-amber-600" />
              Transkrip Arahan Apel
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Hasil transkripsi lokal Whisper (Bahasa Indonesia) atau catatan arahan manual.
            </p>
          </div>
          <Badge className={TRANSCRIPT_BADGE_CLASS[session.transcriptStatus]}>
            {session.transcriptStatus === 'processing' ? (
              <Loader2 aria-hidden="true" className="mr-1 size-3 animate-spin" />
            ) : session.transcriptStatus === 'done' ? (
              <CheckCircle2 aria-hidden="true" className="mr-1 size-3" />
            ) : session.transcriptStatus === 'failed' ? (
              <AlertCircle aria-hidden="true" className="mr-1 size-3" />
            ) : null}
            {TRANSCRIPT_STATUS_LABELS[session.transcriptStatus]}
          </Badge>
        </div>

        {session.transcriptStatus === 'failed' && session.transcriptError ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            {session.transcriptError}
          </p>
        ) : null}

        {isAdmin ? (
          <form
            onSubmit={handleSaveTranscript}
            noValidate
            className="mt-4 flex flex-1 flex-col gap-3"
          >
            <div className="flex-1">
              <Label htmlFor="apel-transcript-textarea" className="sr-only">
                Transkrip arahan apel
              </Label>
              <textarea
                id="apel-transcript-textarea"
                name="transcript"
                rows={7}
                value={transcriptText}
                onChange={(event) => {
                  setTranscriptText(event.target.value);
                  if (transcriptError) setTranscriptError(null);
                }}
                placeholder={
                  session.transcriptStatus === 'processing'
                    ? 'Sedang memproses transkripsi rekaman audio...'
                    : 'Transkrip otomatis akan tampil di sini atau Anda dapat menuliskannya secara manual...'
                }
                aria-invalid={displayedTranscriptError ? 'true' : undefined}
                aria-describedby={displayedTranscriptError ? 'apel-transcript-error' : undefined}
                className={`border-rule bg-paper focus-visible:outline-ring min-h-40 w-full rounded-2xl border p-3.5 text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  displayedTranscriptError ? INPUT_ERROR_CLASS : ''
                }`}
              />
              {displayedTranscriptError ? (
                <p id="apel-transcript-error" role="alert" className={FIELD_ERROR_CLASS}>
                  {displayedTranscriptError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {session.hasAudio && whisperEnabled ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isRetrying || session.transcriptStatus === 'processing'}
                  onClick={handleRetryTranscription}
                  className="border-rule bg-paper-card rounded-xl text-xs font-semibold"
                >
                  {isRetrying ? (
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw aria-hidden="true" className="size-3.5" />
                  )}
                  Transkrip Ulang
                </Button>
              ) : (
                <span />
              )}

              <Button
                type="submit"
                size="sm"
                disabled={isSavingTranscript}
                className="rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                {isSavingTranscript ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save aria-hidden="true" className="size-3.5" />
                    Simpan Transkrip
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : (
          <div className="border-rule bg-paper mt-4 flex-1 rounded-2xl border p-4 text-sm leading-relaxed whitespace-pre-wrap text-neutral-800">
            {session.transcript ? (
              session.transcript
            ) : (
              <span className="text-muted-foreground text-xs">
                {session.transcriptStatus === 'processing'
                  ? 'Transkrip sedang diproses dari rekaman audio...'
                  : 'Transkrip arahan apel belum tersedia.'}
              </span>
            )}
          </div>
        )}
      </section>

      <AlertDialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <AlertDialogContent className="border-rule bg-paper-card rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-extrabold text-neutral-900">
              Hapus Rekaman Audio?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
              Berkas audio dan hasil transkrip yang terkait akan dihapus dari kegiatan apel ini.
              Data presensi pegawai tetap tersimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isDeletingAudio}
              className="border-rule rounded-xl text-xs font-semibold"
            >
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingAudio}
              onClick={handleDeleteAudio}
              className="rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
            >
              {isDeletingAudio ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  Menghapus...
                </>
              ) : (
                'Ya, Hapus Audio'
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

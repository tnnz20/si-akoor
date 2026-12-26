import { db } from '@/db/index.server';
import { apelSessions } from '@/db/schema/schema';
import { and, eq } from 'drizzle-orm';
import path from 'node:path';

import { readApelAudioBuffer } from '@/lib/apel-audio.server';
import { logger } from '@/lib/logger.server';

import type { TranscriptionMode, TranscriptionProvider } from '@/types/apel';

const WHISPER_SAMPLE_RATE = 16_000;
const DEFAULT_WHISPER_MODEL = 'onnx-community/whisper-base';
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com';
const GEMINI_INLINE_MAX_BYTES = 14 * 1024 * 1024;
const GEMINI_REQUEST_TIMEOUT_MS = 120_000;
const GEMINI_FILE_POLL_INTERVAL_MS = 2_000;
const GEMINI_FILE_POLL_MAX_ATTEMPTS = 15;
const MAX_TRANSCRIPT_ERROR_LENGTH = 240;
const GEMINI_BLOCK_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'IMAGE_SAFETY',
]);

export const DEFAULT_GEMINI_TRANSCRIPTION_PROMPT = [
  'Transkrip rekaman audio apel pagi Sekretariat DPRD Kabupaten Tapin ini secara akurat dan apa adanya (verbatim).',
  'Pembicara dapat menggunakan Bahasa Indonesia, Bahasa Banjar, atau mencampur keduanya (code-switching) dalam satu kalimat.',
  'Pertahankan kosakata dan ungkapan Bahasa Banjar persis seperti yang diucapkan (misalnya: ulun, pian, buhan, kada, handak, wayah, lawas, kawa, inggih, banar, gasan, nang, sidin, dsb.), jangan diubah ke Bahasa Indonesia kecuali pembicara memang mengucapkannya dalam Bahasa Indonesia.',
  'Gunakan ejaan dan tanda baca yang rapi serta paragraf yang nyaman dibaca.',
  'Jika ada bagian yang tidak jelas atau tertutup bising, tulis [tidak jelas] tanpa mengarang.',
  'Keluarkan hanya teks transkrip bersih tanpa pengantar, tanpa komentar, tanpa format Markdown, dan tanpa timestamp.',
].join(' ');

type AsrCallable = (
  audio: Float32Array,
  options: {
    language: string;
    task: 'transcribe';
    chunk_length_s: number;
    stride_length_s: number;
  }
) => Promise<{ text?: string } | Array<{ text?: string }>>;

declare global {
  var __whisperPipelinePromise: Promise<AsrCallable> | undefined;
  var __transcriptionActiveKeys: Set<string> | undefined;
}

function getActiveKeys(): Set<string> {
  if (!globalThis.__transcriptionActiveKeys) {
    globalThis.__transcriptionActiveKeys = new Set<string>();
  }
  return globalThis.__transcriptionActiveKeys;
}

function isWhisperEnabled(): boolean {
  return process.env.WHISPER_ENABLED?.trim().toLowerCase() !== 'false';
}

export function resolveWhisperModel(): string {
  return process.env.WHISPER_MODEL?.trim() || DEFAULT_WHISPER_MODEL;
}

export function resolveWhisperCacheDir(): string {
  const configured = process.env.WHISPER_CACHE_DIR?.trim();
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), 'storage', 'whisper-cache');
}

function resolveGeminiApiKey(): string | null {
  const configured = process.env.GEMINI_API_KEY?.trim();
  return configured && configured.length > 0 ? configured : null;
}

export function resolveGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function resolveGeminiPrompt(): string {
  return process.env.GEMINI_TRANSCRIPTION_PROMPT?.trim() || DEFAULT_GEMINI_TRANSCRIPTION_PROMPT;
}

export function resolveTranscriptionProvider(): TranscriptionProvider {
  const raw = process.env.TRANSCRIPTION_PROVIDER?.trim().toLowerCase();
  if (!raw) {
    return resolveGeminiApiKey() ? 'hybrid' : 'whisper';
  }
  if (raw === 'whisper' || raw === 'gemini' || raw === 'hybrid' || raw === 'disabled') {
    return raw;
  }
  logger.warn(
    `Unrecognized TRANSCRIPTION_PROVIDER="${raw}"; falling back to local "whisper" mode.`
  );
  return 'whisper';
}

export function getActiveTranscriptionMode(): TranscriptionMode {
  const provider = resolveTranscriptionProvider();
  if (provider === 'disabled') {
    return 'disabled';
  }
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasWhisper = isWhisperEnabled();

  if (provider === 'gemini') {
    return hasGemini ? 'gemini' : 'disabled';
  }
  if (provider === 'whisper') {
    return hasWhisper ? 'whisper' : 'disabled';
  }
  if (hasGemini && hasWhisper) return 'hybrid';
  if (hasGemini) return 'gemini';
  if (hasWhisper) return 'whisper';
  return 'disabled';
}

export function isTranscriptionEnabled(): boolean {
  return getActiveTranscriptionMode() !== 'disabled';
}

export function mixChannelsToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];

  const length = channels[0].length;
  const mono = new Float32Array(length);
  const scale = 1 / channels.length;

  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (let c = 0; c < channels.length; c++) {
      sum += channels[c][i] ?? 0;
    }
    mono[i] = sum * scale;
  }

  return mono;
}

export function resampleLinear(
  samples: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (samples.length === 0 || fromRate === toRate || fromRate <= 0 || toRate <= 0) {
    return samples;
  }

  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const position = i * ratio;
    const index = Math.floor(position);
    const frac = position - index;
    const s0 = samples[index] ?? 0;
    const s1 = samples[Math.min(index + 1, samples.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }

  return output;
}

function toFloat32Samples(channel: ArrayLike<number>): Float32Array {
  if (channel instanceof Float32Array) return channel;
  const out = new Float32Array(channel.length);
  for (let i = 0; i < channel.length; i++) {
    out[i] = channel[i];
  }
  return out;
}

type WaveFileCtor = (typeof import('wavefile'))['WaveFile'];

function isWaveFileCtor(value: unknown): value is WaveFileCtor {
  return typeof value === 'function';
}

function resolveWaveFileCtor(mod: typeof import('wavefile')): WaveFileCtor | null {
  if (typeof mod.WaveFile === 'function') {
    return mod.WaveFile;
  }
  if ('default' in mod && typeof mod.default === 'object' && mod.default !== null) {
    if ('WaveFile' in mod.default && isWaveFileCtor(mod.default.WaveFile)) {
      return mod.default.WaveFile;
    }
  }
  return null;
}

function isArrayLikeNumber(value: unknown): value is ArrayLike<number> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'length' in value &&
    typeof value.length === 'number'
  );
}

/**
 * Decodes WAV or MP3 buffers purely in JS/WASM into mono 16 kHz Float32 PCM samples for Whisper.
 */
export async function decodeAudioToMono16kFloat32(
  buffer: Buffer,
  mimeType: 'audio/wav' | 'audio/mpeg'
): Promise<Float32Array> {
  if (mimeType === 'audio/wav') {
    const wavefileModule = await import('wavefile');
    const WaveFileCtor = resolveWaveFileCtor(wavefileModule);

    if (!WaveFileCtor) {
      throw new Error('Decoder WAV (wavefile) tidak tersedia di runtime ini.');
    }

    const wav = new WaveFileCtor(new Uint8Array(buffer));
    wav.toBitDepth('32f');
    wav.toSampleRate(WHISPER_SAMPLE_RATE);

    const rawSamples = wav.getSamples(false, Float32Array);
    if (Array.isArray(rawSamples)) {
      if (rawSamples.length === 0) return new Float32Array(0);
      if (rawSamples.every((item): item is number => typeof item === 'number')) {
        return Float32Array.from(rawSamples);
      }
      const channels: Float32Array[] = [];
      for (const ch of rawSamples) {
        if (isArrayLikeNumber(ch)) {
          channels.push(toFloat32Samples(ch));
        }
      }
      return mixChannelsToMono(channels);
    }
    return toFloat32Samples(rawSamples);
  }

  const { MPEGDecoder } = await import('mpg123-decoder');
  const decoder = new MPEGDecoder();
  try {
    await decoder.ready;
    const { channelData, sampleRate } = decoder.decode(new Uint8Array(buffer));
    const mono = mixChannelsToMono(channelData);
    return resampleLinear(mono, sampleRate, WHISPER_SAMPLE_RATE);
  } finally {
    decoder.free();
  }
}

async function getWhisperPipeline(): Promise<AsrCallable> {
  if (!globalThis.__whisperPipelinePromise) {
    globalThis.__whisperPipelinePromise = (async (): Promise<AsrCallable> => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.cacheDir = resolveWhisperCacheDir();
      env.allowLocalModels = true;

      const model = resolveWhisperModel();
      logger.info(`Loading local Whisper model: ${model}`);
      const asr = await pipeline('automatic-speech-recognition', model, {
        dtype: 'q8',
      });
      return (audio, options) => asr(audio, options);
    })().catch((error) => {
      globalThis.__whisperPipelinePromise = undefined;
      throw error;
    });
  }

  return globalThis.__whisperPipelinePromise;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export interface GeminiTranscriptResponse {
  text: string | null;
  blockReason: string | null;
  finishReason: string | null;
}

export function parseGeminiTranscriptResponse(payload: unknown): GeminiTranscriptResponse {
  if (!isRecord(payload)) {
    return { text: null, blockReason: null, finishReason: null };
  }

  const blockReason =
    isRecord(payload.promptFeedback) &&
    typeof payload.promptFeedback.blockReason === 'string' &&
    payload.promptFeedback.blockReason.trim().length > 0
      ? payload.promptFeedback.blockReason.trim()
      : null;

  const firstCandidate: unknown = Array.isArray(payload.candidates)
    ? payload.candidates[0]
    : undefined;
  const finishReason =
    isRecord(firstCandidate) &&
    typeof firstCandidate.finishReason === 'string' &&
    firstCandidate.finishReason.trim().length > 0
      ? firstCandidate.finishReason.trim()
      : null;

  if (!isRecord(firstCandidate) || !isRecord(firstCandidate.content)) {
    return { text: null, blockReason, finishReason };
  }

  const parts = firstCandidate.content.parts;
  if (!Array.isArray(parts)) {
    return { text: null, blockReason, finishReason };
  }

  const chunks: string[] = [];
  for (const part of parts) {
    if (!isRecord(part)) continue;
    if (part.thought === true) continue;
    if (typeof part.text === 'string' && part.text.trim().length > 0) {
      chunks.push(part.text.trim());
    }
  }

  const combined = chunks.join('\n').trim();
  return {
    text: combined.length > 0 ? combined : null,
    blockReason,
    finishReason,
  };
}

export function extractGeminiTranscriptText(payload: unknown): string | null {
  return parseGeminiTranscriptResponse(payload).text;
}

export function sanitizeGeminiErrorMessage(
  status: number,
  bodyText: string,
  apiKey: string
): string {
  let detail = bodyText.trim();
  try {
    const parsed: unknown = JSON.parse(bodyText);
    if (isRecord(parsed) && isRecord(parsed.error) && typeof parsed.error.message === 'string') {
      detail = parsed.error.message.trim();
    }
  } catch {
    // Keep raw text when response body is not JSON.
  }

  const redacted = apiKey ? detail.replaceAll(apiKey, '[REDACTED]') : detail;
  const base = redacted ? `Gemini API (${status}): ${redacted}` : `Gemini API error (${status})`;
  return base.slice(0, MAX_TRANSCRIPT_ERROR_LENGTH);
}

type GeminiFileInfo = {
  name: string;
  uri: string;
  state: string;
};

function parseGeminiFileInfo(payload: unknown): GeminiFileInfo | null {
  const container = isRecord(payload) && isRecord(payload.file) ? payload.file : payload;
  if (!isRecord(container)) return null;
  const name = typeof container.name === 'string' ? container.name : '';
  const uri = typeof container.uri === 'string' ? container.uri : '';
  const state = typeof container.state === 'string' ? container.state : 'ACTIVE';
  if (!name || !uri) return null;
  return { name, uri, state };
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function uploadFileToGemini(
  apiKey: string,
  buffer: Buffer,
  mimeType: 'audio/wav' | 'audio/mpeg',
  displayName: string
): Promise<GeminiFileInfo> {
  const startResponse = await fetch(`${GEMINI_API_BASE_URL}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(buffer.length),
      'X-Goog-Upload-Header-Content-Type': mimeType,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
    signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
  });

  if (!startResponse.ok) {
    const errorBody = await startResponse.text().catch(() => '');
    throw new Error(sanitizeGeminiErrorMessage(startResponse.status, errorBody, apiKey));
  }

  const uploadUrl = startResponse.headers.get('x-goog-upload-url');
  if (!uploadUrl || !uploadUrl.startsWith('https://')) {
    throw new Error('Gemini Files API tidak mengembalikan URL unggahan HTTPS yang valid.');
  }

  const uploadResponse = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(buffer.length),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
  });

  if (!uploadResponse.ok) {
    const errorBody = await uploadResponse.text().catch(() => '');
    throw new Error(sanitizeGeminiErrorMessage(uploadResponse.status, errorBody, apiKey));
  }

  const payload: unknown = await uploadResponse.json();
  const fileInfo = parseGeminiFileInfo(payload);
  if (!fileInfo) {
    throw new Error('Respons Gemini Files API tidak valid.');
  }
  return fileInfo;
}

async function waitForGeminiFileActive(
  apiKey: string,
  initialFile: GeminiFileInfo,
  pollIntervalMs = GEMINI_FILE_POLL_INTERVAL_MS
): Promise<void> {
  let state = initialFile.state;
  for (
    let attempt = 0;
    attempt < GEMINI_FILE_POLL_MAX_ATTEMPTS && state === 'PROCESSING';
    attempt++
  ) {
    await sleepMs(pollIntervalMs);
    const pollResponse = await fetch(`${GEMINI_API_BASE_URL}/v1beta/${initialFile.name}`, {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
    });
    if (!pollResponse.ok) {
      const errorBody = await pollResponse.text().catch(() => '');
      throw new Error(sanitizeGeminiErrorMessage(pollResponse.status, errorBody, apiKey));
    }
    const polled: unknown = await pollResponse.json();
    const updated = parseGeminiFileInfo(polled);
    if (!updated) {
      throw new Error('Respons status berkas Gemini tidak valid.');
    }
    state = updated.state;
  }

  if (state !== 'ACTIVE') {
    throw new Error(`Berkas audio belum siap diproses Gemini (status: ${state}).`);
  }
}

async function deleteGeminiFile(apiKey: string, fileName: string): Promise<void> {
  try {
    const response = await fetch(`${GEMINI_API_BASE_URL}/v1beta/${fileName}`, {
      method: 'DELETE',
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      logger.warn(`Failed to delete temporary Gemini file ${fileName} (HTTP ${response.status})`);
    }
  } catch {
    logger.warn(`Failed to delete temporary Gemini file ${fileName}`);
  }
}

export async function transcribeWithGemini(
  buffer: Buffer,
  mimeType: 'audio/wav' | 'audio/mpeg',
  displayName: string,
  options?: { inlineMaxBytes?: number; pollIntervalMs?: number }
): Promise<string | null> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi.');
  }

  const model = resolveGeminiModel();
  const prompt = resolveGeminiPrompt();
  const inlineMaxBytes = options?.inlineMaxBytes ?? GEMINI_INLINE_MAX_BYTES;
  const pollIntervalMs = options?.pollIntervalMs ?? GEMINI_FILE_POLL_INTERVAL_MS;
  let uploadedFile: GeminiFileInfo | null = null;

  try {
    let audioPart:
      | { inlineData: { mimeType: 'audio/wav' | 'audio/mpeg'; data: string } }
      | { fileData: { mimeType: 'audio/wav' | 'audio/mpeg'; fileUri: string } };

    if (buffer.length <= inlineMaxBytes) {
      audioPart = {
        inlineData: {
          mimeType,
          data: buffer.toString('base64'),
        },
      };
    } else {
      uploadedFile = await uploadFileToGemini(apiKey, buffer, mimeType, displayName);
      await waitForGeminiFileActive(apiKey, uploadedFile, pollIntervalMs);
      audioPart = {
        fileData: {
          mimeType,
          fileUri: uploadedFile.uri,
        },
      };
    }

    const response = await fetch(
      `${GEMINI_API_BASE_URL}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [audioPart, { text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0,
          },
        }),
        signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(sanitizeGeminiErrorMessage(response.status, errorBody, apiKey));
    }

    const payload: unknown = await response.json();
    const { text, blockReason, finishReason } = parseGeminiTranscriptResponse(payload);
    if (blockReason) {
      throw new Error(`Permintaan transkrip diblokir oleh Gemini (${blockReason}).`);
    }
    if (finishReason && GEMINI_BLOCK_FINISH_REASONS.has(finishReason)) {
      throw new Error(`Transkrip dihentikan oleh filter Gemini (${finishReason}).`);
    }
    if (!text) {
      const suffix = finishReason ? ` (finishReason: ${finishReason})` : '';
      throw new Error(`Gemini tidak mengembalikan teks transkrip${suffix}.`);
    }
    if (finishReason && finishReason !== 'STOP') {
      logger.warn(
        `Gemini transcription finished with non-STOP reason "${finishReason}" for "${displayName}"; transcript may be truncated.`
      );
    }
    return text;
  } finally {
    if (uploadedFile) {
      await deleteGeminiFile(apiKey, uploadedFile.name);
    }
  }
}

async function transcribeWithWhisper(
  buffer: Buffer,
  mimeType: 'audio/wav' | 'audio/mpeg'
): Promise<string | null> {
  const pcm = await decodeAudioToMono16kFloat32(buffer, mimeType);
  if (pcm.length === 0) {
    throw new Error('Audio tidak memiliki sampel suara yang dapat diproses.');
  }

  const transcriber = await getWhisperPipeline();
  const output = await transcriber(pcm, {
    language: 'indonesian',
    task: 'transcribe',
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  const text = (
    Array.isArray(output) ? output.map((item) => item.text ?? '').join(' ') : (output.text ?? '')
  ).trim();
  return text.length > 0 ? text : null;
}

function formatTranscriptionError(error: unknown): string {
  const apiKey = resolveGeminiApiKey();
  const rawMessage =
    error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses transkrip audio.';
  const redacted = apiKey ? rawMessage.replaceAll(apiKey, '[REDACTED]') : rawMessage;
  return redacted.trim().slice(0, MAX_TRANSCRIPT_ERROR_LENGTH) || 'Pemrosesan transkrip gagal.';
}

async function isTranscriptionJobStillActive(
  sessionId: string,
  expectedAudioKey: string
): Promise<boolean> {
  const [active] = await db
    .select({ id: apelSessions.id })
    .from(apelSessions)
    .where(
      and(
        eq(apelSessions.id, sessionId),
        eq(apelSessions.audioKey, expectedAudioKey),
        eq(apelSessions.transcriptStatus, 'processing')
      )
    )
    .limit(1);
  return Boolean(active);
}

export async function transcribeAudioWithFallback(params: {
  mode: Exclude<TranscriptionMode, 'disabled'>;
  sessionId: string;
  runGemini: () => Promise<string | null>;
  runWhisper: () => Promise<string | null>;
  isJobStillActive: () => Promise<boolean>;
}): Promise<{ text: string | null; engineUsed: 'gemini' | 'whisper' } | null> {
  if (params.mode === 'gemini') {
    const text = await params.runGemini();
    return { text, engineUsed: 'gemini' };
  }
  if (params.mode === 'whisper') {
    const text = await params.runWhisper();
    return { text, engineUsed: 'whisper' };
  }

  try {
    const text = await params.runGemini();
    return { text, engineUsed: 'gemini' };
  } catch (geminiError) {
    const reason = formatTranscriptionError(geminiError);
    logger.warn(
      `Gemini transcription failed for apel session ${params.sessionId}; checking job state before Whisper fallback: ${reason}`
    );
    const stillActive = await params.isJobStillActive();
    if (!stillActive) {
      logger.info(
        `Skipping local Whisper fallback for apel session ${params.sessionId} because the job is no longer active.`
      );
      return null;
    }
    const text = await params.runWhisper();
    return { text, engineUsed: 'whisper' };
  }
}

async function runTranscriptionJob(
  sessionId: string,
  expectedAudioKey: string,
  mimeType: 'audio/wav' | 'audio/mpeg',
  audioName?: string
): Promise<void> {
  try {
    const buffer = await readApelAudioBuffer(expectedAudioKey);
    if (!buffer) {
      throw new Error('Berkas audio tidak ditemukan di penyimpanan lokal.');
    }

    const mode = getActiveTranscriptionMode();
    if (mode === 'disabled') {
      throw new Error('Transkripsi otomatis sedang dinonaktifkan pada server.');
    }

    const outcome = await transcribeAudioWithFallback({
      mode,
      sessionId,
      runGemini: () => transcribeWithGemini(buffer, mimeType, audioName ?? expectedAudioKey),
      runWhisper: () => transcribeWithWhisper(buffer, mimeType),
      isJobStillActive: () => isTranscriptionJobStillActive(sessionId, expectedAudioKey),
    });
    if (!outcome) return;

    await db
      .update(apelSessions)
      .set({
        transcript: outcome.text,
        transcriptStatus: 'done',
        transcriptError: null,
      })
      .where(
        and(
          eq(apelSessions.id, sessionId),
          eq(apelSessions.audioKey, expectedAudioKey),
          eq(apelSessions.transcriptStatus, 'processing')
        )
      );

    logger.info(`Apel transcription (${outcome.engineUsed}) completed for session ${sessionId}`);
  } catch (error) {
    const errorMessage = formatTranscriptionError(error);
    logger.error(`Transcription failed for apel session ${sessionId}: ${errorMessage}`);

    await db
      .update(apelSessions)
      .set({
        transcriptStatus: 'failed',
        transcriptError: errorMessage,
      })
      .where(
        and(
          eq(apelSessions.id, sessionId),
          eq(apelSessions.audioKey, expectedAudioKey),
          eq(apelSessions.transcriptStatus, 'processing')
        )
      )
      .catch(() => undefined);
  }
}

/**
 * Queues a non-blocking single-flight background transcription job for an apel session audio file.
 * Uses Gemini (Indonesian + Banjar) when configured, with optional local Whisper fallback in hybrid mode.
 * Conditional updates ensure stale jobs never overwrite replacement audio or deleted sessions.
 */
export function enqueueApelTranscription(
  sessionId: string,
  expectedAudioKey: string,
  mimeType: 'audio/wav' | 'audio/mpeg',
  audioName?: string
): void {
  if (!isTranscriptionEnabled()) return;

  const activeKeys = getActiveKeys();
  if (activeKeys.has(expectedAudioKey)) return;

  activeKeys.add(expectedAudioKey);
  void runTranscriptionJob(sessionId, expectedAudioKey, mimeType, audioName).finally(() => {
    activeKeys.delete(expectedAudioKey);
  });
}

import { db } from '@/db/index.server';
import { apelSessions } from '@/db/schema/schema';
import { and, eq } from 'drizzle-orm';
import path from 'node:path';

import { readApelAudioBuffer } from '@/lib/apel-audio.server';
import { logger } from '@/lib/logger.server';

const WHISPER_SAMPLE_RATE = 16_000;
const DEFAULT_WHISPER_MODEL = 'onnx-community/whisper-base';
const MAX_TRANSCRIPT_ERROR_LENGTH = 240;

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
  var __whisperActiveKeys: Set<string> | undefined;
}

function getActiveKeys(): Set<string> {
  if (!globalThis.__whisperActiveKeys) {
    globalThis.__whisperActiveKeys = new Set<string>();
  }
  return globalThis.__whisperActiveKeys;
}

export function isWhisperEnabled(): boolean {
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

/**
 * Decodes WAV or MP3 buffers purely in JS/WASM into mono 16 kHz Float32 PCM samples for Whisper.
 */
export async function decodeAudioToMono16kFloat32(
  buffer: Buffer,
  mimeType: 'audio/wav' | 'audio/mpeg'
): Promise<Float32Array> {
  if (mimeType === 'audio/wav') {
    const wavefileModule = await import('wavefile');
    const WaveFileCtor =
      typeof wavefileModule.WaveFile === 'function'
        ? wavefileModule.WaveFile
        : (wavefileModule as { default?: { WaveFile?: typeof wavefileModule.WaveFile } }).default
            ?.WaveFile;

    if (typeof WaveFileCtor !== 'function') {
      throw new Error('Decoder WAV (wavefile) tidak tersedia di runtime ini.');
    }

    const wav = new WaveFileCtor(new Uint8Array(buffer));
    wav.toBitDepth('32f');
    wav.toSampleRate(WHISPER_SAMPLE_RATE);

    const rawSamples = wav.getSamples(false, Float32Array);
    if (Array.isArray(rawSamples)) {
      if (rawSamples.length === 0) return new Float32Array(0);
      if (typeof rawSamples[0] === 'number') {
        return Float32Array.from(rawSamples as number[]);
      }
      const channels = (rawSamples as ArrayLike<number>[]).map((ch) => toFloat32Samples(ch));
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
    globalThis.__whisperPipelinePromise = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.cacheDir = resolveWhisperCacheDir();
      env.allowLocalModels = true;

      const model = resolveWhisperModel();
      logger.info(`Loading local Whisper model: ${model}`);
      const asr = await pipeline('automatic-speech-recognition', model, {
        dtype: 'q8',
      });
      return asr as unknown as AsrCallable;
    })().catch((error) => {
      globalThis.__whisperPipelinePromise = undefined;
      throw error;
    });
  }

  return globalThis.__whisperPipelinePromise;
}

function formatTranscriptionError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses transkrip audio.';
  return message.trim().slice(0, MAX_TRANSCRIPT_ERROR_LENGTH) || 'Pemrosesan transkrip gagal.';
}

async function runTranscriptionJob(
  sessionId: string,
  expectedAudioKey: string,
  mimeType: 'audio/wav' | 'audio/mpeg'
): Promise<void> {
  try {
    const buffer = await readApelAudioBuffer(expectedAudioKey);
    if (!buffer) {
      throw new Error('Berkas audio tidak ditemukan di penyimpanan lokal.');
    }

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

    await db
      .update(apelSessions)
      .set({
        transcript: text.length > 0 ? text : null,
        transcriptStatus: 'done',
        transcriptError: null,
      })
      .where(and(eq(apelSessions.id, sessionId), eq(apelSessions.audioKey, expectedAudioKey)));

    logger.info(`Whisper transcription completed for apel session ${sessionId}`);
  } catch (error) {
    const errorMessage = formatTranscriptionError(error);
    logger.error(`Whisper transcription failed for apel session ${sessionId}: ${errorMessage}`);

    await db
      .update(apelSessions)
      .set({
        transcriptStatus: 'failed',
        transcriptError: errorMessage,
      })
      .where(and(eq(apelSessions.id, sessionId), eq(apelSessions.audioKey, expectedAudioKey)))
      .catch(() => undefined);
  }
}

/**
 * Queues a non-blocking single-flight background transcription job for an apel session audio file.
 * Conditional updates ensure stale jobs never overwrite replacement audio or deleted sessions.
 */
export function enqueueApelTranscription(
  sessionId: string,
  expectedAudioKey: string,
  mimeType: 'audio/wav' | 'audio/mpeg'
): void {
  if (!isWhisperEnabled()) return;

  const activeKeys = getActiveKeys();
  if (activeKeys.has(expectedAudioKey)) return;

  activeKeys.add(expectedAudioKey);
  void runTranscriptionJob(sessionId, expectedAudioKey, mimeType).finally(() => {
    activeKeys.delete(expectedAudioKey);
  });
}

import crypto from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

import { MAX_APEL_AUDIO_BYTES_DEFAULT } from '@/constants/apel';

export type DetectedAudioFormat =
  | { ok: true; mimeType: 'audio/wav' | 'audio/mpeg'; extension: '.wav' | '.mp3' }
  | { ok: false; error: string };

export type SaveApelAudioResult =
  | {
      ok: true;
      audioKey: string;
      audioName: string;
      audioMimeType: 'audio/wav' | 'audio/mpeg';
      audioSize: number;
    }
  | { ok: false; error: string };

const SAFE_AUDIO_KEY_PATTERN = /^[a-f0-9-]+-[a-f0-9-]+\.(wav|mp3)$/i;
const POSITIVE_INT_PATTERN = /^\d+$/;

export function resolveApelAudioDir(): string {
  const configured = process.env.APEL_AUDIO_DIR?.trim();
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), 'storage', 'apel-audio');
}

export function resolveApelAudioMaxBytes(): number {
  const raw = process.env.APEL_AUDIO_MAX_BYTES?.trim();
  if (!raw) return MAX_APEL_AUDIO_BYTES_DEFAULT;

  if (!POSITIVE_INT_PATTERN.test(raw)) {
    return MAX_APEL_AUDIO_BYTES_DEFAULT;
  }

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return MAX_APEL_AUDIO_BYTES_DEFAULT;
  }

  return parsed;
}

function isWavSignature(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function isMp3Signature(buffer: Buffer): boolean {
  if (buffer.length >= 3 && buffer.subarray(0, 3).toString('ascii') === 'ID3') {
    return true;
  }
  if (buffer.length >= 2) {
    const b0 = buffer[0];
    const b1 = buffer[1];
    // MPEG audio frame sync: 11 set bits, valid MPEG version (!= 01), valid layer (!= 00)
    return b0 === 0xff && (b1 & 0xe0) === 0xe0 && (b1 & 0x18) !== 0x08 && (b1 & 0x06) !== 0x00;
  }
  return false;
}

/**
 * Validates file size, extension, and binary magic bytes so spoofed uploads are rejected.
 */
export function validateAndDetectAudioFile(
  buffer: Buffer,
  originalName: string,
  maxBytes: number = resolveApelAudioMaxBytes()
): DetectedAudioFormat {
  if (buffer.length === 0) {
    return { ok: false, error: 'Berkas audio kosong.' };
  }

  if (buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `Ukuran berkas audio melebihi batas ${maxMb} MB.` };
  }

  const ext = path.extname(originalName).toLowerCase();
  if (ext !== '.wav' && ext !== '.mp3') {
    return { ok: false, error: 'Format berkas audio harus MP3 atau WAV.' };
  }

  if (ext === '.wav') {
    if (!isWavSignature(buffer)) {
      return { ok: false, error: 'Isi berkas tidak sesuai dengan format WAV yang valid.' };
    }
    return { ok: true, mimeType: 'audio/wav', extension: '.wav' };
  }

  if (!isMp3Signature(buffer)) {
    return { ok: false, error: 'Isi berkas tidak sesuai dengan format MP3 yang valid.' };
  }
  return { ok: true, mimeType: 'audio/mpeg', extension: '.mp3' };
}

function getSafeAudioPath(audioKey: string): string | null {
  const baseName = path.basename(audioKey);
  if (baseName !== audioKey || !SAFE_AUDIO_KEY_PATTERN.test(baseName)) {
    return null;
  }
  return path.join(resolveApelAudioDir(), baseName);
}

function sanitizeDisplayFilename(name: string, fallbackExt: string): string {
  const base = path
    .basename(name)
    .replace(/[\r\n"\\]+/g, '_')
    .trim();
  if (!base) return `apel-audio${fallbackExt}`;
  return base.slice(0, 180);
}

/**
 * Builds an RFC 5987 safe Content-Disposition header so non-ASCII filenames never throw
 * ByteString TypeErrors in Node Fetch Headers while preserving UTF-8 names in modern browsers.
 */
export function buildContentDispositionHeader(downloadName: string, fallbackExt: string): string {
  const safeName = sanitizeDisplayFilename(downloadName, fallbackExt);
  const asciiFallback = safeName.replace(/[^\x20-\x7E]|["\\;]/g, '_');
  const encodedName = encodeURIComponent(safeName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`;
}

export async function saveApelAudioFile(
  sessionId: string,
  file: File
): Promise<SaveApelAudioResult> {
  const maxBytes = resolveApelAudioMaxBytes();
  if (file.size === 0) {
    return { ok: false, error: 'Berkas audio kosong.' };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `Ukuran berkas audio melebihi batas ${maxMb} MB.` };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = validateAndDetectAudioFile(buffer, file.name, maxBytes);
  if (!detected.ok) {
    return detected;
  }

  const audioDir = resolveApelAudioDir();
  await fs.mkdir(audioDir, { recursive: true });

  const audioKey = `${sessionId}-${crypto.randomUUID()}${detected.extension}`;
  const targetPath = path.join(audioDir, audioKey);
  const tempPath = `${targetPath}.tmp`;

  try {
    await fs.writeFile(tempPath, buffer);
    await fs.rename(tempPath, targetPath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }

  return {
    ok: true,
    audioKey,
    audioName: sanitizeDisplayFilename(file.name, detected.extension),
    audioMimeType: detected.mimeType,
    audioSize: buffer.length,
  };
}

export async function readApelAudioBuffer(audioKey: string): Promise<Buffer | null> {
  const filePath = getSafeAudioPath(audioKey);
  if (!filePath) return null;

  try {
    return await fs.readFile(filePath);
  } catch {
    return null;
  }
}

export async function deleteApelAudioFile(audioKey: string | null): Promise<void> {
  if (!audioKey) return;
  const filePath = getSafeAudioPath(audioKey);
  if (!filePath) return;

  await fs.rm(filePath, { force: true }).catch(() => undefined);
}

function parseByteRange(
  rangeHeader: string,
  fileSize: number
): { start: number; end: number } | 'invalid' {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return 'invalid';

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return 'invalid';

  if (!rawStart && rawEnd) {
    const suffixLength = Number(rawEnd);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return 'invalid';
    const start = Math.max(0, fileSize - suffixLength);
    return { start, end: fileSize - 1 };
  }

  const start = Number(rawStart);
  const end = rawEnd ? Number(rawEnd) : fileSize - 1;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    start >= fileSize ||
    end < start
  ) {
    return 'invalid';
  }

  return { start, end: Math.min(end, fileSize - 1) };
}

/**
 * Streams an apel audio file with HTTP Range (206 Partial Content) support for seeking.
 */
export async function createApelAudioResponse(
  request: Request,
  audioKey: string,
  mimeType: string,
  downloadName: string
): Promise<Response> {
  const filePath = getSafeAudioPath(audioKey);
  if (!filePath) {
    return new Response('Berkas audio tidak ditemukan.', { status: 404 });
  }

  let fileSize: number;
  try {
    const stats = await fs.stat(filePath);
    if (!stats.isFile()) {
      return new Response('Berkas audio tidak ditemukan.', { status: 404 });
    }
    fileSize = stats.size;
  } catch {
    return new Response('Berkas audio tidak ditemukan.', { status: 404 });
  }

  const baseHeaders = new Headers({
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store, no-transform',
    'Content-Disposition': buildContentDispositionHeader(downloadName, path.extname(audioKey)),
    'Content-Type': mimeType,
    'X-Content-Type-Options': 'nosniff',
  });

  const rangeHeader = request.headers.get('Range');
  if (!rangeHeader) {
    baseHeaders.set('Content-Length', String(fileSize));
    const webStream = Readable.toWeb(createReadStream(filePath));
    return new Response(webStream as BodyInit, { status: 200, headers: baseHeaders });
  }

  const range = parseByteRange(rangeHeader, fileSize);
  if (range === 'invalid') {
    baseHeaders.set('Content-Range', `bytes */${fileSize}`);
    return new Response(null, { status: 416, headers: baseHeaders });
  }

  const chunkLength = range.end - range.start + 1;
  baseHeaders.set('Content-Range', `bytes ${range.start}-${range.end}/${fileSize}`);
  baseHeaders.set('Content-Length', String(chunkLength));

  const webStream = Readable.toWeb(
    createReadStream(filePath, { start: range.start, end: range.end })
  );
  return new Response(webStream as BodyInit, { status: 206, headers: baseHeaders });
}

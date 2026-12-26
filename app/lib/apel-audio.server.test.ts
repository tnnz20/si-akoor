import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildContentDispositionHeader, validateAndDetectAudioFile } from './apel-audio.server';
import {
  decodeAudioToMono16kFloat32,
  mixChannelsToMono,
  resampleLinear,
} from './apel-transcription.server';

function makeTinyWavBuffer(sampleRate = 8000, samplesCount = 80): Buffer {
  const dataSize = samplesCount * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samplesCount; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 16000);
    buffer.writeInt16LE(sample, 44 + i * 2);
  }

  return buffer;
}

test('validateAndDetectAudioFile accepts genuine WAV and MP3 magic bytes', () => {
  const wavBuffer = makeTinyWavBuffer();
  assert.deepEqual(validateAndDetectAudioFile(wavBuffer, 'apel.wav'), {
    ok: true,
    mimeType: 'audio/wav',
    extension: '.wav',
  });

  const id3Buffer = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.deepEqual(validateAndDetectAudioFile(id3Buffer, 'apel.MP3'), {
    ok: true,
    mimeType: 'audio/mpeg',
    extension: '.mp3',
  });

  const frameSyncBuffer = Buffer.from([0xff, 0xfb, 0x90, 0x64, 0x00, 0x00]);
  assert.deepEqual(validateAndDetectAudioFile(frameSyncBuffer, 'recording.mp3'), {
    ok: true,
    mimeType: 'audio/mpeg',
    extension: '.mp3',
  });
});

test('validateAndDetectAudioFile rejects empty, oversized, wrong extension, and spoofed files', () => {
  assert.equal(validateAndDetectAudioFile(Buffer.alloc(0), 'apel.wav').ok, false);

  const wavBuffer = makeTinyWavBuffer();
  assert.equal(validateAndDetectAudioFile(wavBuffer, 'apel.wav', 10).ok, false);
  assert.equal(validateAndDetectAudioFile(wavBuffer, 'apel.ogg').ok, false);
  assert.equal(validateAndDetectAudioFile(wavBuffer, 'apel.mp3').ok, false);

  const textSpoof = Buffer.from('not really audio data at all');
  assert.equal(validateAndDetectAudioFile(textSpoof, 'fake.wav').ok, false);
  assert.equal(validateAndDetectAudioFile(textSpoof, 'fake.mp3').ok, false);
});

test('mixChannelsToMono and resampleLinear handle stereo and rate conversion cleanly', () => {
  const left = new Float32Array([0.5, -0.5, 1.0, -1.0]);
  const right = new Float32Array([-0.5, 0.5, 0.0, 1.0]);
  const mono = mixChannelsToMono([left, right]);
  assert.deepEqual(Array.from(mono), [0, 0, 0.5, 0]);

  const resampled = resampleLinear(new Float32Array([0, 1, 0, -1]), 8000, 16000);
  assert.equal(resampled.length, 8);
});

test('decodeAudioToMono16kFloat32 decodes in-memory WAV to 16 kHz Float32Array', async () => {
  const wavBuffer = makeTinyWavBuffer(8000, 80); // 10ms at 8kHz -> ~160 samples at 16kHz
  const pcm = await decodeAudioToMono16kFloat32(wavBuffer, 'audio/wav');
  assert.ok(pcm instanceof Float32Array);
  assert.ok(pcm.length >= 150 && pcm.length <= 170, `Unexpected length: ${pcm.length}`);
});

test('buildContentDispositionHeader handles ASCII, Unicode, and header-injection characters safely', () => {
  const ascii = buildContentDispositionHeader('apel-senin.wav', '.wav');
  assert.equal(ascii, 'inline; filename="apel-senin.wav"; filename*=UTF-8\'\'apel-senin.wav');
  assert.doesNotThrow(() => new Headers({ 'Content-Disposition': ascii }));

  const unicodeName = 'Apel Pagi — “Senin” (Tapin).wav';
  const unicode = buildContentDispositionHeader(unicodeName, '.wav');
  assert.doesNotThrow(() => new Headers({ 'Content-Disposition': unicode }));

  const fallbackMatch = /filename="([^"]*)"/.exec(unicode);
  assert.ok(fallbackMatch, 'Expected quoted ASCII fallback filename');
  assert.match(fallbackMatch[1], /^[\x20-\x7E]+$/);
  assert.ok(!/["\\;]/.test(fallbackMatch[1]));
  assert.ok(unicode.includes("filename*=UTF-8''"));
  assert.ok(unicode.includes(encodeURIComponent('—')));
  assert.ok(unicode.includes('%28Tapin%29'));

  const injected = buildContentDispositionHeader('bad\r\nname;"test"\\file.mp3', '.mp3');
  assert.doesNotThrow(() => new Headers({ 'Content-Disposition': injected }));
  const injectedMatch = /filename="([^"]*)"/.exec(injected);
  assert.ok(injectedMatch);
  assert.ok(!/[\r\n"\\;]/.test(injectedMatch[1]));
});

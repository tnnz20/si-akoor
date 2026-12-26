import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_GEMINI_TRANSCRIPTION_PROMPT,
  extractGeminiTranscriptText,
  getActiveTranscriptionMode,
  isTranscriptionEnabled,
  resolveGeminiModel,
  resolveGeminiPrompt,
  resolveTranscriptionProvider,
  sanitizeGeminiErrorMessage,
} from './apel-transcription.server';

const TRANSCRIPTION_ENV_KEYS = [
  'TRANSCRIPTION_PROVIDER',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_TRANSCRIPTION_PROMPT',
  'WHISPER_ENABLED',
] as const;

function withEnv(
  overrides: Partial<Record<(typeof TRANSCRIPTION_ENV_KEYS)[number], string>>,
  fn: () => void
) {
  const backup: Record<string, string | undefined> = {};
  for (const key of TRANSCRIPTION_ENV_KEYS) {
    backup[key] = process.env[key];
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      process.env[key] = value;
    }
  }
  try {
    fn();
  } finally {
    for (const key of TRANSCRIPTION_ENV_KEYS) {
      if (backup[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = backup[key];
      }
    }
  }
}

test('resolveTranscriptionProvider defaults to whisper without key and hybrid with key', () => {
  withEnv({}, () => {
    assert.equal(resolveTranscriptionProvider(), 'whisper');
    assert.equal(getActiveTranscriptionMode(), 'whisper');
    assert.equal(isTranscriptionEnabled(), true);
  });

  withEnv({ GEMINI_API_KEY: 'test-key-123' }, () => {
    assert.equal(resolveTranscriptionProvider(), 'hybrid');
    assert.equal(getActiveTranscriptionMode(), 'hybrid');
    assert.equal(isTranscriptionEnabled(), true);
  });
});

test('getActiveTranscriptionMode respects explicit provider and fallback availability', () => {
  withEnv({ TRANSCRIPTION_PROVIDER: 'gemini' }, () => {
    assert.equal(getActiveTranscriptionMode(), 'disabled');
    assert.equal(isTranscriptionEnabled(), false);
  });

  withEnv({ TRANSCRIPTION_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key' }, () => {
    assert.equal(getActiveTranscriptionMode(), 'gemini');
    assert.equal(isTranscriptionEnabled(), true);
  });

  withEnv(
    { TRANSCRIPTION_PROVIDER: 'hybrid', GEMINI_API_KEY: 'test-key', WHISPER_ENABLED: 'false' },
    () => {
      assert.equal(getActiveTranscriptionMode(), 'gemini');
      assert.equal(isTranscriptionEnabled(), true);
    }
  );

  withEnv({ TRANSCRIPTION_PROVIDER: 'hybrid', WHISPER_ENABLED: 'false' }, () => {
    assert.equal(getActiveTranscriptionMode(), 'disabled');
    assert.equal(isTranscriptionEnabled(), false);
  });

  withEnv({ TRANSCRIPTION_PROVIDER: 'whisper', GEMINI_API_KEY: 'test-key' }, () => {
    assert.equal(getActiveTranscriptionMode(), 'whisper');
    assert.equal(isTranscriptionEnabled(), true);
  });

  withEnv({ TRANSCRIPTION_PROVIDER: 'whisper', WHISPER_ENABLED: 'false' }, () => {
    assert.equal(getActiveTranscriptionMode(), 'disabled');
    assert.equal(isTranscriptionEnabled(), false);
  });
});

test('resolveGeminiModel and resolveGeminiPrompt use defaults and respect env overrides', () => {
  withEnv({}, () => {
    assert.equal(resolveGeminiModel(), 'gemini-3.5-flash');
    assert.equal(resolveGeminiPrompt(), DEFAULT_GEMINI_TRANSCRIPTION_PROMPT);
    assert.match(DEFAULT_GEMINI_TRANSCRIPTION_PROMPT, /Bahasa Banjar/);
    assert.match(DEFAULT_GEMINI_TRANSCRIPTION_PROMPT, /Bahasa Indonesia/);
  });

  withEnv(
    { GEMINI_MODEL: 'gemini-3.8-flash', GEMINI_TRANSCRIPTION_PROMPT: 'Custom prompt' },
    () => {
      assert.equal(resolveGeminiModel(), 'gemini-3.8-flash');
      assert.equal(resolveGeminiPrompt(), 'Custom prompt');
    }
  );
});

test('extractGeminiTranscriptText joins text parts and ignores thought parts and invalid shapes', () => {
  assert.equal(
    extractGeminiTranscriptText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: 'Internal reasoning' },
              { text: 'Selamat pagi buhan pian.' },
              { text: 'Hari ini kita bahas disiplin apel.' },
            ],
          },
        },
      ],
    }),
    'Selamat pagi buhan pian.\nHari ini kita bahas disiplin apel.'
  );

  assert.equal(extractGeminiTranscriptText({ candidates: [{ content: { parts: [] } }] }), null);
  assert.equal(extractGeminiTranscriptText({ candidates: [] }), null);
  assert.equal(extractGeminiTranscriptText(null), null);
});

test('sanitizeGeminiErrorMessage parses API error JSON, redacts api key, and caps length', () => {
  const secret = 'AIzaTestSecretKey987654';
  const jsonBody = JSON.stringify({
    error: { message: `Invalid key ${secret} provided` },
  });
  const formatted = sanitizeGeminiErrorMessage(400, jsonBody, secret);
  assert.equal(formatted, 'Gemini API (400): Invalid key [REDACTED] provided');
  assert.ok(!formatted.includes(secret));

  const longBody = 'x'.repeat(500);
  const capped = sanitizeGeminiErrorMessage(500, longBody, secret);
  assert.ok(capped.length <= 240);
});

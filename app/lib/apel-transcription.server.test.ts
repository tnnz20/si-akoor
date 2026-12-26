import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_GEMINI_TRANSCRIPTION_PROMPT,
  extractGeminiTranscriptText,
  getActiveTranscriptionMode,
  isTranscriptionEnabled,
  parseGeminiTranscriptResponse,
  resolveGeminiModel,
  resolveGeminiPrompt,
  resolveTranscriptionProvider,
  sanitizeGeminiErrorMessage,
  transcribeAudioWithFallback,
  transcribeWithGemini,
} from './apel-transcription.server';
import { logger } from './logger.server';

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

async function withEnvAsync<T>(
  overrides: Partial<Record<(typeof TRANSCRIPTION_ENV_KEYS)[number], string>>,
  fn: () => Promise<T>
): Promise<T> {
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
    return await fn();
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

function toUrlString(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function withSilentLogger(fn: () => void) {
  const prevSilent = logger.silent;
  logger.silent = true;
  try {
    fn();
  } finally {
    logger.silent = prevSilent;
  }
}

async function withSilentLoggerAsync<T>(fn: () => Promise<T>): Promise<T> {
  const prevSilent = logger.silent;
  logger.silent = true;
  try {
    return await fn();
  } finally {
    logger.silent = prevSilent;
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

test('resolveTranscriptionProvider supports disabled explicitly and fails safe to whisper on invalid values', (t) => {
  withEnv(
    {
      TRANSCRIPTION_PROVIDER: 'disabled',
      GEMINI_API_KEY: 'test-key',
      WHISPER_ENABLED: 'true',
    },
    () => {
      assert.equal(resolveTranscriptionProvider(), 'disabled');
      assert.equal(getActiveTranscriptionMode(), 'disabled');
      assert.equal(isTranscriptionEnabled(), false);
    }
  );

  const warnMock = t.mock.method(logger, 'warn');
  withSilentLogger(() => {
    for (const invalidValue of ['gemni', 'off']) {
      withEnv(
        {
          TRANSCRIPTION_PROVIDER: invalidValue,
          GEMINI_API_KEY: 'test-key',
        },
        () => {
          assert.equal(resolveTranscriptionProvider(), 'whisper');
          assert.equal(getActiveTranscriptionMode(), 'whisper');
          assert.equal(isTranscriptionEnabled(), true);
        }
      );
    }
  });

  assert.ok(warnMock.mock.callCount() >= 2);
  const messages = warnMock.mock.calls.map((call) => String(call.arguments[0]));
  assert.ok(messages.some((msg) => msg.includes('gemni') && msg.includes('whisper')));
  assert.ok(messages.some((msg) => msg.includes('off') && msg.includes('whisper')));
});

test('resolveGeminiModel and resolveGeminiPrompt use defaults and respect env overrides', () => {
  withEnv({}, () => {
    assert.equal(resolveGeminiModel(), 'gemini-3.8-flash');
    assert.equal(resolveGeminiPrompt(), DEFAULT_GEMINI_TRANSCRIPTION_PROMPT);
    assert.match(DEFAULT_GEMINI_TRANSCRIPTION_PROMPT, /Bahasa Banjar/);
    assert.match(DEFAULT_GEMINI_TRANSCRIPTION_PROMPT, /Bahasa Indonesia/);
  });

  withEnv(
    { GEMINI_MODEL: 'gemini-3.5-flash-lite', GEMINI_TRANSCRIPTION_PROMPT: 'Custom prompt' },
    () => {
      assert.equal(resolveGeminiModel(), 'gemini-3.5-flash-lite');
      assert.equal(resolveGeminiPrompt(), 'Custom prompt');
    }
  );
});

test('extractGeminiTranscriptText and parseGeminiTranscriptResponse handle text, thought, blockReason, and finishReason', () => {
  const parsed = parseGeminiTranscriptResponse({
    promptFeedback: { blockReason: '' },
    candidates: [
      {
        finishReason: 'STOP',
        content: {
          parts: [
            { thought: true, text: 'Internal reasoning' },
            { text: 'Selamat pagi buhan pian.' },
            { text: 'Hari ini kita bahas disiplin apel.' },
          ],
        },
      },
    ],
  });
  assert.deepEqual(parsed, {
    text: 'Selamat pagi buhan pian.\nHari ini kita bahas disiplin apel.',
    blockReason: null,
    finishReason: 'STOP',
  });

  assert.deepEqual(
    parseGeminiTranscriptResponse({
      promptFeedback: { blockReason: 'SAFETY' },
      candidates: [],
    }),
    { text: null, blockReason: 'SAFETY', finishReason: null }
  );

  assert.deepEqual(
    parseGeminiTranscriptResponse({
      candidates: [{ finishReason: 'RECITATION', content: { parts: [] } }],
    }),
    { text: null, blockReason: null, finishReason: 'RECITATION' }
  );

  assert.equal(extractGeminiTranscriptText({ candidates: [{ content: { parts: [] } }] }), null);
  assert.equal(extractGeminiTranscriptText({ candidates: [] }), null);
  assert.equal(extractGeminiTranscriptText(null), null);
});

test('transcribeWithGemini reports blockReason/finishReason errors and warns on MAX_TOKENS truncation', async (t) => {
  const warnMock = t.mock.method(logger, 'warn');
  let nextPayload: unknown = {};

  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(JSON.stringify(nextPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  await withEnvAsync({ GEMINI_API_KEY: 'test-key-diag' }, async () => {
    await withSilentLoggerAsync(async () => {
      nextPayload = { promptFeedback: { blockReason: 'SAFETY' }, candidates: [] };
      await assert.rejects(
        () => transcribeWithGemini(Buffer.from('abc'), 'audio/wav', 'apel.wav'),
        /SAFETY/
      );

      nextPayload = {
        candidates: [{ finishReason: 'RECITATION', content: { parts: [] } }],
      };
      await assert.rejects(
        () => transcribeWithGemini(Buffer.from('abc'), 'audio/wav', 'apel.wav'),
        /RECITATION/
      );

      nextPayload = {
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: { parts: [{ text: 'Teks terpotong.' }] },
          },
        ],
      };
      const partial = await transcribeWithGemini(Buffer.from('abc'), 'audio/wav', 'apel.wav');
      assert.equal(partial, 'Teks terpotong.');
    });
  });

  const warnMessages = warnMock.mock.calls.map((call) => String(call.arguments[0]));
  assert.ok(warnMessages.some((msg) => msg.includes('MAX_TOKENS')));
});

test('transcribeWithGemini uses inlineData for buffers within inlineMaxBytes', async (t) => {
  const requests: Array<{ url: string; method: string; apiKey: string | null; body: string }> = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    requests.push({
      url: toUrlString(input),
      method: init?.method ?? 'GET',
      apiKey: headers.get('x-goog-api-key'),
      body: typeof init?.body === 'string' ? init.body : '',
    });
    return new Response(
      JSON.stringify({
        candidates: [
          { finishReason: 'STOP', content: { parts: [{ text: 'Hasil transkrip inline.' }] } },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  });

  const sample = Buffer.from('tiny-wav');
  const text = await withEnvAsync({ GEMINI_API_KEY: 'inline-secret-key' }, () =>
    transcribeWithGemini(sample, 'audio/wav', 'inline.wav', { inlineMaxBytes: 100 })
  );

  assert.equal(text, 'Hasil transkrip inline.');
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent'
  );
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].apiKey, 'inline-secret-key');
  assert.ok(requests[0].body.includes(sample.toString('base64')));
  assert.ok(requests[0].body.includes('inlineData'));
});

test('transcribeWithGemini uses resumable Files API above inlineMaxBytes, polls, and deletes file in finally', async (t) => {
  const calls: Array<{ url: string; method: string; body: string }> = [];
  const warnMock = t.mock.method(logger, 'warn');

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = toUrlString(input);
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? init.body : '';
    calls.push({ url, method, body });

    if (url.endsWith('/upload/v1beta/files') && method === 'POST') {
      return new Response('', {
        status: 200,
        headers: {
          'x-goog-upload-url': 'https://generativelanguage.googleapis.com/upload/session-123',
        },
      });
    }
    if (url === 'https://generativelanguage.googleapis.com/upload/session-123') {
      return new Response(
        JSON.stringify({
          file: {
            name: 'files/abc123',
            uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc123',
            state: 'PROCESSING',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/v1beta/files/abc123') && method === 'GET') {
      return new Response(
        JSON.stringify({
          name: 'files/abc123',
          uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc123',
          state: 'ACTIVE',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes(':generateContent') && method === 'POST') {
      return new Response(
        JSON.stringify({
          candidates: [
            { finishReason: 'STOP', content: { parts: [{ text: 'Transkrip berkas besar.' }] } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/v1beta/files/abc123') && method === 'DELETE') {
      return new Response('server error', { status: 500 });
    }
    throw new Error(`Unexpected fetch call: ${method} ${url}`);
  });

  const text = await withEnvAsync({ GEMINI_API_KEY: 'files-secret-key' }, () =>
    withSilentLoggerAsync(() =>
      transcribeWithGemini(Buffer.from('0123456789abcdef'), 'audio/mpeg', 'apel.mp3', {
        inlineMaxBytes: 8,
        pollIntervalMs: 0,
      })
    )
  );

  assert.equal(text, 'Transkrip berkas besar.');
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.url}`),
    [
      'POST https://generativelanguage.googleapis.com/upload/v1beta/files',
      'POST https://generativelanguage.googleapis.com/upload/session-123',
      'GET https://generativelanguage.googleapis.com/v1beta/files/abc123',
      'POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
      'DELETE https://generativelanguage.googleapis.com/v1beta/files/abc123',
    ]
  );
  assert.ok(calls[3].body.includes('fileData'));
  assert.ok(
    calls[3].body.includes('https://generativelanguage.googleapis.com/v1beta/files/abc123')
  );
  const warnMessages = warnMock.mock.calls.map((call) => String(call.arguments[0]));
  assert.ok(warnMessages.some((msg) => msg.includes('files/abc123') && msg.includes('500')));
});

test('transcribeWithGemini cleans up uploaded file when generateContent fails', async (t) => {
  const deletedUrls: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = toUrlString(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/upload/v1beta/files') && method === 'POST') {
      return new Response('', {
        status: 200,
        headers: {
          'x-goog-upload-url': 'https://generativelanguage.googleapis.com/upload/session-err',
        },
      });
    }
    if (url === 'https://generativelanguage.googleapis.com/upload/session-err') {
      return new Response(
        JSON.stringify({
          file: {
            name: 'files/cleanup-me',
            uri: 'https://generativelanguage.googleapis.com/v1beta/files/cleanup-me',
            state: 'ACTIVE',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes(':generateContent') && method === 'POST') {
      return new Response(JSON.stringify({ error: { message: 'Temporary overload' } }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/v1beta/files/cleanup-me') && method === 'DELETE') {
      deletedUrls.push(url);
      return new Response('', { status: 200 });
    }
    throw new Error(`Unexpected fetch call: ${method} ${url}`);
  });

  await withEnvAsync({ GEMINI_API_KEY: 'cleanup-secret' }, async () => {
    await assert.rejects(
      () =>
        transcribeWithGemini(Buffer.from('0123456789abcdef'), 'audio/mpeg', 'apel.mp3', {
          inlineMaxBytes: 8,
          pollIntervalMs: 0,
        }),
      /Temporary overload/
    );
  });

  assert.deepEqual(deletedUrls, [
    'https://generativelanguage.googleapis.com/v1beta/files/cleanup-me',
  ]);
});

test('transcribeWithGemini rejects non-HTTPS x-goog-upload-url before uploading bytes', async (t) => {
  const calls: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = toUrlString(input);
    calls.push(url);
    return new Response('', {
      status: 200,
      headers: { 'x-goog-upload-url': 'http://evil.example/upload' },
    });
  });

  await withEnvAsync({ GEMINI_API_KEY: 'https-check-key' }, async () => {
    await assert.rejects(
      () =>
        transcribeWithGemini(Buffer.from('0123456789abcdef'), 'audio/wav', 'apel.wav', {
          inlineMaxBytes: 8,
          pollIntervalMs: 0,
        }),
      /HTTPS/
    );
  });

  assert.deepEqual(calls, ['https://generativelanguage.googleapis.com/upload/v1beta/files']);
});

test('transcribeAudioWithFallback handles hybrid fallback, stale jobs, and gemini-only failures', async () => {
  await withSilentLoggerAsync(async () => {
    let whisperCalls = 0;
    const hybridFallback = await transcribeAudioWithFallback({
      mode: 'hybrid',
      sessionId: 'session-1',
      runGemini: async () => {
        throw new Error('Gemini timeout');
      },
      runWhisper: async () => {
        whisperCalls++;
        return 'Hasil fallback Whisper';
      },
      isJobStillActive: async () => true,
    });
    assert.deepEqual(hybridFallback, {
      text: 'Hasil fallback Whisper',
      engineUsed: 'whisper',
    });
    assert.equal(whisperCalls, 1);

    whisperCalls = 0;
    const staleSkipped = await transcribeAudioWithFallback({
      mode: 'hybrid',
      sessionId: 'session-2',
      runGemini: async () => {
        throw new Error('Gemini timeout');
      },
      runWhisper: async () => {
        whisperCalls++;
        return 'Seharusnya tidak dijalankan';
      },
      isJobStillActive: async () => false,
    });
    assert.equal(staleSkipped, null);
    assert.equal(whisperCalls, 0);

    whisperCalls = 0;
    await assert.rejects(
      () =>
        transcribeAudioWithFallback({
          mode: 'gemini',
          sessionId: 'session-3',
          runGemini: async () => {
            throw new Error('Gemini unavailable');
          },
          runWhisper: async () => {
            whisperCalls++;
            return 'Seharusnya tidak dipanggil';
          },
          isJobStillActive: async () => true,
        }),
      /Gemini unavailable/
    );
    assert.equal(whisperCalls, 0);
  });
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

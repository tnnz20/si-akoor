import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_ADMIN_PASSWORD, DEFAULT_USER_PASSWORD, resolveSeedPassword } from './seed-user';

const SEED_ENV_KEYS = ['NODE_ENV', 'ADMIN_PASSWORD', 'DEFAULT_USER_PASSWORD'] as const;

function withEnv(
  overrides: Partial<Record<(typeof SEED_ENV_KEYS)[number], string>>,
  fn: () => void
) {
  const backup: Record<string, string | undefined> = {};
  for (const key of SEED_ENV_KEYS) {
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
    for (const key of SEED_ENV_KEYS) {
      if (backup[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = backup[key];
      }
    }
  }
}

test('resolveSeedPassword accepts centralized compliant defaults and env overrides', () => {
  withEnv({ NODE_ENV: 'development' }, () => {
    assert.equal(resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD), 'Admin123!');
    assert.equal(resolveSeedPassword('DEFAULT_USER_PASSWORD', DEFAULT_USER_PASSWORD), 'Tapin2026!');
  });

  withEnv({ NODE_ENV: 'production', ADMIN_PASSWORD: 'StrongPassword!' }, () => {
    assert.equal(resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD), 'StrongPassword!');
  });
});

test('resolveSeedPassword rejects non-compliant env passwords before DB access', () => {
  const invalidValues = [
    { value: 'admin123', pattern: /huruf kapital/ },
    { value: 'Password12', pattern: /simbol/ },
    { value: 'Ab!1', pattern: /minimal 8/ },
    { value: 'alllower!12', pattern: /huruf kapital/ },
  ];

  for (const { value, pattern } of invalidValues) {
    withEnv({ NODE_ENV: 'development', ADMIN_PASSWORD: value }, () => {
      assert.throws(
        () => resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD),
        (err: unknown) => {
          assert.ok(err instanceof Error);
          assert.match(err.message, /ADMIN_PASSWORD tidak memenuhi kebijakan kata sandi/);
          assert.match(err.message, pattern);
          return true;
        }
      );
    });
  }
});

test('resolveSeedPassword requires explicit non-empty env password in production', () => {
  withEnv({ NODE_ENV: 'production' }, () => {
    assert.throws(
      () => resolveSeedPassword('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD),
      /ADMIN_PASSWORD must be explicitly set/
    );
  });

  withEnv({ NODE_ENV: 'production', DEFAULT_USER_PASSWORD: '   ' }, () => {
    assert.throws(
      () => resolveSeedPassword('DEFAULT_USER_PASSWORD', DEFAULT_USER_PASSWORD),
      /DEFAULT_USER_PASSWORD must be explicitly set/
    );
  });
});

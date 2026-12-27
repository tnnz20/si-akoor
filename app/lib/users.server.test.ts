import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getUniqueConstraintFieldError,
  isSlugUniqueConflict,
  resolveDefaultUserPassword,
  slugifyFullName,
} from './users.server';
import { escapeLikePattern, formatUnixTimestamp, stripIndonesianNameAffixes } from './utils';

test('stripIndonesianNameAffixes strips honorifics and academic degrees cleanly', () => {
  assert.equal(stripIndonesianNameAffixes('Drs. H. Noor Ifansyah, M.AP'), 'Noor Ifansyah');
  assert.equal(stripIndonesianNameAffixes('Hj. Siti Rahmah, S.Sos'), 'Siti Rahmah');
  assert.equal(stripIndonesianNameAffixes('Budi Santoso'), 'Budi Santoso');
});

test('slugifyFullName strips Indonesian honorifics and academic degrees cleanly', () => {
  assert.equal(slugifyFullName('Drs. H. Noor Ifansyah, M.AP'), 'noor-ifansyah');
  assert.equal(slugifyFullName('Hj. Siti Rahmah, S.Sos'), 'siti-rahmah');
  assert.equal(slugifyFullName('Muhammad Rizky Fadillah, S.STP'), 'muhammad-rizky-fadillah');
  assert.equal(slugifyFullName('   '), 'pengguna');
});

test('escapeLikePattern escapes backslash, percent, and underscore wildcards', () => {
  assert.equal(escapeLikePattern('100%_test\\name'), '100\\%\\_test\\\\name');
  assert.equal(escapeLikePattern('Rina Marlina'), 'Rina Marlina');
});

test('formatUnixTimestamp formats epoch ms in WITA and returns fallback for null', () => {
  assert.equal(formatUnixTimestamp(null), '-');
  assert.equal(formatUnixTimestamp(null, 'Belum pernah'), 'Belum pernah');
  const formatted = formatUnixTimestamp(Date.parse('2026-12-22T16:30:00.000Z'));
  assert.match(formatted, /23 Des 2026/);
  assert.match(formatted, /00[.:]30/);
});

test('isSlugUniqueConflict matches direct and wrapped PostgreSQL 23505 slug index errors', () => {
  assert.equal(
    isSlugUniqueConflict({ code: '23505', constraint_name: 'user_profiles_slug_active_idx' }),
    true
  );
  assert.equal(
    isSlugUniqueConflict({
      cause: { code: '23505', constraint: 'user_profiles_slug_active_idx' },
    }),
    true
  );
  assert.equal(
    isSlugUniqueConflict({ code: '23505', constraint_name: 'users_username_active_idx' }),
    false
  );
  assert.equal(
    isSlugUniqueConflict({ code: '23503', constraint_name: 'user_profiles_slug_active_idx' }),
    false
  );
  assert.equal(isSlugUniqueConflict(new Error('other error')), false);
});

test('getUniqueConstraintFieldError maps direct and wrapped PostgreSQL 23505 constraint errors', () => {
  assert.deepEqual(
    getUniqueConstraintFieldError({ code: '23505', constraint_name: 'users_username_active_idx' }),
    { field: 'username', message: 'Username sudah digunakan oleh pengguna lain.' }
  );

  assert.deepEqual(
    getUniqueConstraintFieldError({
      cause: { code: '23505', constraint: 'users_email_active_idx' },
    }),
    { field: 'email', message: 'Email dinas sudah digunakan oleh pengguna lain.' }
  );

  assert.deepEqual(
    getUniqueConstraintFieldError({
      cause: { code: '23505', constraint_name: 'user_profiles_nip_active_idx' },
    }),
    { field: 'nip', message: 'NIP sudah terdaftar pada pegawai lain.' }
  );

  assert.equal(
    getUniqueConstraintFieldError({ code: '23505', constraint_name: 'other_unique_idx' }),
    null
  );
  assert.equal(getUniqueConstraintFieldError({ code: '22P02' }), null);
  assert.equal(getUniqueConstraintFieldError(new Error('network error')), null);
  assert.equal(getUniqueConstraintFieldError(null), null);
});

test('resolveDefaultUserPassword preserves untrimmed env value, uses local fallback, and fails fast in production', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevPassword = process.env.DEFAULT_USER_PASSWORD;

  try {
    process.env.NODE_ENV = 'development';
    delete process.env.DEFAULT_USER_PASSWORD;
    assert.equal(resolveDefaultUserPassword(), 'Tapin2026!');

    process.env.DEFAULT_USER_PASSWORD = '  CustomPass#2026  ';
    assert.equal(resolveDefaultUserPassword(), '  CustomPass#2026  ');

    process.env.NODE_ENV = 'production';
    assert.equal(resolveDefaultUserPassword(), '  CustomPass#2026  ');

    process.env.DEFAULT_USER_PASSWORD = '   ';
    assert.throws(() => resolveDefaultUserPassword(), /DEFAULT_USER_PASSWORD/);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevPassword === undefined) delete process.env.DEFAULT_USER_PASSWORD;
    else process.env.DEFAULT_USER_PASSWORD = prevPassword;
  }
});

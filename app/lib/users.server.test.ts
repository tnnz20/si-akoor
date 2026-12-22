import assert from 'node:assert/strict';
import { test } from 'node:test';

import { escapeLikePattern, resolveDefaultUserPassword, slugifyFullName } from './users.server';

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

test('resolveDefaultUserPassword reads env, uses local fallback, and fails fast in production', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevPassword = process.env.DEFAULT_USER_PASSWORD;

  try {
    process.env.NODE_ENV = 'development';
    delete process.env.DEFAULT_USER_PASSWORD;
    assert.equal(resolveDefaultUserPassword(), 'Tapin2026!');

    process.env.DEFAULT_USER_PASSWORD = '  CustomPass#2026  ';
    assert.equal(resolveDefaultUserPassword(), 'CustomPass#2026');

    process.env.NODE_ENV = 'production';
    assert.equal(resolveDefaultUserPassword(), 'CustomPass#2026');

    process.env.DEFAULT_USER_PASSWORD = '   ';
    assert.throws(() => resolveDefaultUserPassword(), /DEFAULT_USER_PASSWORD/);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevPassword === undefined) delete process.env.DEFAULT_USER_PASSWORD;
    else process.env.DEFAULT_USER_PASSWORD = prevPassword;
  }
});

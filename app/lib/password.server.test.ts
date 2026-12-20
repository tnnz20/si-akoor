import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hashPassword, verifyPassword } from './password.server';

test('hashPassword produces unique salted scrypt hashes', async () => {
  const hashA = await hashPassword('Tapin2026!');
  const hashB = await hashPassword('Tapin2026!');

  assert.notEqual(hashA, hashB);
  assert.match(hashA, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.match(hashB, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
});

test('verifyPassword accepts valid password and rejects wrong password', async () => {
  const stored = await hashPassword('Tapin2026!');

  assert.equal(await verifyPassword('Tapin2026!', stored), true);
  assert.equal(await verifyPassword('WrongPass!', stored), false);
});

test('verifyPassword safely rejects malformed and non-hex stored hashes', async () => {
  const valid = await hashPassword('Tapin2026!');

  assert.equal(await verifyPassword('Tapin2026!', ''), false);
  assert.equal(await verifyPassword('Tapin2026!', 'no-delimiter'), false);
  assert.equal(await verifyPassword('Tapin2026!', 'abcd:1234'), false);
  assert.equal(await verifyPassword('Tapin2026!', 'abcd:1234:extra'), false);
  assert.equal(await verifyPassword('Tapin2026!', `${valid}zzzz`), false);
  assert.equal(await verifyPassword('Tapin2026!', `${valid}00`), false);
  assert.equal(await verifyPassword('Tapin2026!', valid.toUpperCase()), false);
  assert.equal(await verifyPassword('Tapin2026!', `${'g'.repeat(32)}:${'a'.repeat(128)}`), false);
  assert.equal(await verifyPassword('Tapin2026!', `${'a'.repeat(32)}:${'g'.repeat(128)}`), false);
});

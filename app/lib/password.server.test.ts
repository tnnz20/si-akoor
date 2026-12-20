import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hashPassword, verifyPassword } from './password.server';

test('hashPassword produces unique salted scrypt hashes', () => {
  const hashA = hashPassword('Tapin2026!');
  const hashB = hashPassword('Tapin2026!');

  assert.notEqual(hashA, hashB);
  assert.match(hashA, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.match(hashB, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
});

test('verifyPassword accepts valid password and rejects wrong password', () => {
  const stored = hashPassword('Tapin2026!');

  assert.equal(verifyPassword('Tapin2026!', stored), true);
  assert.equal(verifyPassword('WrongPass!', stored), false);
});

test('verifyPassword safely rejects malformed stored hashes', () => {
  assert.equal(verifyPassword('Tapin2026!', ''), false);
  assert.equal(verifyPassword('Tapin2026!', 'no-delimiter'), false);
  assert.equal(verifyPassword('Tapin2026!', 'abcd:1234'), false);
  assert.equal(verifyPassword('Tapin2026!', 'abcd:1234:extra'), false);
});

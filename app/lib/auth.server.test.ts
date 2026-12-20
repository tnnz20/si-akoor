import { extractLoginFieldErrors, loginSchema } from '@/schema/auth';
import { SignJWT } from 'jose';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type AuthUserPayload,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from './auth.server';
import { getInitials } from './utils';

const SAMPLE_USER: AuthUserPayload = {
  id: '57bfa9be-882d-43e4-a272-7b89d7e8148b',
  username: 'budi.santoso',
  email: null,
  role: 'employee',
  fullName: 'Budi Santoso',
  slug: 'budi-santoso',
  nip: null,
  employeeType: 'non_asn',
  department: 'general_affairs',
  position: 'Operational Support Staff',
  avatarUrl: null,
};

test('signAccessToken and verifyAccessToken roundtrip preserves claims including nulls', async () => {
  const token = await signAccessToken(SAMPLE_USER);
  const verified = await verifyAccessToken(token);

  assert.deepEqual(verified, SAMPLE_USER);
});

test('signRefreshToken and verifyRefreshToken preserve remember flag', async () => {
  const sessionToken = await signRefreshToken(SAMPLE_USER.id, false);
  const rememberToken = await signRefreshToken(SAMPLE_USER.id, true);

  assert.deepEqual(await verifyRefreshToken(sessionToken), {
    userId: SAMPLE_USER.id,
    remember: false,
  });
  assert.deepEqual(await verifyRefreshToken(rememberToken), {
    userId: SAMPLE_USER.id,
    remember: true,
  });
});

test('verifyAccessToken and verifyRefreshToken reject token-type confusion and invalid signatures', async () => {
  const accessToken = await signAccessToken(SAMPLE_USER);
  const refreshToken = await signRefreshToken(SAMPLE_USER.id, true);

  assert.equal(await verifyAccessToken(refreshToken), null);
  assert.equal(await verifyRefreshToken(accessToken), null);
  assert.equal(await verifyAccessToken(`${accessToken}tampered`), null);
  assert.equal(await verifyRefreshToken(`${refreshToken}tampered`), null);

  const wrongSecretToken = await new SignJWT({
    tokenType: 'access',
    username: SAMPLE_USER.username,
    role: SAMPLE_USER.role,
    fullName: SAMPLE_USER.fullName,
    slug: SAMPLE_USER.slug,
    employeeType: SAMPLE_USER.employeeType,
    department: SAMPLE_USER.department,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(SAMPLE_USER.id)
    .setIssuer('urn:siakoor:issuer')
    .setAudience('urn:siakoor:audience')
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode('completely-different-secret-key-at-least-32-chars'));

  assert.equal(await verifyAccessToken(wrongSecretToken), null);
});

test('loginSchema validates NIP/username login input and extracts field errors', () => {
  const valid = loginSchema.safeParse({
    identifier: '  199308152016091002  ',
    password: 'secret-password',
    rememberMe: 'true',
    redirectTo: '/dashboard/survey',
  });

  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.identifier, '199308152016091002');
    assert.equal(valid.data.rememberMe, true);
  }

  const invalid = loginSchema.safeParse({
    identifier: '   ',
    password: '',
    rememberMe: 'false',
  });

  assert.equal(invalid.success, false);
  if (!invalid.success) {
    assert.deepEqual(extractLoginFieldErrors(invalid.error), {
      identifier: 'NIP atau username wajib diisi.',
      password: 'Kata sandi wajib diisi.',
    });
  }

  const tooLong = loginSchema.safeParse({
    identifier: 'a'.repeat(101),
    password: 'p'.repeat(101),
  });
  assert.equal(tooLong.success, false);
});

test('verifyAccessToken and verifyRefreshToken fail fast when production JWT_SECRET is invalid', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;

  try {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = '';

    await assert.rejects(() => verifyAccessToken('invalid.token.value'), /FATAL: JWT_SECRET/);
    await assert.rejects(() => verifyRefreshToken('invalid.token.value'), /FATAL: JWT_SECRET/);

    process.env.JWT_SECRET = 'too-short-secret';
    await assert.rejects(() => verifyAccessToken('invalid.token.value'), /at least 32 characters/);
    await assert.rejects(() => verifyRefreshToken('invalid.token.value'), /at least 32 characters/);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});

test('getInitials strips Indonesian honorifics and academic degrees', () => {
  assert.equal(getInitials('Drs. H. Noor Ifansyah, M.AP'), 'NI');
  assert.equal(getInitials('Hj. Siti Rahmah, S.Sos'), 'SR');
  assert.equal(getInitials('Administrator Si-Akoor'), 'AS');
  assert.equal(getInitials('Budi'), 'BU');
});

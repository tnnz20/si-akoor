import { extractLoginFieldErrors, loginSchema } from '@/schema/auth';
import { SignJWT } from 'jose';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AuthUserPayload } from '@/types/auth';

import {
  DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
  DEFAULT_REFRESH_TOKEN_REMEMBER_TTL_SECONDS,
  DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
  MAX_JWT_TTL_SECONDS,
  getAccessTokenTtlSeconds,
  getRefreshTokenTtlSeconds,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from './auth.server';
import { getInitials } from './utils';

const SAMPLE_SESSION_ID = 'f1e2d3c4-b5a6-4789-8012-3456789abcde';
const SAMPLE_USER: AuthUserPayload = {
  id: '57bfa9be-882d-43e4-a272-7b89d7e8148b',
  sid: SAMPLE_SESSION_ID,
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

test('signAccessToken and verifyAccessToken roundtrip preserves claims including sid and nulls', async () => {
  const token = await signAccessToken(SAMPLE_USER);
  const verified = await verifyAccessToken(token);

  assert.deepEqual(verified, SAMPLE_USER);
});

test('signRefreshToken and verifyRefreshToken preserve userId, sessionId, and unique jti without remember claim', async () => {
  const sessionTokenA = await signRefreshToken(SAMPLE_USER.id, SAMPLE_SESSION_ID, false);
  const sessionTokenB = await signRefreshToken(SAMPLE_USER.id, SAMPLE_SESSION_ID, false);
  const rememberToken = await signRefreshToken(SAMPLE_USER.id, SAMPLE_SESSION_ID, true);

  assert.notEqual(sessionTokenA, sessionTokenB);
  assert.deepEqual(await verifyRefreshToken(sessionTokenA), {
    userId: SAMPLE_USER.id,
    sessionId: SAMPLE_SESSION_ID,
  });
  assert.deepEqual(await verifyRefreshToken(rememberToken), {
    userId: SAMPLE_USER.id,
    sessionId: SAMPLE_SESSION_ID,
  });

  const payloadSegment = rememberToken.split('.')[1];
  const decodedPayload = JSON.parse(Buffer.from(payloadSegment, 'base64url').toString('utf8'));
  assert.equal('remember' in decodedPayload, false);
});

test('verifyAccessToken and verifyRefreshToken reject token-type confusion, missing sid, and invalid signatures', async () => {
  const accessToken = await signAccessToken(SAMPLE_USER);
  const refreshToken = await signRefreshToken(SAMPLE_USER.id, SAMPLE_SESSION_ID, true);

  assert.equal(await verifyAccessToken(refreshToken), null);
  assert.equal(await verifyRefreshToken(accessToken), null);
  assert.equal(await verifyAccessToken(`${accessToken}tampered`), null);
  assert.equal(await verifyRefreshToken(`${refreshToken}tampered`), null);

  const devSecret = new TextEncoder().encode('si-akoor-dev-jwt-secret-key-min-32-chars-2026');
  const accessWithoutSid = await new SignJWT({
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
    .sign(devSecret);
  assert.equal(await verifyAccessToken(accessWithoutSid), null);

  const refreshWithoutSid = await new SignJWT({ tokenType: 'refresh', remember: false })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(SAMPLE_USER.id)
    .setIssuer('urn:siakoor:issuer')
    .setAudience('urn:siakoor:audience')
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(devSecret);
  assert.equal(await verifyRefreshToken(refreshWithoutSid), null);

  const wrongSecretToken = await new SignJWT({
    tokenType: 'access',
    sid: SAMPLE_SESSION_ID,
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

test('JWT TTL helpers read env defaults, custom seconds, and reject invalid values', () => {
  const prevAccess = process.env.JWT_ACCESS_TTL_SECONDS;
  const prevRefresh = process.env.JWT_REFRESH_TTL_SECONDS;
  const prevRemember = process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;

  try {
    delete process.env.JWT_ACCESS_TTL_SECONDS;
    delete process.env.JWT_REFRESH_TTL_SECONDS;
    delete process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;

    assert.equal(getAccessTokenTtlSeconds(), DEFAULT_ACCESS_TOKEN_TTL_SECONDS);
    assert.equal(getRefreshTokenTtlSeconds(false), DEFAULT_REFRESH_TOKEN_TTL_SECONDS);
    assert.equal(getRefreshTokenTtlSeconds(true), DEFAULT_REFRESH_TOKEN_REMEMBER_TTL_SECONDS);

    process.env.JWT_ACCESS_TTL_SECONDS = '   ';
    assert.equal(getAccessTokenTtlSeconds(), DEFAULT_ACCESS_TOKEN_TTL_SECONDS);

    process.env.JWT_ACCESS_TTL_SECONDS = '300';
    process.env.JWT_REFRESH_TTL_SECONDS = '3600';
    process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = '604800';
    assert.equal(getAccessTokenTtlSeconds(), 300);
    assert.equal(getRefreshTokenTtlSeconds(false), 3600);
    assert.equal(getRefreshTokenTtlSeconds(true), 604800);

    for (const bad of ['0', '-5', '15m', 'abc']) {
      process.env.JWT_ACCESS_TTL_SECONDS = bad;
      assert.throws(() => getAccessTokenTtlSeconds(), /JWT_ACCESS_TTL_SECONDS/);
    }

    process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = String(MAX_JWT_TTL_SECONDS);
    assert.equal(getRefreshTokenTtlSeconds(true), MAX_JWT_TTL_SECONDS);

    for (const overflow of [String(MAX_JWT_TTL_SECONDS + 1), String(Number.MAX_SAFE_INTEGER)]) {
      process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = overflow;
      assert.throws(
        () => getRefreshTokenTtlSeconds(true),
        /JWT_REFRESH_REMEMBER_TTL_SECONDS must be between 1 and 31536000/
      );
    }
  } finally {
    if (prevAccess === undefined) delete process.env.JWT_ACCESS_TTL_SECONDS;
    else process.env.JWT_ACCESS_TTL_SECONDS = prevAccess;
    if (prevRefresh === undefined) delete process.env.JWT_REFRESH_TTL_SECONDS;
    else process.env.JWT_REFRESH_TTL_SECONDS = prevRefresh;
    if (prevRemember === undefined) delete process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;
    else process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = prevRemember;
  }
});

test('loginSchema validates NIP/username login input and password complexity', () => {
  const valid = loginSchema.safeParse({
    identifier: '  199308152016091002  ',
    password: 'SecretPass1!',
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

  const tooShort = loginSchema.safeParse({ identifier: 'admin', password: 'Ab!1234' });
  assert.equal(tooShort.success, false);
  if (!tooShort.success) {
    assert.match(extractLoginFieldErrors(tooShort.error).password ?? '', /minimal 8/);
  }

  const noUppercase = loginSchema.safeParse({ identifier: 'admin', password: 'secretpass1!' });
  assert.equal(noUppercase.success, false);
  if (!noUppercase.success) {
    assert.match(extractLoginFieldErrors(noUppercase.error).password ?? '', /huruf kapital/);
  }

  const noSymbol = loginSchema.safeParse({ identifier: 'admin', password: 'SecretPass12' });
  assert.equal(noSymbol.success, false);
  if (!noSymbol.success) {
    assert.match(extractLoginFieldErrors(noSymbol.error).password ?? '', /simbol/);
  }

  const whitespaceOnlySymbol = loginSchema.safeParse({
    identifier: 'admin',
    password: 'Secret Pass12',
  });
  assert.equal(whitespaceOnlySymbol.success, false);
  if (!whitespaceOnlySymbol.success) {
    assert.match(extractLoginFieldErrors(whitespaceOnlySymbol.error).password ?? '', /simbol/);
  }

  const tooLong = loginSchema.safeParse({
    identifier: 'a'.repeat(101),
    password: `A!${'x'.repeat(71)}`,
  });
  assert.equal(tooLong.success, false);
  if (!tooLong.success) {
    assert.match(extractLoginFieldErrors(tooLong.error).password ?? '', /maksimal 72/);
  }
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

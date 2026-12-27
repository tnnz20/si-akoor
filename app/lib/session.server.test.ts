import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifyAccessToken } from './auth.server';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  buildLoginRedirectTarget,
  clearAuthCookies,
  createAccessTokenCookie,
  createAuthCookies,
  createSingleFlight,
  extractClientMetadata,
  hashRefreshToken,
  parseCookies,
  sanitizeRedirectTo,
  serializeCookie,
} from './session.server';

test('hashRefreshToken returns deterministic 64-char SHA-256 hex digests', () => {
  const digestA1 = hashRefreshToken('token-alpha');
  const digestA2 = hashRefreshToken('token-alpha');
  const digestB = hashRefreshToken('token-beta');

  assert.equal(digestA1, digestA2);
  assert.notEqual(digestA1, digestB);
  assert.match(digestA1, /^[0-9a-f]{64}$/);
  assert.match(digestB, /^[0-9a-f]{64}$/);
});

test('extractClientMetadata ignores CF-Connecting-IP, prefers X-Forwarded-For then X-Real-IP, and caps User-Agent', () => {
  const longUa = 'A'.repeat(700);
  const cfReq = new Request('http://localhost:5173/auth/login', {
    headers: {
      'User-Agent': longUa,
      'CF-Connecting-IP': '198.51.100.5',
      'X-Forwarded-For': '203.0.113.10, 10.0.0.1',
      'X-Real-IP': '192.0.2.8',
    },
  });
  const cfMeta = extractClientMetadata(cfReq);
  assert.equal(cfMeta.ipAddress, '203.0.113.10');
  assert.equal(cfMeta.userAgent?.length, 512);

  const cfOnlyReq = new Request('http://localhost:5173/auth/login', {
    headers: {
      'CF-Connecting-IP': '198.51.100.5',
    },
  });
  assert.equal(extractClientMetadata(cfOnlyReq).ipAddress, null);

  const xffReq = new Request('http://localhost:5173/auth/login', {
    headers: {
      'X-Forwarded-For': '203.0.113.10, 10.0.0.1',
      'X-Real-IP': '192.0.2.8',
    },
  });
  assert.equal(extractClientMetadata(xffReq).ipAddress, '203.0.113.10');

  const realIpReq = new Request('http://localhost:5173/auth/login', {
    headers: { 'X-Real-IP': '192.0.2.8' },
  });
  assert.equal(extractClientMetadata(realIpReq).ipAddress, '192.0.2.8');

  const emptyReq = new Request('http://localhost:5173/auth/login');
  assert.deepEqual(extractClientMetadata(emptyReq), { userAgent: null, ipAddress: null });
});

test('createSingleFlight coalesces concurrent same-key calls, isolates keys, and cleans up after settle', async () => {
  const coalesce = createSingleFlight<string>();
  const counts = new Map<string, number>();

  let resolveA!: (value: string) => void;
  const gateA = new Promise<string>((resolve) => {
    resolveA = resolve;
  });

  const runKey = (key: string, fn: () => Promise<string>) => {
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return fn();
  };

  // Same key concurrently: fn invoked once, both callers get the same result.
  const firstA = coalesce('key-a', () => runKey('key-a', () => gateA));
  const secondA = coalesce('key-a', () => runKey('key-a', () => Promise.resolve('should-not-run')));

  // Different key runs independently in parallel without waiting for key-a.
  const parallelB = await coalesce('key-b', () => runKey('key-b', () => Promise.resolve('val-b')));
  assert.equal(parallelB, 'val-b');

  resolveA('val-a-1');
  assert.deepEqual(await Promise.all([firstA, secondA]), ['val-a-1', 'val-a-1']);
  assert.equal(counts.get('key-a'), 1);
  assert.equal(counts.get('key-b'), 1);

  // Sequential call after completion runs fresh (map entry cleaned up on resolve).
  const thirdA = await coalesce('key-a', () => runKey('key-a', () => Promise.resolve('val-a-2')));
  assert.equal(thirdA, 'val-a-2');
  assert.equal(counts.get('key-a'), 2);

  // Rejected async error cleans up the key for retry.
  await assert.rejects(
    () =>
      coalesce('key-err', () =>
        runKey('key-err', () => Promise.reject(new Error('transient db failure')))
      ),
    /transient db failure/
  );
  const retryAsync = await coalesce('key-err', () =>
    runKey('key-err', () => Promise.resolve('recovered-async'))
  );
  assert.equal(retryAsync, 'recovered-async');
  assert.equal(counts.get('key-err'), 2);

  // Synchronous throw inside fn is caught and cleans up the key for retry.
  await assert.rejects(
    () =>
      coalesce('key-sync', () => {
        counts.set('key-sync', (counts.get('key-sync') ?? 0) + 1);
        throw new Error('sync boom');
      }),
    /sync boom/
  );
  const retrySync = await coalesce('key-sync', () =>
    runKey('key-sync', () => Promise.resolve('recovered-sync'))
  );
  assert.equal(retrySync, 'recovered-sync');
  assert.equal(counts.get('key-sync'), 2);
});

test('serializeCookie sets security flags and handles session vs persistent cookies', () => {
  const persistent = serializeCookie('test_cookie', 'val ue', {
    maxAge: 600,
    secure: true,
  });
  assert.match(persistent, /^test_cookie=val%20ue;/);
  assert.match(persistent, /Max-Age=600/);
  assert.match(persistent, /Expires=/);
  assert.match(persistent, /Path=\//);
  assert.match(persistent, /HttpOnly/);
  assert.match(persistent, /Secure/);
  assert.match(persistent, /SameSite=Lax/);

  const session = serializeCookie('session_cookie', 'abc', { secure: false });
  assert.doesNotMatch(session, /Max-Age=/);
  assert.doesNotMatch(session, /Expires=/);
  assert.doesNotMatch(session, /Secure/);
  assert.match(session, /HttpOnly/);
});

test('parseCookies decodes valid values, uses null prototype, and survives malformed percent-encoding', () => {
  const request = new Request('http://localhost:5173/dashboard', {
    headers: {
      Cookie: `${ACCESS_COOKIE_NAME}=abc%20123; broken=%E0%A4%A; constructor=evil; empty=`,
    },
  });

  const cookies = parseCookies(request);
  assert.equal(Object.getPrototypeOf(cookies), null);
  assert.equal(cookies[ACCESS_COOKIE_NAME], 'abc 123');
  assert.equal(cookies.broken, '%E0%A4%A');
  assert.equal(cookies.constructor, 'evil');
  assert.equal(cookies.empty, '');
});

test('createAuthCookies and clearAuthCookies respect env TTL overrides', () => {
  const prevAccess = process.env.JWT_ACCESS_TTL_SECONDS;
  const prevRemember = process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;

  try {
    delete process.env.JWT_ACCESS_TTL_SECONDS;
    delete process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;

    const sessionHeaders = createAuthCookies(
      { accessToken: 'acc', refreshToken: 'ref' },
      { remember: false }
    );
    const sessionSetCookies = sessionHeaders.getSetCookie();
    assert.equal(sessionSetCookies.length, 2);
    assert.match(sessionSetCookies[0], new RegExp(`^${ACCESS_COOKIE_NAME}=acc;`));
    assert.match(sessionSetCookies[0], /Max-Age=900/);
    assert.match(sessionSetCookies[1], new RegExp(`^${REFRESH_COOKIE_NAME}=ref;`));
    assert.doesNotMatch(sessionSetCookies[1], /Max-Age=/);

    const rememberHeaders = createAuthCookies(
      { accessToken: 'acc', refreshToken: 'ref' },
      { remember: true }
    );
    assert.match(rememberHeaders.getSetCookie()[1], /Max-Age=2592000/);

    process.env.JWT_ACCESS_TTL_SECONDS = '300';
    process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = '604800';
    const customHeaders = createAuthCookies(
      { accessToken: 'acc', refreshToken: 'ref' },
      { remember: true }
    ).getSetCookie();
    assert.match(customHeaders[0], /Max-Age=300/);
    assert.match(customHeaders[1], /Max-Age=604800/);

    const cleared = clearAuthCookies().getSetCookie();
    assert.equal(cleared.length, 2);
    for (const cookie of cleared) {
      assert.match(cookie, /Max-Age=0/);
    }
  } finally {
    if (prevAccess === undefined) delete process.env.JWT_ACCESS_TTL_SECONDS;
    else process.env.JWT_ACCESS_TTL_SECONDS = prevAccess;
    if (prevRemember === undefined) delete process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS;
    else process.env.JWT_REFRESH_REMEMBER_TTL_SECONDS = prevRemember;
  }
});

test('sanitizeRedirectTo blocks open redirects and auth loops while keeping internal paths', () => {
  assert.equal(sanitizeRedirectTo('/dashboard/survey?tab=1'), '/dashboard/survey?tab=1');
  assert.equal(sanitizeRedirectTo('/dashboard/apel'), '/dashboard/apel');
  assert.equal(sanitizeRedirectTo('//evil.com'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/\\evil.com'), '/dashboard');
  assert.equal(sanitizeRedirectTo('https://evil.com/phish'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/auth/login'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/auth/login/'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/AUTH/LOGIN'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/auth/login.data'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/auth/logout/'), '/dashboard');
  assert.equal(sanitizeRedirectTo('/auth/logout?next=/'), '/dashboard');
  assert.equal(sanitizeRedirectTo(null), '/dashboard');
});

test('buildLoginRedirectTarget strips Single Fetch .data suffixes and _routes params', () => {
  assert.equal(buildLoginRedirectTarget('http://localhost:5173/dashboard.data'), '/dashboard');
  assert.equal(
    buildLoginRedirectTarget('http://localhost:5173/dashboard/apel.data?foo=1&_routes=root'),
    '/dashboard/apel?foo=1'
  );
  assert.equal(buildLoginRedirectTarget('http://localhost:5173/_root.data'), '/');
  assert.equal(
    buildLoginRedirectTarget('http://localhost:5173/auth/login.data?redirectTo=%2Fdashboard'),
    '/dashboard'
  );
});

test('createAccessTokenCookie issues a valid access token cookie carrying updated profile claims', async () => {
  const headers = await createAccessTokenCookie({
    id: '11111111-1111-4111-8111-111111111111',
    sid: '22222222-2222-4222-8222-222222222222',
    username: 'updated.admin',
    email: 'updated@tapinkab.go.id',
    role: 'admin',
    fullName: 'Administrator Updated',
    slug: 'administrator-si-akoor',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: 'general_affairs',
    position: 'Sekretaris DPRD',
    avatarUrl: null,
  });

  const setCookies = headers.getSetCookie();
  assert.equal(setCookies.length, 1);
  assert.match(setCookies[0], new RegExp(`^${ACCESS_COOKIE_NAME}=`));
  assert.match(setCookies[0], /HttpOnly/);
  assert.match(setCookies[0], /Max-Age=/);

  const rawCookie = setCookies[0].split(';', 1)[0];
  const parsed = parseCookies(
    new Request('http://localhost:5173/settings/profile', {
      headers: { Cookie: rawCookie },
    })
  );
  const verified = await verifyAccessToken(parsed[ACCESS_COOKIE_NAME]);
  assert.deepEqual(verified, {
    id: '11111111-1111-4111-8111-111111111111',
    sid: '22222222-2222-4222-8222-222222222222',
    username: 'updated.admin',
    email: 'updated@tapinkab.go.id',
    role: 'admin',
    fullName: 'Administrator Updated',
    slug: 'administrator-si-akoor',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: 'general_affairs',
    position: 'Sekretaris DPRD',
    avatarUrl: null,
  });
});

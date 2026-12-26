import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifyAccessToken } from '@/lib/auth.server';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  createAccessTokenCookie,
  createAuthCookies,
  parseCookies,
} from '@/lib/session.server';

import { appendSetCookies } from './auth.server';

test('appendSetCookies appends rotated access and refresh cookies when route sets none', () => {
  const target = new Response('ok', { status: 200 });
  const rotated = createAuthCookies(
    { accessToken: 'rotated-access', refreshToken: 'rotated-refresh' },
    { remember: false }
  );

  const result = appendSetCookies(target, rotated);
  const cookies = result.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], new RegExp(`^${ACCESS_COOKIE_NAME}=rotated-access;`));
  assert.match(cookies[1], new RegExp(`^${REFRESH_COOKIE_NAME}=rotated-refresh;`));
});

test('appendSetCookies preserves clearAuthCookies on password-change and deactivation redirects', () => {
  const target = new Response(null, {
    status: 302,
    headers: clearAuthCookies(),
  });
  target.headers.set('Location', '/auth/login?notice=password-changed');

  const rotated = createAuthCookies(
    { accessToken: 'stale-live-access', refreshToken: 'stale-live-refresh' },
    { remember: true }
  );

  const result = appendSetCookies(target, rotated);
  const cookies = result.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], new RegExp(`^${ACCESS_COOKIE_NAME}=;`));
  assert.match(cookies[0], /Max-Age=0/);
  assert.match(cookies[1], new RegExp(`^${REFRESH_COOKIE_NAME}=;`));
  assert.match(cookies[1], /Max-Age=0/);
});

test('appendSetCookies preserves updated access token on profile edit while appending rotated refresh token', async () => {
  const freshAccessHeaders = await createAccessTokenCookie({
    id: '11111111-1111-4111-8111-111111111111',
    sid: '22222222-2222-4222-8222-222222222222',
    username: 'updated.name',
    email: 'updated@tapinkab.go.id',
    role: 'employee',
    fullName: 'Nama Baru',
    slug: 'nama-lama',
    nip: null,
    employeeType: 'non_asn',
    department: 'general_affairs',
    position: 'Staff',
    avatarUrl: null,
  });

  const target = new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: freshAccessHeaders,
  });

  const rotated = createAuthCookies(
    { accessToken: 'stale-rotated-access', refreshToken: 'new-rotated-refresh' },
    { remember: false }
  );

  const result = appendSetCookies(target, rotated);
  const cookies = result.headers.getSetCookie();
  assert.equal(cookies.length, 2);

  const parsed = parseCookies(
    new Request('http://localhost:5173/settings/profile', {
      headers: {
        Cookie: cookies.map((cookie) => cookie.split(';', 1)[0]).join('; '),
      },
    })
  );

  const verified = await verifyAccessToken(parsed[ACCESS_COOKIE_NAME]);
  assert.equal(verified?.fullName, 'Nama Baru');
  assert.equal(verified?.email, 'updated@tapinkab.go.id');
  assert.equal(parsed[REFRESH_COOKIE_NAME], 'new-rotated-refresh');
});

test('appendSetCookies handles immutable Response.redirect headers cleanly', () => {
  const immutableRedirect = Response.redirect('http://localhost:5173/dashboard', 302);
  const rotated = createAuthCookies(
    { accessToken: 'acc-immutable', refreshToken: 'ref-immutable' },
    { remember: false }
  );

  const cloned = appendSetCookies(immutableRedirect, rotated);
  assert.equal(cloned.status, 302);
  assert.equal(cloned.headers.get('Location'), 'http://localhost:5173/dashboard');
  const clonedCookies = cloned.headers.getSetCookie();
  assert.equal(clonedCookies.length, 2);
  assert.match(clonedCookies[0], new RegExp(`^${ACCESS_COOKIE_NAME}=acc-immutable;`));
  assert.match(clonedCookies[1], new RegExp(`^${REFRESH_COOKIE_NAME}=ref-immutable;`));

  const clearedRedirect = new Response(null, {
    status: 302,
    headers: clearAuthCookies(),
  });
  clearedRedirect.headers.set('Location', '/auth/login');
  const preserved = appendSetCookies(clearedRedirect, rotated);
  const preservedCookies = preserved.headers.getSetCookie();
  assert.equal(preservedCookies.length, 2);
  for (const cookie of preservedCookies) {
    assert.match(cookie, /Max-Age=0/);
  }
});

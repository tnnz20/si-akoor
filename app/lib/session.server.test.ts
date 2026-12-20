import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  buildLoginRedirectTarget,
  clearAuthCookies,
  createAuthCookies,
  parseCookies,
  sanitizeRedirectTo,
  serializeCookie,
} from './session.server';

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

test('createAuthCookies and clearAuthCookies configure both auth cookies', () => {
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

  const cleared = clearAuthCookies().getSetCookie();
  assert.equal(cleared.length, 2);
  for (const cookie of cleared) {
    assert.match(cookie, /Max-Age=0/);
  }
});

test('sanitizeRedirectTo blocks open redirects and auth loops while keeping internal paths', () => {
  assert.equal(sanitizeRedirectTo('/dashboard/survey?tab=1'), '/dashboard/survey?tab=1');
  assert.equal(sanitizeRedirectTo('/dashboard/admin/apel'), '/dashboard/admin/apel');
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
    buildLoginRedirectTarget('http://localhost:5173/dashboard/admin/apel.data?foo=1&_routes=root'),
    '/dashboard/admin/apel?foo=1'
  );
  assert.equal(buildLoginRedirectTarget('http://localhost:5173/_root.data'), '/');
  assert.equal(
    buildLoginRedirectTarget('http://localhost:5173/auth/login.data?redirectTo=%2Fdashboard'),
    '/dashboard'
  );
});

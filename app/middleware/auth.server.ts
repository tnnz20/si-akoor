import type { UserRole } from '@/db/schema/schema';
import { type MiddlewareFunction, createContext, redirect } from 'react-router';

import { buildLoginRedirectTarget, clearAuthCookies, getAuthUser } from '@/lib/session.server';

import type { AuthUserPayload } from '@/types/auth';

import { getDefaultDashboardPath } from '@/constants/navigation';

export const authUserContext = createContext<AuthUserPayload>();

function getCookieName(setCookieHeader: string): string | null {
  const name = setCookieHeader.split('=', 1)[0]?.trim();
  return name && name.length > 0 ? name : null;
}

/**
 * Appends Set-Cookie headers from source onto target without overwriting any
 * cookie name already explicitly set by the route response (e.g. clearAuthCookies
 * or createAccessTokenCookie).
 */
export function appendSetCookies(target: Response, source: Headers): Response {
  const sourceCookies = source.getSetCookie();
  if (sourceCookies.length === 0) return target;

  const existingNames = new Set<string>();
  for (const cookie of target.headers.getSetCookie()) {
    const name = getCookieName(cookie);
    if (name) {
      existingNames.add(name);
    }
  }

  const cookiesToAppend = sourceCookies.filter((cookie) => {
    const name = getCookieName(cookie);
    return !name || !existingNames.has(name);
  });
  if (cookiesToAppend.length === 0) return target;

  try {
    for (const cookie of cookiesToAppend) {
      target.headers.append('Set-Cookie', cookie);
    }
    return target;
  } catch {
    const headers = new Headers(target.headers);
    for (const cookie of cookiesToAppend) {
      headers.append('Set-Cookie', cookie);
    }
    return new Response(target.body, {
      status: target.status,
      statusText: target.statusText,
      headers,
    });
  }
}

/**
 * React Router v8 server middleware guarding protected routes and rotating expired access tokens.
 */
export const authMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const authResult = await getAuthUser(request);

  if (!authResult) {
    const redirectTo = buildLoginRedirectTarget(request.url);
    throw redirect(`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`, {
      headers: clearAuthCookies(),
    });
  }

  context.set(authUserContext, authResult.user);
  const response = await next();

  if (authResult.headers) {
    return appendSetCookies(response, authResult.headers);
  }

  return response;
};

/**
 * Route-level RBAC middleware factory. Must run inside a layout protected by authMiddleware.
 */
export function requireRoleMiddleware(
  allowedRoles: readonly UserRole[]
): MiddlewareFunction<Response> {
  return async ({ context }, next) => {
    const user = context.get(authUserContext);

    if (!allowedRoles.includes(user.role)) {
      throw redirect(getDefaultDashboardPath(user.role));
    }

    return next();
  };
}

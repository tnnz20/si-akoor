import type { UserRole } from '@/db/schema/schema';
import { type MiddlewareFunction, createContext, redirect } from 'react-router';

import type { AuthUserPayload } from '@/lib/auth.server';
import { buildLoginRedirectTarget, clearAuthCookies, getAuthUser } from '@/lib/session.server';

import { getDefaultDashboardPath } from '@/constants/navigation';

export const authUserContext = createContext<AuthUserPayload>();

function appendSetCookies(target: Response, source: Headers): Response {
  const cookies = source.getSetCookie();
  if (cookies.length === 0) return target;

  try {
    for (const cookie of cookies) {
      target.headers.append('Set-Cookie', cookie);
    }
    return target;
  } catch {
    const headers = new Headers(target.headers);
    for (const cookie of cookies) {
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

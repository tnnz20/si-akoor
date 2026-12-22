import { redirect } from 'react-router';

import { clearAuthCookies, revokeSessionFromRequest } from '@/lib/session.server';

import type { Route } from './+types/logout';

export async function action({ request }: Route.ActionArgs) {
  await revokeSessionFromRequest(request);
  return redirect('/auth/login', { headers: clearAuthCookies() });
}

export async function loader() {
  return redirect('/auth/login');
}

export default function LogoutRoute() {
  return null;
}

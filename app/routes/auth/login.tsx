import { type LoginFieldErrors, extractLoginFieldErrors, loginSchema } from '@/schema/auth';
import { data, redirect, useNavigation } from 'react-router';

import { authenticateUser } from '@/lib/auth.server';
import { createUserSession, getAuthUser, sanitizeRedirectTo } from '@/lib/session.server';

import { LoginCard } from '@/components/auth/login-card';

import { getDefaultDashboardPath } from '@/constants/navigation';

import type { Route } from './+types/login';

export const meta: Route.MetaFunction = () => [
  { title: 'Masuk Portal - Si Akoor DPRD Kabupaten Tapin' },
  {
    name: 'description',
    content:
      'Halaman masuk sistem presensi dan koordinasi apel terpadu internal Sekretariat DPRD Kabupaten Tapin.',
  },
];

type LoginActionData = {
  error: string;
  fieldErrors?: LoginFieldErrors;
  submittedAt: number;
};

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const rawRedirectTo = url.searchParams.get('redirectTo');
  const redirectTo = rawRedirectTo ? sanitizeRedirectTo(rawRedirectTo, '') : '';
  const notice: 'password-changed' | null =
    url.searchParams.get('notice') === 'password-changed' ? 'password-changed' : null;
  const authResult = await getAuthUser(request);

  if (authResult) {
    const target = redirectTo || getDefaultDashboardPath(authResult.user.role);
    throw redirect(target, authResult.headers ? { headers: authResult.headers } : undefined);
  }

  return { redirectTo, notice };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const validation = loginSchema.safeParse({
    identifier: formData.get('identifier') ?? '',
    password: formData.get('password') ?? '',
    rememberMe: formData.get('rememberMe') ?? undefined,
    redirectTo: formData.get('redirectTo') ?? undefined,
  });

  if (!validation.success) {
    return data<LoginActionData>(
      {
        error: 'Mohon periksa kembali isian formulir Anda.',
        fieldErrors: extractLoginFieldErrors(validation.error),
        submittedAt: Date.now(),
      },
      { status: 400 }
    );
  }

  const { identifier, password, rememberMe, redirectTo: rawRedirectTo } = validation.data;
  const safeRedirectTo = rawRedirectTo ? sanitizeRedirectTo(rawRedirectTo, '') : '';
  const authResult = await authenticateUser(identifier, password);

  if (!authResult.success) {
    return data<LoginActionData>(
      {
        error: authResult.error,
        submittedAt: Date.now(),
      },
      { status: authResult.status }
    );
  }

  const { headers } = await createUserSession(request, authResult.user, { remember: rememberMe });
  const target = safeRedirectTo || getDefaultDashboardPath(authResult.user.role);

  return redirect(target, { headers });
}

export default function LoginRoute({ loaderData, actionData }: Route.ComponentProps) {
  const navigation = useNavigation();
  const isSubmitting = Boolean(navigation.formAction);

  return (
    <LoginCard
      redirectTo={loaderData.redirectTo}
      notice={loaderData.notice}
      error={actionData?.error}
      fieldErrors={actionData?.fieldErrors}
      submittedAt={actionData?.submittedAt}
      isSubmitting={isSubmitting}
    />
  );
}

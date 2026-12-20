import { type LoginFieldErrors, extractLoginFieldErrors, loginSchema } from '@/schema/auth';
import { data, redirect, useNavigation } from 'react-router';

import { authenticateUser, signAccessToken, signRefreshToken } from '@/lib/auth.server';
import { createAuthCookies, getAuthUser, sanitizeRedirectTo } from '@/lib/session.server';

import { LoginCard } from '@/components/auth/login-card';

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
  const redirectTo = sanitizeRedirectTo(url.searchParams.get('redirectTo'));
  const authResult = await getAuthUser(request);

  if (authResult) {
    throw redirect(redirectTo, authResult.headers ? { headers: authResult.headers } : undefined);
  }

  return { redirectTo };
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
  const redirectTo = sanitizeRedirectTo(rawRedirectTo);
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

  const accessToken = await signAccessToken(authResult.user);
  const refreshToken = await signRefreshToken(authResult.user.id, rememberMe);
  const headers = createAuthCookies({ accessToken, refreshToken }, { remember: rememberMe });

  return redirect(redirectTo, { headers });
}

export default function LoginRoute({ loaderData, actionData }: Route.ComponentProps) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  return (
    <LoginCard
      redirectTo={loaderData.redirectTo}
      error={actionData?.error}
      fieldErrors={actionData?.fieldErrors}
      submittedAt={actionData?.submittedAt}
      isSubmitting={isSubmitting}
    />
  );
}

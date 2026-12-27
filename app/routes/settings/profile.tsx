import { data, redirect } from 'react-router';

import { clearAuthCookies, createAccessTokenCookie } from '@/lib/session.server';
import { getSelfProfile, updateSelfProfile } from '@/lib/settings.server';

import { authUserContext } from '@/middleware/auth.server';

import { ProfileSettingsForm } from '@/components/settings/profile-settings-form';

import type { ProfileSettingsActionData } from '@/types/settings';

import type { Route } from './+types/profile';

export const meta: Route.MetaFunction = () => [{ title: 'Profil Akun — Pengaturan — Si Akoor' }];

export async function loader({ context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const profile = await getSelfProfile(currentUser.id);

  if (!profile) {
    throw redirect('/auth/login', { headers: clearAuthCookies() });
  }

  return { profile };
}

export async function action({ request, context }: Route.ActionArgs) {
  const currentUser = context.get(authUserContext);
  const formData = await request.formData();

  const rawPayload: Record<string, unknown> = {
    fullName: formData.get('fullName') ?? '',
    email: formData.get('email') ?? '',
    gender: formData.get('gender') ?? '',
    phone: formData.get('phone') ?? '',
    username: formData.get('username') ?? undefined,
    nip: formData.get('nip') ?? undefined,
    employeeType: formData.get('employeeType') ?? undefined,
    department: formData.get('department') ?? undefined,
    position: formData.get('position') ?? undefined,
  };

  const result = await updateSelfProfile(currentUser.id, rawPayload);
  if (!result.ok) {
    return data<ProfileSettingsActionData>(
      {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
        submittedAt: Date.now(),
      },
      { status: result.status }
    );
  }

  const headers = await createAccessTokenCookie({
    ...result.identity,
    sid: currentUser.sid,
  });

  return data<ProfileSettingsActionData>(
    {
      ok: true,
      message: result.message,
      submittedAt: Date.now(),
    },
    { status: 200, headers }
  );
}

export default function SettingsProfileRoute({ loaderData }: Route.ComponentProps) {
  return <ProfileSettingsForm profile={loaderData.profile} />;
}

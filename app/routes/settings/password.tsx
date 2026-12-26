import { changePasswordSchema, extractSettingsFieldErrors } from '@/schema/settings';
import { data, redirect, useNavigation } from 'react-router';

import { clearAuthCookies } from '@/lib/session.server';
import { changeSelfPassword } from '@/lib/settings.server';

import { authUserContext } from '@/middleware/auth.server';

import { PasswordSettingsForm } from '@/components/settings/password-settings-form';

import type { PasswordSettingsActionData } from '@/types/settings';

import { SETTINGS_LINKS } from '@/constants/navigation';

import type { Route } from './+types/password';

export const meta: Route.MetaFunction = () => [
  { title: 'Kata Sandi & Keamanan — Pengaturan — Si Akoor' },
];

export async function action({ request, context }: Route.ActionArgs) {
  const currentUser = context.get(authUserContext);
  const formData = await request.formData();

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get('currentPassword') ?? ''),
    newPassword: String(formData.get('newPassword') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  });

  if (!parsed.success) {
    return data<PasswordSettingsActionData>(
      {
        ok: false,
        error: 'Mohon periksa kembali isian kata sandi Anda.',
        fieldErrors: extractSettingsFieldErrors(parsed.error),
        submittedAt: Date.now(),
      },
      { status: 400 }
    );
  }

  const result = await changeSelfPassword(currentUser.id, parsed.data);
  if (!result.ok) {
    return data<PasswordSettingsActionData>(
      {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
        submittedAt: Date.now(),
      },
      { status: result.status }
    );
  }

  return redirect('/auth/login?notice=password-changed', {
    headers: clearAuthCookies(),
  });
}

export default function SettingsPasswordRoute({ actionData }: Route.ComponentProps) {
  const navigation = useNavigation();

  return (
    <PasswordSettingsForm
      error={actionData?.error}
      fieldErrors={actionData?.fieldErrors}
      submittedAt={actionData?.submittedAt}
      isSubmitting={
        navigation.state !== 'idle' && navigation.formAction === SETTINGS_LINKS.password.href
      }
    />
  );
}

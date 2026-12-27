import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hasSymbolCharacter,
  hasUppercaseLetter,
} from '@/schema/auth';
import { changePasswordSchema, extractSettingsFieldErrors } from '@/schema/settings';
import { Form } from 'react-router';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';

import { FIELD_ERROR_CLASS, INPUT_ERROR_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import type { SettingsFieldErrors } from '@/types/settings';

import { Check, Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react';

interface PasswordSettingsFormProps {
  error?: string;
  fieldErrors?: SettingsFieldErrors;
  submittedAt?: number;
  isSubmitting?: boolean;
}

export function PasswordSettingsForm({
  error,
  fieldErrors,
  submittedAt,
  isSubmitting = false,
}: PasswordSettingsFormProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [localErrors, setLocalErrors] = useState<SettingsFieldErrors>({});
  const [clearedServerFields, setClearedServerFields] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [prevSubmittedAt, setPrevSubmittedAt] = useState(submittedAt);
  const lastToastedAtRef = useRef<number | undefined>(undefined);

  if (submittedAt !== prevSubmittedAt) {
    setPrevSubmittedAt(submittedAt);
    setClearedServerFields(new Set());
  }

  useEffect(() => {
    if (!error || submittedAt === undefined || lastToastedAtRef.current === submittedAt) return;
    lastToastedAtRef.current = submittedAt;
    toast.error('Gagal memperbarui kata sandi', { description: error });
  }, [error, submittedAt]);

  function getFieldError(field: string): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && fieldErrors?.[field]) return fieldErrors[field];
    return undefined;
  }

  function clearFieldError(field: string) {
    setClearedServerFields((current) => {
      if (current.has(field)) return current;
      const next = new Set(current);
      next.add(field);
      return next;
    });
    setLocalErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      event.preventDefault();
      setLocalErrors(extractSettingsFieldErrors(parsed.error));
      toast.error('Validasi gagal', {
        description: 'Mohon periksa kembali syarat kata sandi baru Anda.',
      });
      return;
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
  }

  const isLengthValid =
    newPassword.length >= PASSWORD_MIN_LENGTH && newPassword.length <= PASSWORD_MAX_LENGTH;
  const hasUppercase = hasUppercaseLetter(newPassword);
  const hasSymbol = hasSymbolCharacter(newPassword);
  const isDifferent =
    newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword;
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const currentPasswordError = getFieldError('currentPassword');
  const newPasswordError = getFieldError('newPassword');
  const confirmPasswordError = getFieldError('confirmPassword');

  const checklistItems = [
    {
      label: `Minimal ${PASSWORD_MIN_LENGTH} karakter (maksimal ${PASSWORD_MAX_LENGTH} karakter)`,
      passed: isLengthValid,
    },
    {
      label: 'Mengandung minimal 1 huruf kapital (A-Z)',
      passed: hasUppercase,
    },
    {
      label: 'Mengandung minimal 1 simbol (mis. !@#$%^&*)',
      passed: hasSymbol,
    },
    {
      label: 'Berbeda dari kata sandi saat ini',
      passed: isDifferent,
    },
    {
      label: 'Konfirmasi kata sandi cocok',
      passed: isMatch,
    },
  ];

  return (
    <section
      aria-labelledby="password-settings-heading"
      className="border-rule bg-paper-card min-w-0 rounded-3xl border p-6 shadow-sm sm:p-8"
    >
      <div className="border-rule border-b pb-5">
        <h1
          id="password-settings-heading"
          className="text-xl font-extrabold tracking-tight text-neutral-900 sm:text-2xl"
        >
          Kata Sandi & Keamanan
        </h1>
        <p className="text-ink-muted mt-1 text-xs sm:text-sm">
          Perbarui kata sandi Anda secara berkala untuk menjaga keamanan akun Si Akoor.
        </p>
      </div>

      <div className="mt-6 max-w-xl">
        <Form method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="settings-currentPassword"
              className="text-xs font-bold text-neutral-800"
            >
              Kata Sandi Saat Ini
            </Label>
            <div className="relative">
              <Input
                id="settings-currentPassword"
                name="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => {
                  setCurrentPassword(event.target.value);
                  clearFieldError('currentPassword');
                  clearFieldError('newPassword');
                }}
                placeholder="Masukkan kata sandi saat ini"
                aria-invalid={currentPasswordError ? 'true' : undefined}
                aria-describedby={
                  currentPasswordError ? 'settings-currentPassword-error' : undefined
                }
                className={cn(
                  'border-rule bg-paper pr-10 focus-visible:bg-white',
                  currentPasswordError ? INPUT_ERROR_CLASS : ''
                )}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={
                  showCurrent ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'
                }
                className="text-ink-muted absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 hover:text-neutral-900"
              >
                {showCurrent ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
            {currentPasswordError ? (
              <p id="settings-currentPassword-error" role="alert" className={FIELD_ERROR_CLASS}>
                {currentPasswordError}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-newPassword" className="text-xs font-bold text-neutral-800">
              Kata Sandi Baru
            </Label>
            <div className="relative">
              <Input
                id="settings-newPassword"
                name="newPassword"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  clearFieldError('newPassword');
                  clearFieldError('confirmPassword');
                }}
                placeholder="Minimal 8 karakter, 1 huruf kapital & 1 simbol"
                aria-invalid={newPasswordError ? 'true' : undefined}
                aria-describedby={newPasswordError ? 'settings-newPassword-error' : undefined}
                className={cn(
                  'border-rule bg-paper pr-10 focus-visible:bg-white',
                  newPasswordError ? INPUT_ERROR_CLASS : ''
                )}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                className="text-ink-muted absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 hover:text-neutral-900"
              >
                {showNew ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
            {newPasswordError ? (
              <p id="settings-newPassword-error" role="alert" className={FIELD_ERROR_CLASS}>
                {newPasswordError}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="settings-confirmPassword"
              className="text-xs font-bold text-neutral-800"
            >
              Konfirmasi Kata Sandi Baru
            </Label>
            <div className="relative">
              <Input
                id="settings-confirmPassword"
                name="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearFieldError('confirmPassword');
                }}
                placeholder="Ketik ulang kata sandi baru"
                aria-invalid={confirmPasswordError ? 'true' : undefined}
                aria-describedby={
                  confirmPasswordError ? 'settings-confirmPassword-error' : undefined
                }
                className={cn(
                  'border-rule bg-paper pr-10 focus-visible:bg-white',
                  confirmPasswordError ? INPUT_ERROR_CLASS : ''
                )}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={
                  showConfirm
                    ? 'Sembunyikan konfirmasi kata sandi'
                    : 'Tampilkan konfirmasi kata sandi'
                }
                className="text-ink-muted absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 hover:text-neutral-900"
              >
                {showConfirm ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
            {confirmPasswordError ? (
              <p id="settings-confirmPassword-error" role="alert" className={FIELD_ERROR_CLASS}>
                {confirmPasswordError}
              </p>
            ) : null}
          </div>

          <div className="border-rule bg-paper rounded-2xl border p-4">
            <span className="flex items-center gap-2 text-xs font-bold text-neutral-900">
              <KeyRound aria-hidden="true" className="size-3.5 text-amber-600" />
              Syarat Keamanan Kata Sandi
            </span>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {checklistItems.map(({ label, passed }) => (
                <li
                  key={label}
                  className={cn(
                    'flex items-center gap-2 transition-colors',
                    passed ? 'font-semibold text-emerald-700' : 'text-ink-muted'
                  )}
                >
                  <Check
                    aria-hidden="true"
                    className={cn(
                      'size-3.5 shrink-0',
                      passed ? 'text-emerald-600' : 'text-neutral-400'
                    )}
                  />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 cursor-pointer rounded-xl bg-neutral-900 px-6 text-xs font-bold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>Perbarui Kata Sandi</span>
              )}
            </Button>
          </div>
        </Form>

        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <p className="text-xs leading-relaxed font-medium text-amber-900">
            Perubahan kata sandi akan mengakhiri sesi aktif di semua perangkat. Anda akan diminta
            masuk kembali menggunakan kata sandi baru.
          </p>
        </div>
      </div>
    </section>
  );
}

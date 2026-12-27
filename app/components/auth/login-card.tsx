import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { type LoginFieldErrors, extractLoginFieldErrors, loginSchema } from '@/schema/auth';
import { Form, Link } from 'react-router';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';

import { BrandLogo } from '@/components/shared/brand-logo';
import { INPUT_ERROR_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';

export interface LoginCardProps {
  redirectTo: string;
  notice?: 'password-changed' | null;
  error?: string;
  fieldErrors?: LoginFieldErrors;
  submittedAt?: number;
  isSubmitting?: boolean;
}

type EditedState = {
  submittedAt?: number;
  identifier?: boolean;
  password?: boolean;
};

export function LoginCard({
  redirectTo,
  notice = null,
  error,
  fieldErrors,
  submittedAt,
  isSubmitting = false,
}: LoginCardProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [clientErrors, setClientErrors] = useState<LoginFieldErrors>({});
  const [edited, setEdited] = useState<EditedState>({});
  const lastToastedAtRef = useRef<number | undefined>(undefined);
  const noticeToastedRef = useRef(false);

  useEffect(() => {
    if (notice !== 'password-changed' || noticeToastedRef.current) {
      return;
    }
    noticeToastedRef.current = true;
    toast.success('Kata sandi berhasil diperbarui', {
      description: 'Silakan masuk kembali menggunakan kata sandi baru Anda.',
    });
  }, [notice]);

  useEffect(() => {
    if (!error || submittedAt === undefined || lastToastedAtRef.current === submittedAt) {
      return;
    }
    lastToastedAtRef.current = submittedAt;
    toast.error('Gagal masuk', { description: error });
  }, [error, submittedAt]);

  const showServerIdentifierError = edited.submittedAt !== submittedAt || !edited.identifier;
  const showServerPasswordError = edited.submittedAt !== submittedAt || !edited.password;
  const hasClientErrors = Boolean(clientErrors.identifier || clientErrors.password);
  const hasEditedSinceSubmit =
    edited.submittedAt === submittedAt && Boolean(edited.identifier || edited.password);
  const showServerBanner = Boolean(error) && !hasClientErrors && !hasEditedSinceSubmit;
  const identifierError =
    clientErrors.identifier ?? (showServerIdentifierError ? fieldErrors?.identifier : undefined);
  const passwordError =
    clientErrors.password ?? (showServerPasswordError ? fieldErrors?.password : undefined);

  const handleFieldChange = (field: 'identifier' | 'password', value: string) => {
    if (field === 'identifier') {
      setIdentifier(value);
    } else {
      setPassword(value);
    }

    setClientErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setEdited((prev) => ({
      ...(prev.submittedAt === submittedAt ? prev : { submittedAt }),
      [field]: true,
    }));
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    const result = loginSchema.safeParse({
      identifier,
      password,
      rememberMe,
      redirectTo,
    });

    if (!result.success) {
      event.preventDefault();
      setClientErrors(extractLoginFieldErrors(result.error));
      toast.error('Validasi gagal', {
        description: 'Mohon periksa kembali isian formulir Anda.',
      });
      return;
    }

    setClientErrors({});
    setEdited({});
  };

  return (
    <div className="flex w-full max-w-lg flex-col items-center">
      <div className="mb-6 flex justify-center">
        <Badge
          variant="outline"
          className="gap-2 rounded-full border-neutral-200/80 bg-white/90 px-4 py-1.5 shadow-xs"
        >
          <span className="size-2 animate-pulse rounded-full bg-emerald-600" aria-hidden="true" />
          <span className="text-xs font-bold text-neutral-800">
            Autentikasi Internal Pegawai DPRD Tapin
          </span>
        </Badge>
      </div>

      <Card className="w-full rounded-3xl border-neutral-200/90 bg-white p-2 shadow-2xl sm:p-4">
        <CardHeader className="pb-6 text-center">
          <div className="mx-auto mb-2">
            <BrandLogo size="lg" framed={false} />
          </div>
          <CardTitle className="text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl">
            Masuk ke Portal Presensi
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed text-neutral-500 sm:text-sm">
            Gunakan NIP bagi ASN (PNS/PPPK) atau username untuk mengakses sistem apel dan
            koordinasi.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {showServerBanner ? (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700"
            >
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center rounded-full bg-rose-200 text-rose-800"
              >
                !
              </span>
              <span>{error}</span>
            </div>
          ) : notice === 'password-changed' ? (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800"
            >
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
              <span>
                Kata sandi berhasil diperbarui. Silakan masuk kembali menggunakan kata sandi baru
                Anda.
              </span>
            </div>
          ) : null}

          <Form method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <input type="hidden" name="rememberMe" value={rememberMe ? 'true' : 'false'} />

            <div className="space-y-1.5">
              <Label htmlFor="identifier-input" className="text-neutral-700">
                NIP atau Username
              </Label>
              <div className="relative flex items-center">
                <div className="pointer-events-none absolute left-3.5 text-neutral-400">
                  <User className="size-4" aria-hidden="true" />
                </div>
                <Input
                  id="identifier-input"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(event) => handleFieldChange('identifier', event.target.value)}
                  placeholder="Contoh: 199308152016091002 atau rizky.fadillah"
                  aria-invalid={identifierError ? 'true' : undefined}
                  aria-describedby={identifierError ? 'identifier-error' : undefined}
                  className={cn(
                    'bg-neutral-50/50 pl-10 text-xs focus:bg-white sm:text-sm',
                    identifierError ? INPUT_ERROR_CLASS : ''
                  )}
                />
              </div>
              {identifierError ? (
                <p
                  id="identifier-error"
                  role="alert"
                  className="text-xs font-semibold text-rose-500"
                >
                  {identifierError}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password-input" className="text-neutral-700">
                  Kata Sandi
                </Label>
                <Link
                  to="#bantuan-kontak"
                  className="text-xs-tight font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                >
                  Lupa Sandi?
                </Link>
              </div>
              <div className="relative flex items-center">
                <div className="pointer-events-none absolute left-3.5 text-neutral-400">
                  <Lock className="size-4" aria-hidden="true" />
                </div>
                <Input
                  id="password-input"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => handleFieldChange('password', event.target.value)}
                  placeholder="Masukkan kata sandi portal"
                  aria-invalid={passwordError ? 'true' : undefined}
                  aria-describedby={passwordError ? 'password-error' : undefined}
                  className={cn(
                    'bg-neutral-50/50 pr-11 pl-10 text-xs focus:bg-white sm:text-sm',
                    passwordError ? INPUT_ERROR_CLASS : ''
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 cursor-pointer text-neutral-400 hover:text-neutral-700"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordError ? (
                <p id="password-error" role="alert" className="text-xs font-semibold text-rose-500">
                  {passwordError}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember-me"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked === true)}
                />
                <Label
                  htmlFor="remember-me"
                  className="cursor-pointer text-xs font-normal text-neutral-600 select-none"
                >
                  Ingat saya di perangkat ini
                </Label>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="mt-4 h-12 w-full cursor-pointer rounded-2xl bg-neutral-900 text-xs font-bold text-white shadow-lg transition-[transform,background-color,box-shadow] hover:bg-neutral-800 hover:shadow-xl active:scale-99 disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Memverifikasi Akses...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Portal Si Akoor</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </Form>
        </CardContent>

        <CardFooter className="flex-col border-t border-neutral-100 pt-5 text-center text-xs text-neutral-400">
          <div className="flex items-center justify-center gap-1.5 text-neutral-500">
            <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
            <span className="font-semibold">Sistem Terenkripsi & Khusus Jaringan Internal</span>
          </div>
          <p className="text-xs-tight mt-1 leading-relaxed">
            Hanya aparatur yang terdaftar di database Sekretariat DPRD Kabupaten Tapin yang dapat
            mengakses sistem ini.
          </p>
        </CardFooter>
      </Card>

      <div
        id="bantuan-kontak"
        className="mt-6 flex w-full items-start gap-3 rounded-2xl border border-neutral-200/70 bg-white/70 p-4 text-xs text-neutral-600 shadow-xs"
      >
        <HelpCircle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
        <div>
          <span className="font-bold text-neutral-800">
            Kendala Login atau Belum Memiliki Akun?
          </span>
          <p className="mt-0.5 text-neutral-500">
            Silakan hubungi administrator Sistem Informasi di{' '}
            <strong className="text-neutral-700">Bagian Umum & Kepegawaian</strong> Sekretariat DPRD
            Kabupaten Tapin (Ruang Kepegawaian Gedung DPRD Tapin).
          </p>
        </div>
      </div>
    </div>
  );
}

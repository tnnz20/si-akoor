import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { departmentEnum, employeeTypeEnum, genderEnum } from '@/db/schema/schema';
import {
  extractSettingsFieldErrors,
  updateAdminProfileSchema,
  updateEmployeeProfileSchema,
} from '@/schema/settings';
import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import { copyToClipboard } from '@/lib/clipboard';
import { cn, formatUnixTimestamp, getInitials } from '@/lib/utils';

import { FIELD_ERROR_CLASS, INPUT_ERROR_CLASS } from '@/components/shared/ui-classes';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type {
  ProfileSettingsActionData,
  SelfProfileData,
  SettingsFieldErrors,
} from '@/types/settings';

import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  GENDER_LABELS,
  UNASSIGNED_DEPARTMENT_LABEL,
  UNASSIGNED_DEPARTMENT_VALUE,
  USER_ROLE_LABELS,
} from '@/constants/users';

import { Check, CheckCircle2, Copy, Loader2, ShieldCheck } from 'lucide-react';

interface ProfileSettingsFormProps {
  profile: SelfProfileData;
}

const READ_ONLY_INPUT_CLASS =
  'border-rule bg-neutral-100/80 text-neutral-600 cursor-not-allowed disabled:opacity-100';

export function ProfileSettingsForm({ profile }: ProfileSettingsFormProps) {
  const fetcher = useFetcher<ProfileSettingsActionData>();
  const isAdmin = profile.role === 'admin';
  const isSubmitting = fetcher.state !== 'idle';

  const [prevProfile, setPrevProfile] = useState(profile);
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email ?? '');
  const [gender, setGender] = useState<string>(profile.gender);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [username, setUsername] = useState(profile.username);
  const [nip, setNip] = useState(profile.nip ?? '');
  const [employeeType, setEmployeeType] = useState<string>(profile.employeeType);
  const [department, setDepartment] = useState<string>(
    profile.department ?? UNASSIGNED_DEPARTMENT_VALUE
  );
  const [position, setPosition] = useState(profile.position ?? '');

  const [localErrors, setLocalErrors] = useState<SettingsFieldErrors>({});
  const [clearedServerFields, setClearedServerFields] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [prevActionData, setPrevActionData] = useState(fetcher.data);
  const [copiedKey, setCopiedKey] = useState(false);

  const lastToastedAtRef = useRef<number | undefined>(undefined);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Sync controlled inputs whenever the loader supplies fresh profile data after revalidation.
  if (profile !== prevProfile) {
    setPrevProfile(profile);
    setFullName(profile.fullName);
    setEmail(profile.email ?? '');
    setGender(profile.gender);
    setPhone(profile.phone ?? '');
    setUsername(profile.username);
    setNip(profile.nip ?? '');
    setEmployeeType(profile.employeeType);
    setDepartment(profile.department ?? UNASSIGNED_DEPARTMENT_VALUE);
    setPosition(profile.position ?? '');
  }

  if (fetcher.data !== prevActionData) {
    setPrevActionData(fetcher.data);
    setClearedServerFields(new Set());
  }

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== undefined) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const result = fetcher.data;
    if (!result || lastToastedAtRef.current === result.submittedAt) return;
    lastToastedAtRef.current = result.submittedAt;

    if (result.ok) {
      toast.success('Profil diperbarui', { description: result.message });
    } else {
      toast.error('Gagal menyimpan profil', { description: result.error });
    }
  }, [fetcher.data]);

  const serverErrors =
    fetcher.state === 'idle' && fetcher.data && !fetcher.data.ok
      ? (fetcher.data.fieldErrors ?? {})
      : {};

  function getFieldError(field: string): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && serverErrors[field]) return serverErrors[field];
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

  function handleCopyIdentifier() {
    const valueToCopy = profile.nip ?? `@${profile.username}`;
    const label = profile.nip ? 'NIP' : 'Username';
    void copyToClipboard(valueToCopy, () => {
      setCopiedKey(true);
      if (copyTimerRef.current !== undefined) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopiedKey(false), 2000);
      toast.success(`${label} disalin`, { description: valueToCopy });
    });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const basePayload = { fullName, email, gender, phone };
    const formData = new FormData();

    if (isAdmin) {
      const parsed = updateAdminProfileSchema.safeParse({
        ...basePayload,
        username,
        nip,
        employeeType,
        department: department === UNASSIGNED_DEPARTMENT_VALUE ? '' : department,
        position,
      });

      if (!parsed.success) {
        setLocalErrors(extractSettingsFieldErrors(parsed.error));
        toast.error('Validasi gagal', {
          description: 'Mohon periksa kembali isian formulir profil Anda.',
        });
        return;
      }

      formData.set('fullName', parsed.data.fullName);
      formData.set('email', parsed.data.email ?? '');
      formData.set('gender', parsed.data.gender);
      formData.set('phone', parsed.data.phone ?? '');
      formData.set('username', parsed.data.username);
      formData.set('nip', parsed.data.nip ?? '');
      formData.set('employeeType', parsed.data.employeeType);
      formData.set('department', parsed.data.department ?? '');
      formData.set('position', parsed.data.position ?? '');
    } else {
      const parsed = updateEmployeeProfileSchema.safeParse(basePayload);

      if (!parsed.success) {
        setLocalErrors(extractSettingsFieldErrors(parsed.error));
        toast.error('Validasi gagal', {
          description: 'Mohon periksa kembali isian formulir profil Anda.',
        });
        return;
      }

      formData.set('fullName', parsed.data.fullName);
      formData.set('email', parsed.data.email ?? '');
      formData.set('gender', parsed.data.gender);
      formData.set('phone', parsed.data.phone ?? '');
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
    void fetcher.submit(formData, { method: 'post' });
  }

  const fullNameError = getFieldError('fullName');
  const emailError = getFieldError('email');
  const genderError = getFieldError('gender');
  const phoneError = getFieldError('phone');
  const usernameError = getFieldError('username');
  const nipError = getFieldError('nip');
  const employeeTypeError = getFieldError('employeeType');
  const departmentError = getFieldError('department');
  const positionError = getFieldError('position');

  const departmentLabel = profile.department
    ? DEPARTMENT_LABELS[profile.department]
    : UNASSIGNED_DEPARTMENT_LABEL;
  const displayedName = fullName.trim() || profile.fullName;
  const displayedSubtitle = email.trim() || `@${username.trim() || profile.username}`;
  const identifierLabel = profile.nip ? `NIP: ${profile.nip}` : `@${profile.username}`;
  const activeEmployeeTypeLabel =
    employeeTypeEnum.enumValues.find((value) => value === employeeType) ?? profile.employeeType;

  return (
    <section
      aria-labelledby="profile-settings-heading"
      className="border-rule bg-paper-card min-w-0 rounded-3xl border p-6 shadow-sm sm:p-8"
    >
      <div className="border-rule border-b pb-5">
        <h1
          id="profile-settings-heading"
          className="text-xl font-extrabold tracking-tight text-neutral-900 sm:text-2xl"
        >
          Profil Akun
        </h1>
        <p className="text-ink-muted mt-1 text-xs sm:text-sm">
          {isAdmin
            ? 'Kelola informasi identitas pribadi, akun, dan data kepegawaian Anda.'
            : 'Perbarui informasi kontak dan identitas pribadi Anda. Data kepegawaian dikelola oleh Administrator.'}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="settings-fullName" className="text-xs font-bold text-neutral-800">
                Nama Lengkap <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="settings-fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  clearFieldError('fullName');
                }}
                placeholder="Contoh: Muhammad Rizky Fadillah, S.STP"
                aria-invalid={fullNameError ? 'true' : undefined}
                aria-describedby={fullNameError ? 'settings-fullName-error' : undefined}
                className={cn(
                  'border-rule bg-paper focus-visible:bg-white',
                  fullNameError ? INPUT_ERROR_CLASS : ''
                )}
              />
              {fullNameError ? (
                <p id="settings-fullName-error" role="alert" className={FIELD_ERROR_CLASS}>
                  {fullNameError}
                </p>
              ) : (
                <p className="text-xs-tight text-ink-muted">
                  Nama lengkap beserta gelar yang tampil pada rekap presensi apel dan survei.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-email" className="text-xs font-bold text-neutral-800">
                Email Dinas
              </Label>
              <Input
                id="settings-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFieldError('email');
                }}
                placeholder="nama@tapinkab.go.id (opsional)"
                aria-invalid={emailError ? 'true' : undefined}
                aria-describedby={emailError ? 'settings-email-error' : undefined}
                className={cn(
                  'border-rule bg-paper focus-visible:bg-white',
                  emailError ? INPUT_ERROR_CLASS : ''
                )}
              />
              {emailError ? (
                <p id="settings-email-error" role="alert" className={FIELD_ERROR_CLASS}>
                  {emailError}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-gender" className="text-xs font-bold text-neutral-800">
                  Jenis Kelamin <span className="text-rose-500">*</span>
                </Label>
                <Select
                  value={gender}
                  onValueChange={(value) => {
                    setGender(value);
                    clearFieldError('gender');
                  }}
                >
                  <SelectTrigger
                    id="settings-gender"
                    aria-invalid={genderError ? 'true' : undefined}
                    aria-describedby={genderError ? 'settings-gender-error' : undefined}
                    className={cn(
                      'border-rule bg-paper w-full rounded-xl focus:bg-white',
                      genderError ? INPUT_ERROR_CLASS : ''
                    )}
                  >
                    <SelectValue placeholder="Pilih jenis kelamin" />
                  </SelectTrigger>
                  <SelectContent className="border-rule bg-paper-card rounded-xl">
                    {genderEnum.enumValues.map((value) => (
                      <SelectItem key={value} value={value}>
                        {GENDER_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {genderError ? (
                  <p id="settings-gender-error" role="alert" className={FIELD_ERROR_CLASS}>
                    {genderError}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-phone" className="text-xs font-bold text-neutral-800">
                  Nomor WhatsApp / HP
                </Label>
                <Input
                  id="settings-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    clearFieldError('phone');
                  }}
                  placeholder="Contoh: 081234567890"
                  aria-invalid={phoneError ? 'true' : undefined}
                  aria-describedby={phoneError ? 'settings-phone-error' : undefined}
                  className={cn(
                    'border-rule bg-paper focus-visible:bg-white',
                    phoneError ? INPUT_ERROR_CLASS : ''
                  )}
                />
                {phoneError ? (
                  <p id="settings-phone-error" role="alert" className={FIELD_ERROR_CLASS}>
                    {phoneError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="border-rule space-y-4 border-t pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">
                    Informasi Akun & Kepegawaian
                  </h2>
                  <p className="text-xs-tight text-ink-muted mt-0.5">
                    {isAdmin
                      ? 'Sebagai administrator, Anda dapat memperbarui seluruh atribut akun dan kepegawaian.'
                      : 'Username, NIP, status kepegawaian, bagian, dan jabatan dikelola oleh Administrator melalui menu Kelola Pengguna.'}
                  </p>
                </div>
                {!isAdmin ? (
                  <Badge
                    variant="outline"
                    className="border-rule bg-paper text-xs-tight shrink-0 gap-1 font-semibold text-neutral-700"
                  >
                    <ShieldCheck aria-hidden="true" className="size-3 text-amber-600" />
                    Dikelola Admin
                  </Badge>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-username" className="text-xs font-bold text-neutral-800">
                  Username
                </Label>
                {isAdmin ? (
                  <>
                    <Input
                      id="settings-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value);
                        clearFieldError('username');
                      }}
                      placeholder="Contoh: noor.ifansyah"
                      aria-invalid={usernameError ? 'true' : undefined}
                      aria-describedby={usernameError ? 'settings-username-error' : undefined}
                      className={cn(
                        'border-rule bg-paper focus-visible:bg-white',
                        usernameError ? INPUT_ERROR_CLASS : ''
                      )}
                    />
                    {usernameError ? (
                      <p id="settings-username-error" role="alert" className={FIELD_ERROR_CLASS}>
                        {usernameError}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <Input
                    id="settings-username"
                    type="text"
                    value={profile.username}
                    disabled
                    readOnly
                    className={READ_ONLY_INPUT_CLASS}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-nip" className="text-xs font-bold text-neutral-800">
                    NIP
                  </Label>
                  {isAdmin ? (
                    <>
                      <Input
                        id="settings-nip"
                        name="nip"
                        type="text"
                        inputMode="numeric"
                        maxLength={18}
                        value={nip}
                        onChange={(event) => {
                          setNip(event.target.value.replace(/\D/g, ''));
                          clearFieldError('nip');
                        }}
                        placeholder="18 digit angka (opsional)"
                        aria-invalid={nipError ? 'true' : undefined}
                        aria-describedby={nipError ? 'settings-nip-error' : undefined}
                        className={cn(
                          'border-rule bg-paper tabular-nums focus-visible:bg-white',
                          nipError ? INPUT_ERROR_CLASS : ''
                        )}
                      />
                      {nipError ? (
                        <p id="settings-nip-error" role="alert" className={FIELD_ERROR_CLASS}>
                          {nipError}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <Input
                      id="settings-nip"
                      type="text"
                      value={profile.nip ?? '-'}
                      disabled
                      readOnly
                      className={cn(READ_ONLY_INPUT_CLASS, 'tabular-nums')}
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="settings-employeeType"
                    className="text-xs font-bold text-neutral-800"
                  >
                    Status Kepegawaian
                  </Label>
                  {isAdmin ? (
                    <>
                      <Select
                        value={employeeType}
                        onValueChange={(value) => {
                          setEmployeeType(value);
                          clearFieldError('employeeType');
                        }}
                      >
                        <SelectTrigger
                          id="settings-employeeType"
                          aria-invalid={employeeTypeError ? 'true' : undefined}
                          aria-describedby={
                            employeeTypeError ? 'settings-employeeType-error' : undefined
                          }
                          className={cn(
                            'border-rule bg-paper w-full rounded-xl focus:bg-white',
                            employeeTypeError ? INPUT_ERROR_CLASS : ''
                          )}
                        >
                          <SelectValue placeholder="Pilih status kepegawaian" />
                        </SelectTrigger>
                        <SelectContent className="border-rule bg-paper-card rounded-xl">
                          {employeeTypeEnum.enumValues.map((value) => (
                            <SelectItem key={value} value={value}>
                              {EMPLOYEE_TYPE_LABELS[value]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {employeeTypeError ? (
                        <p
                          id="settings-employeeType-error"
                          role="alert"
                          className={FIELD_ERROR_CLASS}
                        >
                          {employeeTypeError}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <Input
                      id="settings-employeeType"
                      type="text"
                      value={EMPLOYEE_TYPE_LABELS[profile.employeeType]}
                      disabled
                      readOnly
                      className={READ_ONLY_INPUT_CLASS}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="settings-department"
                    className="text-xs font-bold text-neutral-800"
                  >
                    Bagian / Unit Kerja
                  </Label>
                  {isAdmin ? (
                    <>
                      <Select
                        value={department}
                        onValueChange={(value) => {
                          setDepartment(value);
                          clearFieldError('department');
                        }}
                      >
                        <SelectTrigger
                          id="settings-department"
                          aria-invalid={departmentError ? 'true' : undefined}
                          aria-describedby={
                            departmentError ? 'settings-department-error' : undefined
                          }
                          className={cn(
                            'border-rule bg-paper w-full rounded-xl focus:bg-white',
                            departmentError ? INPUT_ERROR_CLASS : ''
                          )}
                        >
                          <SelectValue placeholder="Pilih bagian / unit kerja" />
                        </SelectTrigger>
                        <SelectContent className="border-rule bg-paper-card rounded-xl">
                          <SelectItem value={UNASSIGNED_DEPARTMENT_VALUE}>
                            {UNASSIGNED_DEPARTMENT_LABEL}
                          </SelectItem>
                          {departmentEnum.enumValues.map((value) => (
                            <SelectItem key={value} value={value}>
                              {DEPARTMENT_LABELS[value]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {departmentError ? (
                        <p
                          id="settings-department-error"
                          role="alert"
                          className={FIELD_ERROR_CLASS}
                        >
                          {departmentError}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <Input
                      id="settings-department"
                      type="text"
                      value={departmentLabel}
                      disabled
                      readOnly
                      className={READ_ONLY_INPUT_CLASS}
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="settings-position" className="text-xs font-bold text-neutral-800">
                    Jabatan
                  </Label>
                  {isAdmin ? (
                    <>
                      <Input
                        id="settings-position"
                        name="position"
                        type="text"
                        value={position}
                        onChange={(event) => {
                          setPosition(event.target.value);
                          clearFieldError('position');
                        }}
                        placeholder="Contoh: Sekretaris DPRD"
                        aria-invalid={positionError ? 'true' : undefined}
                        aria-describedby={positionError ? 'settings-position-error' : undefined}
                        className={cn(
                          'border-rule bg-paper focus-visible:bg-white',
                          positionError ? INPUT_ERROR_CLASS : ''
                        )}
                      />
                      {positionError ? (
                        <p id="settings-position-error" role="alert" className={FIELD_ERROR_CLASS}>
                          {positionError}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <Input
                      id="settings-position"
                      type="text"
                      value={profile.position ?? '-'}
                      disabled
                      readOnly
                      className={READ_ONLY_INPUT_CLASS}
                    />
                  )}
                </div>
              </div>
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
                  <span>Simpan Perubahan</span>
                )}
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-4">
          <div className="border-rule bg-paper rounded-2xl border p-5">
            <span className="text-2xs text-ink-muted block font-bold tracking-wider uppercase">
              Foto Profil
            </span>

            <div className="mt-4 flex flex-col items-center text-center lg:items-start lg:text-left">
              <Avatar className="border-rule size-20 rounded-2xl border shadow-xs">
                <AvatarFallback className="bg-accent-amber rounded-2xl text-xl font-extrabold text-neutral-900">
                  {getInitials(displayedName)}
                </AvatarFallback>
              </Avatar>

              <div className="mt-4 max-w-full min-w-0 space-y-1">
                <p className="truncate text-sm font-extrabold text-neutral-900 sm:text-base">
                  {displayedName}
                </p>
                <p className="text-ink-muted truncate text-xs font-medium">{displayedSubtitle}</p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 lg:justify-start">
                <Badge className="text-xs-tight bg-accent-amber/25 border-transparent font-bold text-neutral-900">
                  {USER_ROLE_LABELS[profile.role]}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-rule bg-paper-card text-xs-tight font-semibold text-neutral-700"
                >
                  {EMPLOYEE_TYPE_LABELS[activeEmployeeTypeLabel]}
                </Badge>
                <Badge className="text-xs-tight gap-1 border-transparent bg-emerald-100 font-bold text-emerald-800">
                  <CheckCircle2 aria-hidden="true" className="size-3" />
                  Aktif
                </Badge>
              </div>

              <button
                type="button"
                onClick={handleCopyIdentifier}
                className="border-rule bg-paper-card focus-visible:outline-ring text-xs-tight mt-4 inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2"
              >
                {copiedKey ? (
                  <Check aria-hidden="true" className="size-3 shrink-0 text-emerald-700" />
                ) : (
                  <Copy aria-hidden="true" className="size-3 shrink-0" />
                )}
                <span className="truncate">{identifierLabel}</span>
              </button>

              <dl className="border-rule text-xs-tight mt-4 w-full space-y-2 border-t pt-3 text-left">
                <div>
                  <dt className="text-ink-muted font-medium">Login terakhir</dt>
                  <dd className="font-semibold text-neutral-800 tabular-nums">
                    {formatUnixTimestamp(profile.lastLoginAt, 'Belum tercatat')}
                  </dd>
                </div>
              </dl>

              <p className="text-xs-tight text-ink-muted mt-3 leading-relaxed">
                Avatar profil dihasilkan secara otomatis berdasarkan inisial nama lengkap Anda.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

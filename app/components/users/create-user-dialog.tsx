import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { departmentEnum, employeeTypeEnum, genderEnum, userRoleEnum } from '@/db/schema/schema';
import {
  type UserActionData,
  type UserFieldErrors,
  createUserSchema,
  extractUserFieldErrors,
} from '@/schema/user-management';
import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  GENDER_LABELS,
  UNASSIGNED_DEPARTMENT_VALUE,
  USER_ROLE_LABELS,
} from '@/constants/users';

import { Loader2, UserPlus } from 'lucide-react';

interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
}

const INITIAL_VALUES = {
  fullName: '',
  username: '',
  gender: 'male',
  role: 'employee',
  employeeType: 'pns',
  nip: '',
  email: '',
  department: UNASSIGNED_DEPARTMENT_VALUE,
  position: '',
  phone: '',
};

const inputErrorClass = 'border-rose-500 focus-visible:ring-rose-500';
const fieldErrorClass = 'mt-1 text-xs font-semibold text-rose-500';

interface CreateUserFormProps {
  actionUrl: string;
  onClose: () => void;
  onPendingChange: (pending: boolean) => void;
}

function CreateUserForm({ actionUrl, onClose, onPendingChange }: CreateUserFormProps) {
  const fetcher = useFetcher<UserActionData>();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [localErrors, setLocalErrors] = useState<UserFieldErrors>({});
  const [clearedServerFields, setClearedServerFields] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const prevStateRef = useRef(fetcher.state);

  const isSubmitting = fetcher.state !== 'idle';

  useEffect(() => {
    onPendingChange(isSubmitting);
  }, [isSubmitting, onPendingChange]);

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== 'create') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onClose();
      } else {
        toast.error('Gagal menambahkan pengguna.', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, onClose]);

  const serverErrors =
    hasSubmitted &&
    fetcher.state === 'idle' &&
    fetcher.data &&
    !fetcher.data.ok &&
    fetcher.data.intent === 'create'
      ? (fetcher.data.fieldErrors ?? {})
      : {};

  function getFieldError(field: keyof typeof INITIAL_VALUES): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && serverErrors[field]) return serverErrors[field];
    return undefined;
  }

  function updateField<K extends keyof typeof INITIAL_VALUES>(field: K, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setClearedServerFields((current) => {
      if (current.has(field)) return current;
      const next = new Set(current);
      next.add(field);
      return next;
    });
    if (localErrors[field]) {
      setLocalErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = createUserSchema.safeParse({
      ...values,
      department: values.department === UNASSIGNED_DEPARTMENT_VALUE ? '' : values.department,
    });

    if (!parsed.success) {
      setLocalErrors(extractUserFieldErrors(parsed.error));
      toast.error('Mohon periksa kembali isian formulir pengguna.');
      return;
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
    setHasSubmitted(true);

    const formData = new FormData();
    formData.set('intent', 'create');
    formData.set('fullName', parsed.data.fullName);
    formData.set('username', parsed.data.username);
    formData.set('gender', parsed.data.gender);
    formData.set('role', parsed.data.role);
    formData.set('employeeType', parsed.data.employeeType);
    formData.set('nip', parsed.data.nip ?? '');
    formData.set('email', parsed.data.email ?? '');
    formData.set('department', parsed.data.department ?? '');
    formData.set('position', parsed.data.position ?? '');
    formData.set('phone', parsed.data.phone ?? '');

    void fetcher.submit(formData, { method: 'post', action: actionUrl });
  }

  const fullNameError = getFieldError('fullName');
  const usernameError = getFieldError('username');
  const nipError = getFieldError('nip');
  const genderError = getFieldError('gender');
  const roleError = getFieldError('role');
  const employeeTypeError = getFieldError('employeeType');
  const departmentError = getFieldError('department');
  const positionError = getFieldError('position');
  const emailError = getFieldError('email');
  const phoneError = getFieldError('phone');

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="create-fullName" className="text-xs font-bold text-stone-800">
              Nama Lengkap <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="create-fullName"
              name="fullName"
              value={values.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="Contoh: Dr. Ahmad Fauzi, M.Si"
              aria-invalid={Boolean(fullNameError)}
              aria-describedby={fullNameError ? 'create-fullName-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${fullNameError ? inputErrorClass : ''}`}
            />
            {fullNameError ? (
              <p id="create-fullName-error" className={fieldErrorClass}>
                {fullNameError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-username" className="text-xs font-bold text-stone-800">
              Username <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="create-username"
              name="username"
              value={values.username}
              onChange={(e) => updateField('username', e.target.value.toLowerCase())}
              placeholder="ahmad.fauzi"
              autoComplete="off"
              aria-invalid={Boolean(usernameError)}
              aria-describedby={usernameError ? 'create-username-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${usernameError ? inputErrorClass : ''}`}
            />
            {usernameError ? (
              <p id="create-username-error" className={fieldErrorClass}>
                {usernameError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-nip" className="text-xs font-bold text-stone-800">
              NIP (18 digit)
            </Label>
            <Input
              id="create-nip"
              name="nip"
              inputMode="numeric"
              maxLength={18}
              value={values.nip}
              onChange={(e) => updateField('nip', e.target.value)}
              placeholder="Opsional untuk Non-ASN"
              aria-invalid={Boolean(nipError)}
              aria-describedby={nipError ? 'create-nip-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm tabular-nums ${nipError ? inputErrorClass : ''}`}
            />
            {nipError ? (
              <p id="create-nip-error" className={fieldErrorClass}>
                {nipError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-gender" className="text-xs font-bold text-stone-800">
              Jenis Kelamin <span className="text-rose-500">*</span>
            </Label>
            <Select value={values.gender} onValueChange={(value) => updateField('gender', value)}>
              <SelectTrigger
                id="create-gender"
                aria-invalid={Boolean(genderError)}
                aria-describedby={genderError ? 'create-gender-error' : undefined}
                className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
              >
                <SelectValue placeholder="Pilih jenis kelamin" />
              </SelectTrigger>
              <SelectContent>
                {genderEnum.enumValues.map((gender) => (
                  <SelectItem key={gender} value={gender}>
                    {GENDER_LABELS[gender]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {genderError ? (
              <p id="create-gender-error" className={fieldErrorClass}>
                {genderError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-role" className="text-xs font-bold text-stone-800">
              Peran Akun <span className="text-rose-500">*</span>
            </Label>
            <Select value={values.role} onValueChange={(value) => updateField('role', value)}>
              <SelectTrigger
                id="create-role"
                aria-invalid={Boolean(roleError)}
                aria-describedby={roleError ? 'create-role-error' : undefined}
                className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
              >
                <SelectValue placeholder="Pilih peran" />
              </SelectTrigger>
              <SelectContent>
                {userRoleEnum.enumValues.map((role) => (
                  <SelectItem key={role} value={role}>
                    {USER_ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {roleError ? (
              <p id="create-role-error" className={fieldErrorClass}>
                {roleError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-employeeType" className="text-xs font-bold text-stone-800">
              Status Kepegawaian <span className="text-rose-500">*</span>
            </Label>
            <Select
              value={values.employeeType}
              onValueChange={(value) => updateField('employeeType', value)}
            >
              <SelectTrigger
                id="create-employeeType"
                aria-invalid={Boolean(employeeTypeError)}
                aria-describedby={employeeTypeError ? 'create-employeeType-error' : undefined}
                className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
              >
                <SelectValue placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                {employeeTypeEnum.enumValues.map((employeeType) => (
                  <SelectItem key={employeeType} value={employeeType}>
                    {EMPLOYEE_TYPE_LABELS[employeeType]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {employeeTypeError ? (
              <p id="create-employeeType-error" className={fieldErrorClass}>
                {employeeTypeError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-department" className="text-xs font-bold text-stone-800">
              Bagian / Unit Kerja
            </Label>
            <Select
              value={values.department}
              onValueChange={(value) => updateField('department', value)}
            >
              <SelectTrigger
                id="create-department"
                aria-invalid={Boolean(departmentError)}
                aria-describedby={departmentError ? 'create-department-error' : undefined}
                className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
              >
                <SelectValue placeholder="Pilih bagian" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNASSIGNED_DEPARTMENT_VALUE}>
                  Lintas Bagian / Sekretariat
                </SelectItem>
                {departmentEnum.enumValues.map((department) => (
                  <SelectItem key={department} value={department}>
                    {DEPARTMENT_LABELS[department]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {departmentError ? (
              <p id="create-department-error" className={fieldErrorClass}>
                {departmentError}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="create-position" className="text-xs font-bold text-stone-800">
              Jabatan
            </Label>
            <Input
              id="create-position"
              name="position"
              value={values.position}
              onChange={(e) => updateField('position', e.target.value)}
              placeholder="Contoh: Analis Kebijakan Ahli Muda"
              aria-invalid={Boolean(positionError)}
              aria-describedby={positionError ? 'create-position-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${positionError ? inputErrorClass : ''}`}
            />
            {positionError ? (
              <p id="create-position-error" className={fieldErrorClass}>
                {positionError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-email" className="text-xs font-bold text-stone-800">
              Email Dinas
            </Label>
            <Input
              id="create-email"
              name="email"
              type="email"
              value={values.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="nama@tapinkab.go.id"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'create-email-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${emailError ? inputErrorClass : ''}`}
            />
            {emailError ? (
              <p id="create-email-error" className={fieldErrorClass}>
                {emailError}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="create-phone" className="text-xs font-bold text-stone-800">
              Nomor Telepon
            </Label>
            <Input
              id="create-phone"
              name="phone"
              type="tel"
              value={values.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="0812xxxxxxxx"
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? 'create-phone-error' : undefined}
              className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${phoneError ? inputErrorClass : ''}`}
            />
            {phoneError ? (
              <p id="create-phone-error" className={fieldErrorClass}>
                {phoneError}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <DialogFooter className="border-cream-border bg-paper/70 shrink-0 gap-2 border-t px-6 py-3.5 sm:space-x-0">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onClose}
          className="border-cream-border bg-cream-surface hover:bg-cream-hover rounded-xl text-xs font-semibold"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              Menyimpan...
            </>
          ) : (
            'Simpan Pengguna'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateUserDialog({
  open,
  onOpenChange,
  actionUrl = '/dashboard/users',
}: CreateUserDialogProps) {
  const [isPending, setIsPending] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-cream-border bg-cream-surface dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-xl">
        <DialogHeader className="border-cream-border bg-paper shrink-0 border-b px-6 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <UserPlus aria-hidden="true" className="size-4 text-emerald-700" />
            Tambah Pengguna Baru
          </DialogTitle>
          <DialogDescription className="text-xs text-stone-600">
            Akun baru otomatis menggunakan kata sandi bawaan dari konfigurasi server (
            <code className="text-xs-tight font-mono">DEFAULT_USER_PASSWORD</code>).
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <CreateUserForm
            actionUrl={actionUrl}
            onClose={() => onOpenChange(false)}
            onPendingChange={setIsPending}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

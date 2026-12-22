import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { departmentEnum, employeeTypeEnum } from '@/db/schema/schema';
import {
  type UserActionData,
  type UserFieldErrors,
  editUserSchema,
  extractUserFieldErrors,
} from '@/schema/user-management';
import { useFetcher } from 'react-router';
import { toast } from 'sonner';

import type { UserListRow } from '@/lib/users.server';
import { getInitials } from '@/lib/utils';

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
  UNASSIGNED_DEPARTMENT_VALUE,
} from '@/constants/users';

import { Loader2, Pencil } from 'lucide-react';

interface EditUserDialogProps {
  user: UserListRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionUrl?: string;
}

const inputErrorClass = 'border-rose-500 focus-visible:ring-rose-500';
const fieldErrorClass = 'mt-1 text-xs font-semibold text-rose-500';

interface EditUserFormProps {
  user: UserListRow;
  actionUrl?: string;
  onClose: () => void;
  onPendingChange: (pending: boolean) => void;
}

function EditUserForm({ user, actionUrl, onClose, onPendingChange }: EditUserFormProps) {
  const fetcher = useFetcher<UserActionData>();
  const [nip, setNip] = useState(user.nip ?? '');
  const [employeeType, setEmployeeType] = useState<string>(user.employeeType);
  const [department, setDepartment] = useState<string>(
    user.department ?? UNASSIGNED_DEPARTMENT_VALUE
  );
  const [position, setPosition] = useState(user.position ?? '');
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
      if (fetcher.data.intent !== 'edit') return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onClose();
      } else {
        toast.error('Gagal memperbarui data kepegawaian.', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, onClose]);

  const serverErrors =
    hasSubmitted &&
    fetcher.state === 'idle' &&
    fetcher.data &&
    !fetcher.data.ok &&
    fetcher.data.intent === 'edit'
      ? (fetcher.data.fieldErrors ?? {})
      : {};

  function getFieldError(field: string): string | undefined {
    if (localErrors[field]) return localErrors[field];
    if (!clearedServerFields.has(field) && serverErrors[field]) return serverErrors[field];
    return undefined;
  }

  function clearError(field: string) {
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

    const parsed = editUserSchema.safeParse({
      userId: user.id,
      nip,
      employeeType,
      department: department === UNASSIGNED_DEPARTMENT_VALUE ? '' : department,
      position,
    });

    if (!parsed.success) {
      setLocalErrors(extractUserFieldErrors(parsed.error));
      toast.error('Mohon periksa kembali isian data kepegawaian.');
      return;
    }

    setLocalErrors({});
    setClearedServerFields(new Set());
    setHasSubmitted(true);

    const formData = new FormData();
    formData.set('intent', 'edit');
    formData.set('userId', parsed.data.userId);
    formData.set('nip', parsed.data.nip ?? '');
    formData.set('employeeType', parsed.data.employeeType);
    formData.set('department', parsed.data.department ?? '');
    formData.set('position', parsed.data.position ?? '');

    void fetcher.submit(formData, { method: 'post', action: actionUrl });
  }

  const nipError = getFieldError('nip');
  const employeeTypeError = getFieldError('employeeType');
  const departmentError = getFieldError('department');
  const positionError = getFieldError('position');

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <div className="border-cream-border bg-cream-sand/60 flex items-center gap-3 rounded-xl border p-3">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-900 text-xs font-extrabold text-white"
          >
            {getInitials(user.fullName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900">{user.fullName}</p>
            <p className="text-xs-tight truncate text-stone-600">@{user.username}</p>
          </div>
        </div>

        <div>
          <Label htmlFor="edit-nip" className="text-xs font-bold text-stone-800">
            NIP (18 digit)
          </Label>
          <Input
            id="edit-nip"
            name="nip"
            inputMode="numeric"
            maxLength={18}
            value={nip}
            onChange={(e) => {
              setNip(e.target.value);
              clearError('nip');
            }}
            placeholder="Kosongkan jika Non-ASN tanpa NIP"
            aria-invalid={Boolean(nipError)}
            aria-describedby={nipError ? 'edit-nip-error' : undefined}
            className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm tabular-nums ${nipError ? inputErrorClass : ''}`}
          />
          {nipError ? (
            <p id="edit-nip-error" className={fieldErrorClass}>
              {nipError}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-employeeType" className="text-xs font-bold text-stone-800">
            Status Kepegawaian <span className="text-rose-500">*</span>
          </Label>
          <Select
            value={employeeType}
            onValueChange={(value) => {
              setEmployeeType(value);
              clearError('employeeType');
            }}
          >
            <SelectTrigger
              id="edit-employeeType"
              aria-invalid={Boolean(employeeTypeError)}
              aria-describedby={employeeTypeError ? 'edit-employeeType-error' : undefined}
              className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
            >
              <SelectValue placeholder="Pilih status kepegawaian" />
            </SelectTrigger>
            <SelectContent>
              {employeeTypeEnum.enumValues.map((value) => (
                <SelectItem key={value} value={value}>
                  {EMPLOYEE_TYPE_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {employeeTypeError ? (
            <p id="edit-employeeType-error" className={fieldErrorClass}>
              {employeeTypeError}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-department" className="text-xs font-bold text-stone-800">
            Bagian / Unit Kerja
          </Label>
          <Select
            value={department}
            onValueChange={(value) => {
              setDepartment(value);
              clearError('department');
            }}
          >
            <SelectTrigger
              id="edit-department"
              aria-invalid={Boolean(departmentError)}
              aria-describedby={departmentError ? 'edit-department-error' : undefined}
              className="border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm"
            >
              <SelectValue placeholder="Pilih bagian" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED_DEPARTMENT_VALUE}>
                Lintas Bagian / Sekretariat
              </SelectItem>
              {departmentEnum.enumValues.map((value) => (
                <SelectItem key={value} value={value}>
                  {DEPARTMENT_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {departmentError ? (
            <p id="edit-department-error" className={fieldErrorClass}>
              {departmentError}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-position" className="text-xs font-bold text-stone-800">
            Jabatan
          </Label>
          <Input
            id="edit-position"
            name="position"
            value={position}
            onChange={(e) => {
              setPosition(e.target.value);
              clearError('position');
            }}
            placeholder="Contoh: Kepala Bagian Umum & Keuangan"
            aria-invalid={Boolean(positionError)}
            aria-describedby={positionError ? 'edit-position-error' : undefined}
            className={`border-cream-border bg-paper mt-1.5 h-10 rounded-xl text-sm ${positionError ? inputErrorClass : ''}`}
          />
          {positionError ? (
            <p id="edit-position-error" className={fieldErrorClass}>
              {positionError}
            </p>
          ) : null}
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
            'Simpan Perubahan'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditUserDialog({ user, open, onOpenChange, actionUrl }: EditUserDialogProps) {
  const [isPending, setIsPending] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-cream-border bg-cream-surface dialog-panel flex w-11/12 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-md">
        <DialogHeader className="border-cream-border bg-paper shrink-0 border-b px-6 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <Pencil aria-hidden="true" className="size-4 text-emerald-700" />
            Edit Data Kepegawaian
          </DialogTitle>
          <DialogDescription className="text-xs text-stone-600">
            Administrator hanya dapat mengubah NIP, status kepegawaian, bagian, dan jabatan.
          </DialogDescription>
        </DialogHeader>

        {open && user ? (
          <EditUserForm
            key={user.id}
            user={user}
            actionUrl={actionUrl}
            onClose={() => onOpenChange(false)}
            onPendingChange={setIsPending}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

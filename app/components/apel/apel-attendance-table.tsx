import { type SubmitEvent, useState } from 'react';

import { departmentEnum } from '@/db/schema/schema';
import { bulkAttendanceSchema, updateAttendanceSchema } from '@/schema/apel';
import { Link, useFetcher, useSearchParams } from 'react-router';

import { getInitials } from '@/lib/utils';

import { useApelActionFeedback } from '@/components/apel/use-apel-action-feedback';
import { DEPARTMENT_BADGE_CLASS } from '@/components/shared/department-badge';
import {
  DASHBOARD_PANEL_CLASS,
  FIELD_ERROR_CLASS,
  INPUT_ERROR_CLASS,
} from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import type {
  ApelActionData,
  ApelAttendanceRowItem,
  ApelDetailQuery,
  AttendanceDisplayStatus,
} from '@/types/apel';

import {
  ALL_ATTENDANCE_STATUSES,
  ATTENDANCE_LABELS,
  ATTENDANCE_SHORT_LABELS,
  MAX_APEL_REASON_LENGTH,
} from '@/constants/apel';
import { DASHBOARD_LINKS } from '@/constants/navigation';
import { ALL_FILTER_VALUE } from '@/constants/table';
import { DEPARTMENT_LABELS, UNASSIGNED_DEPARTMENT_LABEL } from '@/constants/users';

import { Check, Eye, Loader2, RotateCcw, Search, Users, X } from 'lucide-react';

interface ApelAttendanceTableProps {
  employees: ApelAttendanceRowItem[];
  totalEmployees: number;
  query: ApelDetailQuery;
  isAdmin: boolean;
}

const ATTENDANCE_BADGE_CLASS: Record<AttendanceDisplayStatus, string> = {
  present: 'border-transparent bg-emerald-100 text-emerald-900',
  excused: 'border-transparent bg-amber-100 text-amber-900',
  sick: 'border-transparent bg-rose-100 text-rose-900',
  duty: 'border-transparent bg-sky-100 text-sky-900',
  unset: 'border-transparent bg-neutral-100 text-neutral-700',
};

function requiresReason(status: AttendanceDisplayStatus): boolean {
  return status === 'excused' || status === 'sick' || status === 'duty';
}

export function ApelAttendanceTable({
  employees,
  totalEmployees,
  query,
  isAdmin,
}: ApelAttendanceTableProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(query.q);
  const [prevQueryQ, setPrevQueryQ] = useState(query.q);

  if (query.q !== prevQueryQ) {
    setPrevQueryQ(query.q);
    setSearchText(query.q);
  }

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<AttendanceDisplayStatus>('present');
  const [bulkReason, setBulkReason] = useState('');
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkServerErrorDismissed, setBulkServerErrorDismissed] = useState(false);

  const bulkFetcher = useFetcher<ApelActionData>();
  const isBulkPending = bulkFetcher.state !== 'idle';
  const [prevBulkData, setPrevBulkData] = useState(bulkFetcher.data);

  if (bulkFetcher.data !== prevBulkData) {
    setPrevBulkData(bulkFetcher.data);
    setBulkServerErrorDismissed(false);
    if (bulkFetcher.data?.intent === 'bulk-attendance' && bulkFetcher.data.ok) {
      setSelectedIds([]);
      setBulkReason('');
      setBulkError(null);
    }
  }

  const bulkServerError =
    !bulkServerErrorDismissed &&
    bulkFetcher.state === 'idle' &&
    bulkFetcher.data &&
    !bulkFetcher.data.ok &&
    bulkFetcher.data.intent === 'bulk-attendance'
      ? (bulkFetcher.data.fieldErrors?.reason ?? bulkFetcher.data.error)
      : null;
  const displayedBulkError = bulkError ?? bulkServerError;

  useApelActionFeedback({
    fetcher: bulkFetcher,
    intent: 'bulk-attendance',
    errorTitle: 'Gagal memperbarui presensi massal',
  });

  const hasActiveFilters = Boolean(query.q) || query.department !== null || query.status !== null;
  const visibleIds = employees.map((emp) => emp.id);
  const selectedSet = new Set(selectedIds.filter((id) => visibleIds.includes(id)));
  const allVisibleSelected = visibleIds.length > 0 && selectedSet.size === visibleIds.length;

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: searchText.trim() || null });
  }

  function handleClearSearch() {
    setSearchText('');
    updateParams({ q: null });
  }

  function handleResetFilters() {
    setSearchText('');
    setSearchParams(new URLSearchParams());
  }

  function toggleAllVisible(checked: boolean) {
    setSelectedIds(checked ? visibleIds : []);
  }

  function toggleSingleSelection(userId: string, checked: boolean) {
    setSelectedIds((prev) =>
      checked ? Array.from(new Set([...prev, userId])) : prev.filter((id) => id !== userId)
    );
  }

  function handleBulkSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const activeSelection = Array.from(selectedSet);
    const parsed = bulkAttendanceSchema.safeParse({
      userIds: activeSelection,
      status: bulkStatus,
      reason: bulkReason,
    });
    if (!parsed.success) {
      setBulkError(parsed.error.issues[0]?.message ?? 'Periksa kembali pilihan presensi massal.');
      return;
    }

    setBulkError(null);
    setBulkServerErrorDismissed(false);
    const formData = new FormData();
    formData.set('intent', 'bulk-attendance');
    for (const id of parsed.data.userIds) {
      formData.append('userIds', id);
    }
    formData.set('status', parsed.data.status);
    formData.set('reason', parsed.data.reason ?? '');
    void bulkFetcher.submit(formData, { method: 'post' });
  }

  return (
    <section
      className={`${DASHBOARD_PANEL_CLASS} space-y-4 sm:p-6`}
      aria-labelledby="apel-attendance-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="apel-attendance-heading"
            className="flex items-center gap-2 text-sm font-bold text-neutral-900 sm:text-base"
          >
            <Users aria-hidden="true" className="size-4 text-amber-600" />
            Daftar Presensi Pegawai
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {isAdmin
              ? 'Cari pegawai, ubah status per baris, atau centang beberapa pegawai untuk pembaruan massal.'
              : 'Menampilkan seluruh status kehadiran pegawai untuk kegiatan apel ini.'}
          </p>
        </div>
        <Badge className="border-transparent bg-neutral-100 text-neutral-800 tabular-nums">
          {employees.length}/{totalEmployees} Pegawai
        </Badge>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              type="text"
              enterKeyHint="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Cari nama pegawai atau NIP..."
              aria-label="Cari nama pegawai atau NIP"
              className="border-rule bg-paper h-9 rounded-xl pr-8 pl-9 text-xs sm:text-sm"
            />
            {searchText ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="text-muted-foreground hover:text-ink absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="outline"
            className="border-rule bg-paper h-9 rounded-xl px-3 text-xs font-semibold"
          >
            Cari
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={query.department ?? ALL_FILTER_VALUE}
            onValueChange={(value) =>
              updateParams({ department: value === ALL_FILTER_VALUE ? null : value })
            }
          >
            <SelectTrigger
              aria-label="Filter bagian"
              className="border-rule bg-paper h-9 w-48 rounded-xl text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>Semua Bagian</SelectItem>
              {departmentEnum.enumValues.map((dept) => (
                <SelectItem key={dept} value={dept}>
                  {DEPARTMENT_LABELS[dept]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={query.status ?? ALL_FILTER_VALUE}
            onValueChange={(value) =>
              updateParams({ status: value === ALL_FILTER_VALUE ? null : value })
            }
          >
            <SelectTrigger
              aria-label="Filter status kehadiran"
              className="border-rule bg-paper h-9 w-40 rounded-xl text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>Semua Status</SelectItem>
              {ALL_ATTENDANCE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {ATTENDANCE_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="text-muted-foreground hover:text-ink h-9 rounded-xl px-2.5 text-xs font-semibold"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {isAdmin && selectedSet.size > 0 ? (
        <form
          onSubmit={handleBulkSubmit}
          noValidate
          className="border-rule bg-paper flex flex-col gap-3 rounded-2xl border p-3.5 lg:flex-row lg:items-start lg:justify-between"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge className="bg-accent-amber/25 border-transparent font-bold text-neutral-900 tabular-nums">
              {selectedSet.size} Dipilih
            </Badge>
            <span className="font-semibold text-neutral-700">Tandai sebagai:</span>
            <Select
              value={bulkStatus}
              onValueChange={(value) => {
                const nextStatus = ALL_ATTENDANCE_STATUSES.find((status) => status === value);
                if (nextStatus) setBulkStatus(nextStatus);
                setBulkError(null);
                setBulkServerErrorDismissed(true);
              }}
            >
              <SelectTrigger
                aria-label="Status presensi massal"
                className="border-rule bg-paper-card h-9 w-44 rounded-lg text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_ATTENDANCE_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {ATTENDANCE_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-1 flex-wrap items-start gap-2 lg:justify-end">
            {requiresReason(bulkStatus) ? (
              <div className="min-w-52 flex-1 lg:max-w-xs">
                <Input
                  id="bulk-attendance-reason"
                  type="text"
                  value={bulkReason}
                  onChange={(event) => {
                    setBulkReason(event.target.value);
                    if (bulkError) setBulkError(null);
                    setBulkServerErrorDismissed(true);
                  }}
                  maxLength={MAX_APEL_REASON_LENGTH}
                  placeholder="Keterangan wajib (mis. Surat tugas)"
                  aria-label="Keterangan presensi massal"
                  aria-invalid={displayedBulkError ? 'true' : undefined}
                  aria-describedby={displayedBulkError ? 'bulk-attendance-reason-error' : undefined}
                  className={`border-rule bg-paper-card h-9 rounded-lg text-xs ${
                    displayedBulkError ? INPUT_ERROR_CLASS : ''
                  }`}
                />
                {displayedBulkError ? (
                  <p id="bulk-attendance-reason-error" role="alert" className={FIELD_ERROR_CLASS}>
                    {displayedBulkError}
                  </p>
                ) : null}
              </div>
            ) : displayedBulkError ? (
              <p
                id="bulk-attendance-reason-error"
                role="alert"
                className="text-xs font-semibold text-rose-500"
              >
                {displayedBulkError}
              </p>
            ) : null}

            <Button
              type="submit"
              size="sm"
              disabled={isBulkPending}
              className="h-9 rounded-xl bg-neutral-900 px-3.5 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              {isBulkPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  Menerapkan...
                </>
              ) : (
                <>
                  <Check aria-hidden="true" className="size-3.5" />
                  Terapkan
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isBulkPending}
              onClick={() => {
                setSelectedIds([]);
                setBulkError(null);
                setBulkServerErrorDismissed(true);
              }}
              className="h-9 rounded-xl text-xs"
            >
              Batal
            </Button>
          </div>
        </form>
      ) : null}

      <div
        role="region"
        aria-label="Gulir tabel daftar presensi pegawai"
        tabIndex={0}
        className="border-rule focus-visible:outline-ring relative overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table className="min-w-190 text-xs">
          <TableHeader className="bg-neutral-100/80">
            <TableRow className="border-rule hover:bg-transparent">
              {isAdmin ? (
                <TableHead className="w-10 py-3.5 pl-4">
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={(checked) => toggleAllVisible(checked === true)}
                    aria-label="Pilih semua pegawai yang ditampilkan"
                  />
                </TableHead>
              ) : null}
              <TableHead
                className={`text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase ${
                  isAdmin ? '' : 'pl-4'
                }`}
              >
                Pegawai
              </TableHead>
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                NIP
              </TableHead>
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                Bagian
              </TableHead>
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                Status
              </TableHead>
              <TableHead
                className={`text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase ${
                  isAdmin ? '' : 'pr-4'
                }`}
              >
                Keterangan
              </TableHead>
              {isAdmin ? (
                <TableHead className="text-muted-foreground text-xs-tight py-3.5 pr-4 text-right font-bold tracking-wide uppercase">
                  Aksi
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-rule divide-y">
            {employees.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={isAdmin ? 7 : 5} className="p-0">
                  <Empty className="border-0 py-8 whitespace-normal md:py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm font-bold">
                        {hasActiveFilters ? 'Pegawai Tidak Ditemukan' : 'Belum Ada Pegawai Aktif'}
                      </EmptyTitle>
                      <EmptyDescription className="text-xs">
                        {hasActiveFilters
                          ? 'Tidak ada pegawai yang cocok dengan filter pencarian atau status saat ini.'
                          : 'Belum ada data pegawai aktif yang tercatat untuk presensi apel.'}
                      </EmptyDescription>
                    </EmptyHeader>
                    {hasActiveFilters ? (
                      <EmptyContent>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="border-rule bg-paper rounded-xl text-xs font-semibold hover:bg-neutral-100"
                        >
                          <RotateCcw aria-hidden="true" className="size-3.5" />
                          Reset Filter
                        </Button>
                      </EmptyContent>
                    ) : null}
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              employees.map((employee) => (
                <AttendanceTableRow
                  key={`${employee.id}-${employee.status ?? 'unset'}-${employee.reason ?? ''}-${employee.updatedAt ?? 0}`}
                  employee={employee}
                  isAdmin={isAdmin}
                  selected={selectedSet.has(employee.id)}
                  onToggleSelect={(checked) => toggleSingleSelection(employee.id, checked)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

interface AttendanceTableRowProps {
  employee: ApelAttendanceRowItem;
  isAdmin: boolean;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
}

function AttendanceTableRow({
  employee,
  isAdmin,
  selected,
  onToggleSelect,
}: AttendanceTableRowProps) {
  const fetcher = useFetcher<ApelActionData>();

  const savedStatus: AttendanceDisplayStatus = employee.status ?? 'unset';
  const [draftStatus, setDraftStatus] = useState<AttendanceDisplayStatus>(savedStatus);
  const [draftReason, setDraftReason] = useState(employee.reason ?? '');
  const [rowError, setRowError] = useState<string | null>(null);
  const [rowServerErrorDismissed, setRowServerErrorDismissed] = useState(false);
  const [prevRowData, setPrevRowData] = useState(fetcher.data);

  if (fetcher.data !== prevRowData) {
    setPrevRowData(fetcher.data);
    setRowServerErrorDismissed(false);
  }

  const isPending = fetcher.state !== 'idle';
  const rowServerError =
    !rowServerErrorDismissed &&
    fetcher.state === 'idle' &&
    fetcher.data &&
    !fetcher.data.ok &&
    fetcher.data.intent === 'update-attendance'
      ? (fetcher.data.fieldErrors?.reason ?? fetcher.data.error)
      : null;
  const displayedRowError = rowError ?? rowServerError;

  useApelActionFeedback({
    fetcher,
    intent: 'update-attendance',
    errorTitle: 'Gagal menyimpan presensi',
  });

  function submitUpdate(nextStatus: AttendanceDisplayStatus, nextReason: string) {
    const parsed = updateAttendanceSchema.safeParse({
      userId: employee.id,
      status: nextStatus,
      reason: nextReason,
    });
    if (!parsed.success) {
      setRowError(parsed.error.issues[0]?.message ?? 'Periksa keterangan kehadiran.');
      return;
    }

    setRowError(null);
    setRowServerErrorDismissed(false);
    const formData = new FormData();
    formData.set('intent', 'update-attendance');
    formData.set('userId', parsed.data.userId);
    formData.set('status', parsed.data.status);
    formData.set('reason', parsed.data.reason ?? '');
    void fetcher.submit(formData, { method: 'post' });
  }

  function handleStatusChange(nextValue: string) {
    const nextStatus = ALL_ATTENDANCE_STATUSES.find((status) => status === nextValue) ?? 'unset';
    setDraftStatus(nextStatus);
    setRowError(null);
    setRowServerErrorDismissed(true);

    if (!requiresReason(nextStatus)) {
      setDraftReason('');
      submitUpdate(nextStatus, '');
    }
  }

  function handleReasonSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    submitUpdate(draftStatus, draftReason);
  }

  const departmentLabel = employee.department
    ? DEPARTMENT_LABELS[employee.department]
    : UNASSIGNED_DEPARTMENT_LABEL;

  const needsReasonSave =
    requiresReason(draftStatus) &&
    (draftStatus !== savedStatus || draftReason.trim() !== (employee.reason ?? '').trim());

  return (
    <TableRow className="border-rule hover:bg-paper/80 transition-colors duration-150">
      {isAdmin ? (
        <TableCell className="py-3.5 pl-4 align-middle">
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onToggleSelect(checked === true)}
            aria-label={`Pilih ${employee.fullName}`}
          />
        </TableCell>
      ) : null}
      <th
        scope="row"
        className={`p-2 py-3.5 text-left align-middle font-normal ${isAdmin ? '' : 'pl-4'}`}
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="text-xs-tight grid size-8 shrink-0 place-items-center rounded-full bg-neutral-900 font-bold text-white"
          >
            {getInitials(employee.fullName)}
          </span>
          <div className="min-w-0">
            <p className="font-bold text-neutral-900">{employee.fullName}</p>
            <p className="text-muted-foreground text-xs-tight">
              {employee.position ?? departmentLabel}
              {employee.isDeleted ? ' · Akun dihapus' : !employee.isActive ? ' · Nonaktif' : ''}
            </p>
          </div>
        </div>
      </th>
      <TableCell className="py-3.5 font-medium whitespace-nowrap text-neutral-700 tabular-nums">
        {employee.nip ?? '-'}
      </TableCell>
      <TableCell className="py-3.5 whitespace-nowrap">
        {employee.department ? (
          <Badge className={DEPARTMENT_BADGE_CLASS[employee.department]}>
            {DEPARTMENT_LABELS[employee.department]}
          </Badge>
        ) : (
          <span className="text-muted-foreground">{UNASSIGNED_DEPARTMENT_LABEL}</span>
        )}
      </TableCell>
      <TableCell className="py-3.5 whitespace-nowrap">
        {isAdmin ? (
          <Select value={draftStatus} onValueChange={handleStatusChange} disabled={isPending}>
            <SelectTrigger
              aria-label={`Status kehadiran ${employee.fullName}`}
              className="border-rule bg-paper h-8 w-40 rounded-lg text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_ATTENDANCE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {ATTENDANCE_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge className={ATTENDANCE_BADGE_CLASS[savedStatus]}>
            {ATTENDANCE_SHORT_LABELS[savedStatus]}
          </Badge>
        )}
      </TableCell>
      <TableCell className={`py-3.5 ${isAdmin ? '' : 'pr-4'}`}>
        {isAdmin ? (
          requiresReason(draftStatus) ? (
            <form onSubmit={handleReasonSubmit} noValidate className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Input
                  id={`attendance-reason-${employee.id}`}
                  type="text"
                  value={draftReason}
                  disabled={isPending}
                  onChange={(event) => {
                    setDraftReason(event.target.value);
                    if (rowError) setRowError(null);
                    setRowServerErrorDismissed(true);
                  }}
                  maxLength={MAX_APEL_REASON_LENGTH}
                  placeholder="Isi keterangan..."
                  aria-label={`Keterangan untuk ${employee.fullName}`}
                  aria-invalid={displayedRowError ? 'true' : undefined}
                  aria-describedby={
                    displayedRowError ? `attendance-reason-error-${employee.id}` : undefined
                  }
                  className={`border-rule bg-paper h-8 min-w-44 rounded-lg text-xs ${
                    displayedRowError ? INPUT_ERROR_CLASS : ''
                  }`}
                />
                {needsReasonSave ? (
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPending}
                    className="h-8 shrink-0 rounded-lg bg-neutral-900 px-2.5 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    {isPending ? (
                      <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                    ) : (
                      'Simpan'
                    )}
                  </Button>
                ) : null}
              </div>
              {displayedRowError ? (
                <p
                  id={`attendance-reason-error-${employee.id}`}
                  role="alert"
                  className={FIELD_ERROR_CLASS}
                >
                  {displayedRowError}
                </p>
              ) : null}
            </form>
          ) : (
            <span className="text-muted-foreground flex items-center gap-1.5">
              {isPending ? <Loader2 aria-hidden="true" className="size-3 animate-spin" /> : null}—
            </span>
          )
        ) : (
          <span className="text-neutral-700">{employee.reason || '—'}</span>
        )}
      </TableCell>
      {isAdmin ? (
        <TableCell className="py-3.5 pr-4 text-right whitespace-nowrap">
          {employee.isDeleted ? (
            <span className="text-muted-foreground text-xs-tight">—</span>
          ) : (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-rule bg-paper-card h-8 rounded-lg px-2.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100"
            >
              <Link
                to={`${DASHBOARD_LINKS.users.href}/${employee.slug}`}
                aria-label={`Lihat detail ${employee.fullName}`}
              >
                <Eye aria-hidden="true" className="size-3.5" />
                Detail
              </Link>
            </Button>
          )}
        </TableCell>
      ) : null}
    </TableRow>
  );
}

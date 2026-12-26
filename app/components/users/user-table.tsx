import { useState } from 'react';
import type { SubmitEvent } from 'react';

import { type EmployeeType, departmentEnum, employeeTypeEnum } from '@/db/schema/schema';
import { Link, useSearchParams } from 'react-router';

import { getInitials } from '@/lib/utils';

import { DEPARTMENT_BADGE_CLASS } from '@/components/shared/department-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

import type { UserListQuery, UserListRow } from '@/types/users';

import { ALL_FILTER_VALUE, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/table';
import {
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  UNASSIGNED_DEPARTMENT_LABEL,
} from '@/constants/users';

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';

const EMPLOYEE_TYPE_BADGE_CLASS: Record<EmployeeType, string> = {
  pns: 'border-transparent bg-emerald-100 text-emerald-900',
  pppk: 'border-transparent bg-sky-100 text-sky-900',
  non_asn: 'border-transparent bg-neutral-100 text-neutral-800',
};

interface UserTableProps {
  items: UserListRow[];
  totalFiltered: number;
  totalPages: number;
  query: UserListQuery;
  onEdit: (user: UserListRow) => void;
  onResetPassword: (user: UserListRow) => void;
  onToggleStatus: (user: UserListRow) => void;
  onDelete: (user: UserListRow) => void;
}

export function UserTable({
  items,
  totalFiltered,
  totalPages,
  query,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onDelete,
}: UserTableProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(query.q);
  const [prevQueryQ, setPrevQueryQ] = useState(query.q);

  if (query.q !== prevQueryQ) {
    setPrevQueryQ(query.q);
    setSearchText(query.q);
  }

  const hasActiveFilters = Boolean(query.q || query.department || query.employeeType);
  const startIndex = totalFiltered === 0 ? 0 : (query.page - 1) * query.limit + 1;
  const endIndex = Math.min(query.page * query.limit, totalFiltered);

  function updateParams(updates: Record<string, string | null>, resetPage = false) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage) {
      next.delete('page');
    }
    if (next.get('limit') === String(DEFAULT_PAGE_SIZE)) {
      next.delete('limit');
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: searchText.trim() || null }, true);
  }

  function handleClearSearch() {
    setSearchText('');
    updateParams({ q: null }, true);
  }

  function handleResetFilters() {
    setSearchText('');
    const next = new URLSearchParams();
    if (query.limit !== DEFAULT_PAGE_SIZE) {
      next.set('limit', String(query.limit));
    }
    setSearchParams(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2"
            />
            <Input
              type="text"
              enterKeyHint="search"
              name="q"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari nama atau NIP..."
              aria-label="Cari nama pegawai atau NIP"
              className="border-rule bg-paper h-9 rounded-xl pr-8 pl-8 text-xs"
            />
            {searchText ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="text-muted-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-sm p-0.5 transition-colors hover:text-neutral-900"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="border-rule bg-paper h-9 shrink-0 rounded-xl px-3 text-xs font-semibold text-neutral-900 hover:bg-neutral-100"
          >
            Cari
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={query.department ?? ALL_FILTER_VALUE}
            onValueChange={(value) =>
              updateParams({ department: value === ALL_FILTER_VALUE ? null : value }, true)
            }
          >
            <SelectTrigger
              aria-label="Filter bagian atau unit kerja"
              className="border-rule bg-paper h-9 w-full rounded-xl sm:w-52"
            >
              <SelectValue placeholder="Semua Bagian" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>Semua Bagian</SelectItem>
              {departmentEnum.enumValues.map((department) => (
                <SelectItem key={department} value={department}>
                  {DEPARTMENT_LABELS[department]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={query.employeeType ?? ALL_FILTER_VALUE}
            onValueChange={(value) =>
              updateParams({ employeeType: value === ALL_FILTER_VALUE ? null : value }, true)
            }
          >
            <SelectTrigger
              aria-label="Filter status kepegawaian"
              className="border-rule bg-paper h-9 w-full rounded-xl sm:w-36"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>Semua Status</SelectItem>
              {employeeTypeEnum.enumValues.map((employeeType) => (
                <SelectItem key={employeeType} value={employeeType}>
                  {EMPLOYEE_TYPE_LABELS[employeeType]}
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
              className="h-9 rounded-xl px-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      <div
        role="region"
        aria-label="Gulir tabel daftar pengguna"
        tabIndex={0}
        className="border-rule focus-visible:outline-ring overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table className="min-w-176 text-sm whitespace-nowrap" aria-labelledby="users-list-heading">
          <TableHeader className="bg-neutral-100/80">
            <TableRow className="hover:bg-neutral-100/80">
              <TableHead className="h-11 pr-2.5 pl-4 text-xs">Pegawai</TableHead>
              <TableHead className="h-11 px-2.5 text-xs">NIP</TableHead>
              <TableHead className="h-11 px-2.5 text-xs">Kepegawaian</TableHead>
              <TableHead className="h-11 px-2.5 text-xs">Bagian</TableHead>
              <TableHead className="h-11 px-2.5 text-xs">Status</TableHead>
              <TableHead className="h-11 pr-4 pl-2.5 text-right text-xs">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <Empty className="border-0 py-8 whitespace-normal md:py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm font-bold">
                        {hasActiveFilters ? 'Pengguna Tidak Ditemukan' : 'Belum Ada Data Pengguna'}
                      </EmptyTitle>
                      <EmptyDescription className="text-xs">
                        {hasActiveFilters
                          ? 'Tidak ada pengguna yang cocok dengan pencarian atau filter saat ini.'
                          : 'Belum ada data pengguna. Klik "Tambah Pengguna" untuk menambahkan akun baru.'}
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
              items.map((user) => (
                <TableRow key={user.id}>
                  <th scope="row" className="py-4 pr-2.5 pl-4 text-left align-middle font-normal">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-xl bg-neutral-900 text-xs font-extrabold text-white"
                      >
                        {getInitials(user.fullName)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`/dashboard/users/${user.slug}`}
                          className="block max-w-44 truncate text-sm font-bold text-neutral-900 hover:underline 2xl:max-w-56"
                        >
                          {user.fullName}
                        </Link>
                        <span className="text-muted-foreground block truncate text-xs">
                          @{user.username}
                        </span>
                      </div>
                    </div>
                  </th>

                  <TableCell className="px-2.5 py-4 text-sm font-medium text-neutral-800 tabular-nums">
                    {user.nip ?? '-'}
                  </TableCell>

                  <TableCell className="px-2.5 py-4">
                    <Badge
                      className={`px-2.5 py-1 text-xs ${EMPLOYEE_TYPE_BADGE_CLASS[user.employeeType]}`}
                    >
                      {EMPLOYEE_TYPE_LABELS[user.employeeType]}
                    </Badge>
                  </TableCell>

                  <TableCell className="px-2.5 py-4 whitespace-normal">
                    {user.department ? (
                      <Badge
                        className={`px-2.5 py-1 text-left text-xs leading-snug ${DEPARTMENT_BADGE_CLASS[user.department]}`}
                      >
                        {DEPARTMENT_LABELS[user.department]}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground block text-sm leading-snug font-medium">
                        {UNASSIGNED_DEPARTMENT_LABEL}
                      </span>
                    )}
                  </TableCell>

                  <TableCell className="px-2.5 py-4">
                    <Badge
                      className={
                        user.isActive
                          ? 'border-transparent bg-emerald-100 px-2.5 py-1 text-xs text-emerald-900'
                          : 'border-transparent bg-rose-100 px-2.5 py-1 text-xs text-rose-800'
                      }
                    >
                      {user.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </TableCell>

                  <TableCell className="py-4 pr-4 pl-2.5 text-right">
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Aksi untuk ${user.fullName}`}
                          className="border-rule bg-paper-card size-9 rounded-lg text-neutral-800 hover:bg-neutral-100"
                        >
                          <MoreHorizontal aria-hidden="true" className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="border-rule bg-paper-card w-48 rounded-xl p-1 shadow-lg"
                      >
                        <DropdownMenuItem asChild className="rounded-lg focus:bg-neutral-100">
                          <Link to={`/dashboard/users/${user.slug}`}>
                            <Eye aria-hidden="true" className="size-3.5 text-neutral-600" />
                            Lihat Detail
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => onEdit(user)}
                          className="rounded-lg focus:bg-neutral-100"
                        >
                          <Pencil aria-hidden="true" className="size-3.5 text-neutral-600" />
                          Edit Pengguna
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => onResetPassword(user)}
                          className="rounded-lg focus:bg-neutral-100"
                        >
                          <KeyRound aria-hidden="true" className="size-3.5 text-amber-600" />
                          Reset Password
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => onToggleStatus(user)}
                          className="rounded-lg focus:bg-neutral-100"
                        >
                          {user.isActive ? (
                            <>
                              <UserX aria-hidden="true" className="size-3.5 text-amber-600" />
                              Nonaktifkan Akun
                            </>
                          ) : (
                            <>
                              <UserCheck aria-hidden="true" className="size-3.5 text-emerald-700" />
                              Aktifkan Akun
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-rule" />
                        <DropdownMenuItem
                          onSelect={() => onDelete(user)}
                          className="rounded-lg font-semibold text-rose-700 focus:bg-rose-50 focus:text-rose-700"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          Hapus Pengguna
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 pt-1 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground tabular-nums">
          {totalFiltered === 0 ? (
            'Menampilkan 0 pengguna'
          ) : (
            <>
              Menampilkan <strong className="text-neutral-900">{startIndex}</strong>–
              <strong className="text-neutral-900">{endIndex}</strong> dari{' '}
              <strong className="text-neutral-900">{totalFiltered}</strong> pengguna
            </>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground whitespace-nowrap">Baris per halaman</span>
            <Select
              value={String(query.limit)}
              onValueChange={(value) => updateParams({ limit: value }, true)}
            >
              <SelectTrigger
                aria-label="Jumlah baris per halaman"
                className="border-rule bg-paper h-9 w-19 rounded-lg text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="font-semibold whitespace-nowrap text-neutral-700 tabular-nums">
            Halaman {query.page} dari {totalPages}
          </span>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={query.page <= 1}
              aria-label="Halaman sebelumnya"
              onClick={() => updateParams({ page: query.page > 2 ? String(query.page - 1) : null })}
              className="border-rule bg-paper-card size-9 rounded-lg hover:bg-neutral-100"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={query.page >= totalPages}
              aria-label="Halaman berikutnya"
              onClick={() => updateParams({ page: String(query.page + 1) })}
              className="border-rule bg-paper-card size-9 rounded-lg hover:bg-neutral-100"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

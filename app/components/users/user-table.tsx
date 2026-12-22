import { useState } from 'react';
import type { SubmitEvent } from 'react';

import {
  type Department,
  type EmployeeType,
  departmentEnum,
  employeeTypeEnum,
} from '@/db/schema/schema';
import type { UserListQuery } from '@/schema/user-management';
import { Link, useSearchParams } from 'react-router';

import type { UserListRow } from '@/lib/users.server';
import { getInitials } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

import {
  ALL_FILTER_VALUE,
  DEFAULT_USER_PAGE_SIZE,
  DEPARTMENT_LABELS,
  EMPLOYEE_TYPE_LABELS,
  USER_PAGE_SIZE_OPTIONS,
  USER_ROLE_LABELS,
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
  X,
} from 'lucide-react';

const DEPARTMENT_BADGE_CLASS: Record<Department, string> = {
  general_affairs: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  parliamentary_legal: 'border-indigo-200 bg-indigo-100 text-indigo-900',
  budget_oversight: 'border-amber-200 bg-amber-100 text-amber-900',
};

const EMPLOYEE_TYPE_BADGE_CLASS: Record<EmployeeType, string> = {
  pns: 'border-transparent bg-emerald-100 text-emerald-900',
  pppk: 'border-transparent bg-sky-100 text-sky-900',
  non_asn: 'border-transparent bg-cream-sand text-stone-800',
};

interface UserTableProps {
  items: UserListRow[];
  totalFiltered: number;
  totalPages: number;
  query: UserListQuery;
  currentUserId: string;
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
  currentUserId,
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
    if (next.get('limit') === String(DEFAULT_USER_PAGE_SIZE)) {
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
    if (query.limit !== DEFAULT_USER_PAGE_SIZE) {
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
              type="search"
              name="q"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari nama atau NIP..."
              aria-label="Cari nama pegawai atau NIP"
              className="border-cream-border bg-paper h-9 rounded-xl pr-8 pl-8 text-xs"
            />
            {searchText ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="text-muted-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-sm p-0.5 transition-colors hover:text-stone-900"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="border-cream-border bg-cream-sand hover:bg-cream-hover h-9 shrink-0 rounded-xl px-3 text-xs font-semibold text-stone-900"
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
              className="border-cream-border bg-paper h-9 w-full rounded-xl sm:w-52"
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
              className="border-cream-border bg-paper h-9 w-full rounded-xl sm:w-36"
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
              className="hover:bg-cream-sand h-9 rounded-xl px-2.5 text-xs font-semibold text-stone-700"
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
        className="border-cream-border focus-visible:outline-ring overflow-x-auto rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table className="min-w-200 whitespace-nowrap" aria-labelledby="users-list-heading">
          <TableHeader className="bg-cream-sand">
            <TableRow className="hover:bg-cream-sand">
              <TableHead>Pegawai</TableHead>
              <TableHead>NIP</TableHead>
              <TableHead>Status Kepegawaian</TableHead>
              <TableHead>Bagian / Jabatan</TableHead>
              <TableHead>Peran & Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-12 text-center text-stone-600">
                  {hasActiveFilters
                    ? 'Tidak ada pengguna yang cocok dengan pencarian atau filter saat ini.'
                    : 'Belum ada data pengguna. Klik "Tambah Pengguna" untuk menambahkan akun baru.'}
                </TableCell>
              </TableRow>
            ) : (
              items.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-900 text-xs font-extrabold text-white"
                        >
                          {getInitials(user.fullName)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`/dashboard/users/${user.slug}`}
                            className="block max-w-56 truncate font-bold text-stone-900 hover:text-emerald-800 hover:underline"
                          >
                            {user.fullName}
                          </Link>
                          <span className="text-muted-foreground block truncate text-xs">
                            @{user.username}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="font-medium text-stone-800 tabular-nums">
                      {user.nip ?? '-'}
                    </TableCell>

                    <TableCell>
                      <Badge className={EMPLOYEE_TYPE_BADGE_CLASS[user.employeeType]}>
                        {EMPLOYEE_TYPE_LABELS[user.employeeType]}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-1">
                        {user.department ? (
                          <Badge className={DEPARTMENT_BADGE_CLASS[user.department]}>
                            {DEPARTMENT_LABELS[user.department]}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground block font-medium">
                            Lintas Bagian / Sekretariat
                          </span>
                        )}
                        {user.position ? (
                          <span className="block max-w-56 truncate text-xs text-stone-600">
                            {user.position}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          className={
                            user.role === 'admin'
                              ? 'border-transparent bg-stone-900 text-white'
                              : 'bg-cream-sand border-transparent text-stone-800'
                          }
                        >
                          {USER_ROLE_LABELS[user.role]}
                        </Badge>
                        <Badge
                          className={
                            user.isActive
                              ? 'border-transparent bg-emerald-100 text-emerald-900'
                              : 'border-transparent bg-rose-100 text-rose-800'
                          }
                        >
                          {user.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Aksi untuk ${user.fullName}`}
                            className="border-cream-border bg-cream-surface hover:bg-cream-hover size-8 rounded-lg text-stone-800"
                          >
                            <MoreHorizontal aria-hidden="true" className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="border-cream-border bg-cream-surface w-48 rounded-xl p-1 shadow-lg"
                        >
                          <DropdownMenuItem asChild className="focus:bg-cream-hover rounded-lg">
                            <Link to={`/dashboard/users/${user.slug}`}>
                              <Eye aria-hidden="true" className="size-3.5 text-stone-600" />
                              Lihat Detail
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => onEdit(user)}
                            className="focus:bg-cream-hover rounded-lg"
                          >
                            <Pencil aria-hidden="true" className="size-3.5 text-stone-600" />
                            Edit Pengguna
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => onResetPassword(user)}
                            className="focus:bg-cream-hover rounded-lg"
                          >
                            <KeyRound aria-hidden="true" className="size-3.5 text-amber-600" />
                            Reset Password
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isSelf && user.isActive}
                            onSelect={() => onToggleStatus(user)}
                            className="focus:bg-cream-hover rounded-lg"
                          >
                            {user.isActive ? (
                              <>
                                <UserX aria-hidden="true" className="size-3.5 text-amber-600" />
                                Nonaktifkan Akun
                              </>
                            ) : (
                              <>
                                <UserCheck
                                  aria-hidden="true"
                                  className="size-3.5 text-emerald-700"
                                />
                                Aktifkan Akun
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-cream-border" />
                          <DropdownMenuItem
                            disabled={isSelf}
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
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 pt-1 text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground tabular-nums">
          {totalFiltered === 0 ? (
            'Menampilkan 0 pengguna'
          ) : (
            <>
              Menampilkan <strong className="text-stone-900">{startIndex}</strong>–
              <strong className="text-stone-900">{endIndex}</strong> dari{' '}
              <strong className="text-stone-900">{totalFiltered}</strong> pengguna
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
                className="border-cream-border bg-paper h-8 w-18 rounded-lg"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {USER_PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="font-semibold whitespace-nowrap text-stone-700 tabular-nums">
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
              className="border-cream-border bg-cream-surface hover:bg-cream-hover size-8 rounded-lg"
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
              className="border-cream-border bg-cream-surface hover:bg-cream-hover size-8 rounded-lg"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

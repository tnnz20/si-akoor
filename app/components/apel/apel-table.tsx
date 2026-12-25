import { type SubmitEvent, useState } from 'react';

import { Link, useSearchParams } from 'react-router';

import { formatApelDate, formatApelWeekday, formatFileSize } from '@/lib/apel';

import { AttendanceSummaryBadges } from '@/components/apel/attendance-summary-badges';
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

import type { ApelListQuery, ApelSessionListItem } from '@/types/apel';

import {
  APEL_PERIOD_LABELS,
  APEL_PERIOD_VALUES,
  APEL_SESSION_STATUS_LABELS,
  TRANSCRIPT_STATUS_LABELS,
} from '@/constants/apel';
import { DASHBOARD_LINKS } from '@/constants/navigation';
import { ALL_FILTER_VALUE, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/table';

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileAudio,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface ApelTableProps {
  items: ApelSessionListItem[];
  totalFiltered: number;
  totalPages: number;
  query: ApelListQuery;
  isAdmin: boolean;
  onEdit?: (session: ApelSessionListItem) => void;
  onToggleStatus?: (session: ApelSessionListItem) => void;
  onDelete?: (session: ApelSessionListItem) => void;
}

export function ApelTable({
  items,
  totalFiltered,
  totalPages,
  query,
  isAdmin,
  onEdit,
  onToggleStatus,
  onDelete,
}: ApelTableProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(query.q);
  const [prevQueryQ, setPrevQueryQ] = useState(query.q);

  if (query.q !== prevQueryQ) {
    setPrevQueryQ(query.q);
    setSearchText(query.q);
  }

  const hasActiveFilters = Boolean(query.q) || query.period !== 'all' || query.status !== null;
  const startRow = totalFiltered === 0 ? 0 : (query.page - 1) * query.limit + 1;
  const endRow = Math.min(query.page * query.limit, totalFiltered);

  function updateParams(updates: Record<string, string | null>, resetPage = false) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage || next.get('page') === '1') next.delete('page');
    if (next.get('period') === 'all') next.delete('period');
    if (next.get('limit') === String(DEFAULT_PAGE_SIZE)) next.delete('limit');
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
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              type="text"
              enterKeyHint="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Cari judul apel..."
              aria-label="Cari judul apel"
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
            value={query.period}
            onValueChange={(value) =>
              updateParams({ period: value === 'all' ? null : value }, true)
            }
          >
            <SelectTrigger
              aria-label="Filter periode apel"
              className="border-rule bg-paper h-9 w-40 rounded-xl text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {APEL_PERIOD_VALUES.map((period) => (
                <SelectItem key={period} value={period}>
                  {APEL_PERIOD_LABELS[period]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isAdmin ? (
            <Select
              value={query.status ?? ALL_FILTER_VALUE}
              onValueChange={(value) =>
                updateParams({ status: value === ALL_FILTER_VALUE ? null : value }, true)
              }
            >
              <SelectTrigger
                aria-label="Filter status publikasi"
                className="border-rule bg-paper h-9 w-40 rounded-xl text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER_VALUE}>Semua Status</SelectItem>
                <SelectItem value="draft">{APEL_SESSION_STATUS_LABELS.draft}</SelectItem>
                <SelectItem value="published">{APEL_SESSION_STATUS_LABELS.published}</SelectItem>
              </SelectContent>
            </Select>
          ) : null}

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

      <div
        role="region"
        aria-label="Gulir tabel daftar kegiatan apel"
        tabIndex={0}
        className="border-rule focus-visible:outline-ring relative overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table className="min-w-190 text-xs">
          <TableHeader className="bg-neutral-100/80">
            <TableRow className="border-rule hover:bg-transparent">
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 pl-4 font-bold tracking-wide uppercase">
                Judul & Tanggal Apel
              </TableHead>
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                Audio & Transkrip
              </TableHead>
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                Kehadiran
              </TableHead>
              {isAdmin ? (
                <TableHead className="text-muted-foreground text-xs-tight py-3.5 font-bold tracking-wide uppercase">
                  Status
                </TableHead>
              ) : null}
              <TableHead className="text-muted-foreground text-xs-tight py-3.5 pr-4 text-right font-bold tracking-wide uppercase">
                Aksi
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-rule divide-y">
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={isAdmin ? 5 : 4} className="p-0">
                  <Empty className="border-0 py-8 whitespace-normal md:py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CalendarDays aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm font-bold">
                        {hasActiveFilters
                          ? 'Tidak Ada Hasil yang Cocok'
                          : 'Belum Ada Kegiatan Apel'}
                      </EmptyTitle>
                      <EmptyDescription className="text-xs">
                        {hasActiveFilters
                          ? 'Tidak ada kegiatan apel yang cocok dengan pencarian atau filter saat ini.'
                          : isAdmin
                            ? 'Belum ada kegiatan apel. Klik "Tambah Kegiatan Apel" untuk mulai mencatat.'
                            : 'Belum ada kegiatan apel yang dipublikasikan.'}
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
              items.map((item) => (
                <TableRow
                  key={item.id}
                  className="border-rule hover:bg-paper/80 transition-colors duration-150"
                >
                  <th scope="row" className="p-2 py-3.5 pl-4 text-left align-middle font-normal">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="bg-accent-amber/20 grid size-9 shrink-0 place-items-center rounded-xl text-neutral-900"
                      >
                        <CalendarDays className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`${DASHBOARD_LINKS.apel.href}/${item.id}`}
                          className="block max-w-60 truncate font-bold text-neutral-900 hover:underline"
                        >
                          {item.title}
                        </Link>
                        <span className="text-muted-foreground block text-xs">
                          {formatApelWeekday(item.apelDate)}, {formatApelDate(item.apelDate)}
                        </span>
                      </div>
                    </div>
                  </th>
                  <TableCell className="py-3.5">
                    {item.hasAudio ? (
                      <div className="flex items-center gap-2">
                        <FileAudio aria-hidden="true" className="size-4 shrink-0 text-amber-600" />
                        <div className="min-w-0">
                          <span className="block max-w-44 truncate font-semibold text-neutral-900">
                            {item.audioName ?? 'Rekaman apel'}
                          </span>
                          <span className="text-muted-foreground text-xs-tight block tabular-nums">
                            {item.audioSize !== null ? formatFileSize(item.audioSize) : '-'} ·{' '}
                            {TRANSCRIPT_STATUS_LABELS[item.transcriptStatus]}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Belum ada rekaman</span>
                    )}
                  </TableCell>
                  <TableCell className="py-3.5">
                    <AttendanceSummaryBadges counts={item.counts} total={item.counts.total} />
                  </TableCell>
                  {isAdmin ? (
                    <TableCell className="py-3.5 whitespace-nowrap">
                      <Badge
                        className={
                          item.status === 'published'
                            ? 'border-transparent bg-emerald-100 text-emerald-800'
                            : 'bg-accent-amber/25 border-transparent text-neutral-900'
                        }
                      >
                        {APEL_SESSION_STATUS_LABELS[item.status]}
                      </Badge>
                    </TableCell>
                  ) : null}
                  <TableCell className="py-3.5 pr-4 text-right whitespace-nowrap">
                    {isAdmin ? (
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Aksi untuk ${item.title}`}
                            className="size-8 rounded-lg hover:bg-neutral-100"
                          >
                            <MoreHorizontal aria-hidden="true" className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="border-rule w-52 rounded-xl">
                          <DropdownMenuItem asChild>
                            <Link to={`${DASHBOARD_LINKS.apel.href}/${item.id}`}>
                              <Eye aria-hidden="true" className="size-4" />
                              Lihat Detail & Presensi
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onEdit?.(item)}>
                            <Pencil aria-hidden="true" className="size-4" />
                            Edit Apel
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onToggleStatus?.(item)}>
                            {item.status === 'published' ? (
                              <>
                                <EyeOff aria-hidden="true" className="size-4" />
                                Kembalikan ke Draf
                              </>
                            ) : (
                              <>
                                <Eye aria-hidden="true" className="size-4" />
                                Publikasikan
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => onDelete?.(item)}
                            className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                            Hapus
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="border-rule bg-paper-card h-8 rounded-lg px-3 text-xs font-semibold hover:bg-neutral-100"
                      >
                        <Link to={`${DASHBOARD_LINKS.apel.href}/${item.id}`}>
                          <Eye aria-hidden="true" className="size-3.5" />
                          Lihat Detail
                        </Link>
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-neutral-600">
        <p className="tabular-nums">
          Menampilkan{' '}
          <strong className="text-neutral-900">
            {startRow}–{endRow}
          </strong>{' '}
          dari <strong className="text-neutral-900">{totalFiltered}</strong> kegiatan apel
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span>Baris per halaman</span>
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

          <div className="flex items-center gap-1.5 tabular-nums">
            <span>
              Halaman {query.page} dari {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={query.page <= 1}
              onClick={() =>
                updateParams({ page: query.page - 1 <= 1 ? null : String(query.page - 1) })
              }
              aria-label="Halaman sebelumnya"
              className="border-rule bg-paper-card size-8 rounded-lg"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={query.page >= totalPages}
              onClick={() => updateParams({ page: String(query.page + 1) })}
              aria-label="Halaman berikutnya"
              className="border-rule bg-paper-card size-8 rounded-lg"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

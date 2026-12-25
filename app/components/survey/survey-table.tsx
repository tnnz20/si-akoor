import { type SubmitEvent, useState } from 'react';

import { departmentEnum } from '@/db/schema/schema';
import { Link, useSearchParams } from 'react-router';

import { formatUnixTimestamp, getInitials } from '@/lib/utils';

import { DEPARTMENT_BADGE_CLASS } from '@/components/shared/department-badge';
import { SURVEY_RATING_BADGE_CLASS } from '@/components/survey/survey-display';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

import type { SurveyListQuery, SurveyResponseListItem } from '@/types/survey';

import {
  SURVEY_ASPECT_LABELS,
  SURVEY_PERIOD_LABELS,
  SURVEY_PERIOD_VALUES,
  SURVEY_RATING_LABELS,
  SURVEY_RATING_VALUES,
} from '@/constants/survey';
import { ALL_FILTER_VALUE, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/table';
import { DEPARTMENT_LABELS, UNASSIGNED_DEPARTMENT_LABEL } from '@/constants/users';

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquareText,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';

interface SurveyTableProps {
  items: SurveyResponseListItem[];
  totalFiltered: number;
  totalPages: number;
  query: SurveyListQuery;
  onSelectDetail: (item: SurveyResponseListItem) => void;
}

export function SurveyTable({
  items,
  totalFiltered,
  totalPages,
  query,
  onSelectDetail,
}: SurveyTableProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(query.q);
  const [prevQueryQ, setPrevQueryQ] = useState(query.q);

  if (query.q !== prevQueryQ) {
    setPrevQueryQ(query.q);
    setSearchText(query.q);
  }

  const hasActiveFilters = Boolean(
    query.q || query.department || query.rating !== null || query.period !== 'all'
  );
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
    if (next.get('period') === 'all') {
      next.delete('period');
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
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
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
              placeholder="Cari nama, NIP, atau komentar..."
              aria-label="Cari nama pegawai, NIP, atau komentar survei"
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
              className="border-rule bg-paper h-9 w-full rounded-xl sm:w-48"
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
            value={query.rating !== null ? String(query.rating) : ALL_FILTER_VALUE}
            onValueChange={(value) =>
              updateParams({ rating: value === ALL_FILTER_VALUE ? null : value }, true)
            }
          >
            <SelectTrigger
              aria-label="Filter rating kepuasan"
              className="border-rule bg-paper h-9 w-full rounded-xl sm:w-36"
            >
              <SelectValue placeholder="Semua Rating" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>Semua Rating</SelectItem>
              {[...SURVEY_RATING_VALUES].reverse().map((rating) => (
                <SelectItem key={rating} value={String(rating)}>
                  {rating} Bintang
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={query.period}
            onValueChange={(value) => updateParams({ period: value }, true)}
          >
            <SelectTrigger
              aria-label="Filter periode survei"
              className="border-rule bg-paper h-9 w-full rounded-xl sm:w-40"
            >
              <SelectValue placeholder="Semua Waktu" />
            </SelectTrigger>
            <SelectContent>
              {SURVEY_PERIOD_VALUES.map((period) => (
                <SelectItem key={period} value={period}>
                  {SURVEY_PERIOD_LABELS[period]}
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
        aria-label="Gulir tabel hasil survei"
        tabIndex={0}
        className="border-rule focus-visible:outline-ring relative overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Table
          className="min-w-168 text-sm whitespace-nowrap"
          aria-labelledby="surveys-list-heading"
        >
          <TableHeader className="bg-neutral-100/80">
            <TableRow className="hover:bg-neutral-100/80">
              <TableHead className="h-11 pr-2 pl-3 text-xs">Pegawai</TableHead>
              <TableHead className="h-11 px-2 text-xs">Bagian</TableHead>
              <TableHead className="h-11 px-2 text-xs">Rating</TableHead>
              <TableHead className="h-11 px-2 text-xs">Aspek</TableHead>
              <TableHead className="h-11 px-2 text-xs">Waktu</TableHead>
              <TableHead className="h-11 pr-3 pl-2 text-right text-xs">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <Empty className="border-0 py-8 whitespace-normal md:py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <MessageSquareText aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle className="text-sm font-bold">
                        {hasActiveFilters
                          ? 'Hasil Survei Tidak Ditemukan'
                          : 'Belum Ada Hasil Survei'}
                      </EmptyTitle>
                      <EmptyDescription className="text-xs">
                        {hasActiveFilters
                          ? 'Tidak ada hasil survei yang cocok dengan pencarian atau filter saat ini.'
                          : 'Belum ada survei kepuasan yang dikirimkan oleh pegawai.'}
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
              items.map((item) => {
                const { employee } = item;
                const firstAspect = item.aspects[0];
                const extraAspectCount = item.aspects.length - 1;

                return (
                  <TableRow key={item.id}>
                    <th scope="row" className="py-3.5 pr-2 pl-3 text-left align-middle font-normal">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-xl bg-neutral-900 text-xs font-extrabold text-white"
                        >
                          {getInitials(employee.fullName)}
                        </span>
                        <div className="min-w-0">
                          {employee.isDeleted ? (
                            <span className="block max-w-44 truncate text-xs font-bold text-neutral-700 sm:text-sm">
                              {employee.fullName}
                            </span>
                          ) : (
                            <Link
                              to={`/dashboard/users/${employee.slug}`}
                              className="block max-w-44 truncate text-xs font-bold text-neutral-900 hover:underline sm:text-sm"
                            >
                              {employee.fullName}
                            </Link>
                          )}
                          <span className="text-muted-foreground text-xs-tight block truncate tabular-nums">
                            {employee.nip ?? `@${employee.username}`}
                            {employee.isDeleted ? ' · Dihapus' : ''}
                          </span>
                        </div>
                      </div>
                    </th>

                    <TableCell className="px-2 py-3.5 whitespace-normal">
                      {employee.department ? (
                        <Badge
                          className={`text-xs-tight rounded-lg px-2 py-1 text-left leading-tight ${DEPARTMENT_BADGE_CLASS[employee.department]}`}
                        >
                          {DEPARTMENT_LABELS[employee.department]}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground block text-xs font-medium">
                          {UNASSIGNED_DEPARTMENT_LABEL}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-2 py-3.5">
                      <Badge
                        className={`gap-1 px-2 py-1 text-xs font-bold tabular-nums ${SURVEY_RATING_BADGE_CLASS[item.rating] ?? 'border-transparent bg-neutral-100 text-neutral-800'}`}
                      >
                        <Star aria-hidden="true" className="size-3 fill-amber-400 text-amber-500" />
                        {item.rating}/5
                        <span className="sr-only"> — {SURVEY_RATING_LABELS[item.rating]}</span>
                      </Badge>
                    </TableCell>

                    <TableCell className="px-2 py-3.5">
                      {firstAspect ? (
                        <div className="flex items-center gap-1.5">
                          <Badge className="border-rule bg-paper max-w-44 text-xs font-medium text-neutral-800">
                            <span className="truncate">{SURVEY_ASPECT_LABELS[firstAspect]}</span>
                          </Badge>
                          {extraAspectCount > 0 ? (
                            <span className="text-ink-muted text-xs font-semibold tabular-nums">
                              +{extraAspectCount}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-ink-muted text-xs">—</span>
                      )}
                    </TableCell>

                    <TableCell className="text-muted-foreground px-2 py-3.5 text-xs leading-tight whitespace-nowrap tabular-nums">
                      {formatUnixTimestamp(item.createdAt)}
                    </TableCell>

                    <TableCell className="py-3.5 pr-3 pl-2 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onSelectDetail(item)}
                        className="border-rule bg-paper-card h-8 rounded-lg px-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                      >
                        <Eye aria-hidden="true" className="size-3.5" />
                        Detail
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 pt-1 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground tabular-nums">
          {totalFiltered === 0 ? (
            'Menampilkan 0 survei'
          ) : (
            <>
              Menampilkan <strong className="text-neutral-900">{startIndex}</strong>–
              <strong className="text-neutral-900">{endIndex}</strong> dari{' '}
              <strong className="text-neutral-900">{totalFiltered}</strong> survei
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

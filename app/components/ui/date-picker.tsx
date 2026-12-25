import * as React from 'react';

import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { Calendar as CalendarIcon } from 'lucide-react';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDateToLocalDate(isoDate: string): Date | undefined {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim());
  if (!match) return undefined;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return undefined;
  }

  return parsed;
}

function formatLocalDateToIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-invalid'?: 'true' | boolean;
  'aria-describedby'?: string;
  showYearSwitcher?: boolean;
  yearRange?: number;
  startMonth?: Date;
  endMonth?: Date;
}

/**
 * Controlled single-date picker wrapping shadcn Popover and the luca-felix react-day-picker v9
 * Calendar with year-view switching. Accepts and emits strict YYYY-MM-DD calendar strings.
 */
function DatePicker({
  id,
  name,
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  showYearSwitcher = true,
  yearRange = 12,
  startMonth,
  endMonth,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const selectedDate = parseIsoDateToLocalDate(value);

  return (
    <>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            id={id}
            variant="outline"
            disabled={disabled}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            className={cn(
              'border-rule bg-paper hover:bg-paper/80 h-9 w-full justify-start rounded-xl px-3 text-left text-sm font-normal text-neutral-900',
              !selectedDate ? 'text-muted-foreground' : '',
              className
            )}
          >
            <CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-neutral-500" />
            {selectedDate ? (
              format(selectedDate, 'd MMMM yyyy', { locale: idLocale })
            ) : (
              <span>{placeholder}</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="border-rule bg-paper-card z-50 w-auto rounded-2xl p-0 shadow-lg"
          align="start"
        >
          <Calendar
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate}
            locale={idLocale}
            showYearSwitcher={showYearSwitcher}
            yearRange={yearRange}
            startMonth={startMonth}
            endMonth={endMonth}
            onSelect={(date) => {
              if (date) {
                onChange(formatLocalDateToIsoDate(date));
              }
              setOpen(false);
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </>
  );
}
DatePicker.displayName = 'DatePicker';

export { DatePicker };

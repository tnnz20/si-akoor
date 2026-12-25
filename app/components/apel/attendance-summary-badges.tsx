import { Badge } from '@/components/ui/badge';

import type { ApelAttendanceCounts } from '@/types/apel';

interface AttendanceSummaryBadgesProps {
  counts: Pick<ApelAttendanceCounts, 'present' | 'excused' | 'sick' | 'duty' | 'unset'>;
  total?: number;
}

export function AttendanceSummaryBadges({ counts, total }: AttendanceSummaryBadgesProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
      <Badge className="border-transparent bg-emerald-100 text-emerald-900">
        {total !== undefined ? `${counts.present}/${total} Hadir` : `${counts.present} Hadir`}
      </Badge>
      {counts.excused > 0 ? (
        <Badge className="border-transparent bg-amber-100 text-amber-900">
          {counts.excused} Izin
        </Badge>
      ) : null}
      {counts.sick > 0 ? (
        <Badge className="border-transparent bg-rose-100 text-rose-900">{counts.sick} Sakit</Badge>
      ) : null}
      {counts.duty > 0 ? (
        <Badge className="border-transparent bg-sky-100 text-sky-900">{counts.duty} TL</Badge>
      ) : null}
      {counts.unset > 0 ? (
        <Badge className="border-transparent bg-neutral-100 text-neutral-700">
          {counts.unset} Belum diisi
        </Badge>
      ) : null}
    </div>
  );
}

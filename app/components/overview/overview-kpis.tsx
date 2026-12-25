import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Badge } from '@/components/ui/badge';

import type { OverviewKpiCard, OverviewKpiTone } from '@/types/overview';

const TONE_BADGE_CLASS: Record<OverviewKpiTone, string> = {
  emerald: 'border-transparent bg-emerald-100 text-emerald-800',
  neutral: 'border-transparent bg-neutral-100 text-neutral-700',
  amber: 'border-transparent bg-amber-100 text-amber-900',
  rose: 'border-transparent bg-rose-100 text-rose-800',
};

interface OverviewKpisProps {
  kpis: OverviewKpiCard[];
}

export function OverviewKpis({ kpis }: OverviewKpisProps) {
  return (
    <dl aria-label="Indikator minggu ini" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map(({ id, label, value, badge, badgeTone, badgeStyle, detail }) => (
        <div key={id} className={DASHBOARD_PANEL_CLASS}>
          <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
          <dd className="mt-3 flex flex-wrap items-baseline gap-2">
            <strong className="text-2xl font-extrabold tabular-nums">{value}</strong>
            {badge ? (
              badgeStyle === 'text' ? (
                <span className="text-muted-foreground text-xs">{badge}</span>
              ) : (
                <Badge className={TONE_BADGE_CLASS[badgeTone]}>{badge}</Badge>
              )
            ) : null}
          </dd>
          <dd className="text-muted-foreground mt-1 text-xs">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

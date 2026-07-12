import { cn } from '@/lib/utils';

export type MetricItem = {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'warning' | 'danger' | 'success';
};

type MetricStripProps = {
  items: MetricItem[];
  className?: string;
};

const toneClasses: Record<NonNullable<MetricItem['tone']>, string> = {
  default: 'text-foreground',
  warning: 'text-severity-medium',
  danger: 'text-verdict-fail',
  success: 'text-verdict-pass',
};

export function MetricStrip({ items, className }: MetricStripProps) {
  return (
    <div
      className={cn(
        'mb-6 flex flex-wrap divide-x divide-border rounded-lg border border-border bg-card',
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-[140px] flex-1 px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
          <p className={cn('mt-1 text-2xl font-semibold tabular-nums', toneClasses[item.tone ?? 'default'])}>
            {item.value}
          </p>
          {item.hint && <p className="mt-0.5 text-xs text-muted-foreground">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}

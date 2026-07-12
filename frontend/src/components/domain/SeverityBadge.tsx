import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

const LABELS: Record<Severity, string> = {
  CRITICAL: 'Crítico',
  HIGH: 'Alto',
  MEDIUM: 'Médio',
  LOW: 'Baixo',
};

const CLASSES: Record<Severity, string> = {
  CRITICAL: 'border-severity-critical/30 bg-red-50 text-severity-critical',
  HIGH: 'border-severity-high/30 bg-orange-50 text-severity-high',
  MEDIUM: 'border-severity-medium/30 bg-amber-50 text-severity-medium',
  LOW: 'border-muted text-severity-low',
};

type SeverityBadgeProps = {
  severity: Severity;
  className?: string;
};

export function SeverityBadge({ severity, className }: SeverityBadgeProps) {
  return (
    <Badge variant="outline" className={cn(CLASSES[severity], className)}>
      {LABELS[severity]}
    </Badge>
  );
}

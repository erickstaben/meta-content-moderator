import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Verdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE';

const LABELS: Record<Verdict, string> = {
  PASS: 'Aprovado',
  FAIL: 'Violação',
  INCONCLUSIVE: 'Inconclusivo',
};

const CLASSES: Record<Verdict, string> = {
  PASS: 'border-verdict-pass/30 bg-green-50 text-verdict-pass',
  FAIL: 'border-verdict-fail/30 bg-orange-50 text-verdict-fail',
  INCONCLUSIVE: 'border-muted text-verdict-inconclusive',
};

type VerdictBadgeProps = {
  verdict: Verdict;
  className?: string;
};

export function VerdictBadge({ verdict, className }: VerdictBadgeProps) {
  return (
    <Badge variant="outline" className={cn(CLASSES[verdict], className)}>
      {LABELS[verdict]}
    </Badge>
  );
}

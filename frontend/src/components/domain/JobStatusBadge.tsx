import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type JobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

const STATUS_LABELS: Record<JobStatus, string> = {
  QUEUED: 'Na fila',
  RUNNING: 'A processar',
  SUCCEEDED: 'Concluído',
  FAILED: 'Falhou',
  CANCELED: 'Cancelado',
};

const STATUS_CLASSES: Record<JobStatus, string> = {
  QUEUED: 'border-job-queued/30 bg-muted text-job-queued',
  RUNNING: 'border-job-running/30 bg-teal-soft text-job-running',
  SUCCEEDED: 'border-verdict-pass/30 bg-green-50 text-verdict-pass',
  FAILED: 'border-verdict-fail/30 bg-orange-50 text-verdict-fail',
  CANCELED: 'border-job-canceled/30 bg-muted text-job-canceled',
};

type JobStatusBadgeProps = {
  status: JobStatus;
  className?: string;
};

export function JobStatusBadge({ status, className }: JobStatusBadgeProps) {
  return (
    <Badge variant="outline" className={cn(STATUS_CLASSES[status], className)}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

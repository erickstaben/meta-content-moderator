import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchIngestionJobs, fetchIngestionStats, retryJob } from '../../api/ingestion';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { formatDate } from '../../lib/format';
import { JOB_TONES } from '../../lib/status';
import styles from './QueuePage.module.css';

export default function QueuePage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: stats } = useQuery({
    queryKey: ['ingestion', 'stats'],
    queryFn: fetchIngestionStats,
  });

  const { data: jobs = [], isLoading, error, refetch } = useQuery({
    queryKey: ['ingestion', 'jobs'],
    queryFn: fetchIngestionJobs,
  });

  const retryMutation = useMutation({
    mutationFn: retryJob,
    onSuccess: () => {
      toast.success('Job reenfileirado.');
      queryClient.invalidateQueries({ queryKey: ['ingestion'] });
    },
    onError: () => toast.error('Falha ao reenfileirar.'),
  });

  const jobCount =
    stats?.jobs?.reduce((sum, g) => {
      const c = typeof g._count === 'number' ? g._count : g._count?._all ?? 0;
      return sum + c;
    }, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Fila de processamento"
        description="Jobs de ingestão, preparação e análise."
      />

      <div className={styles.metrics}>
        <MetricCard label="Jobs no tenant" value={jobCount} />
        <MetricCard label="Com falha" value={stats?.failedJobs ?? 0} tone="accent" />
        <MetricCard label="Alertas pendentes" value={stats?.pendingAlerts ?? 0} />
      </div>

      <Card title="Jobs recentes">
        <DataTable
          loading={isLoading}
          error={error ? 'Erro ao carregar jobs.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Fila vazia"
          columns={[
            {
              key: 'status',
              header: 'Status',
              width: '140px',
              render: (row) => (
                <StatusBadge tone={JOB_TONES[row.status] ?? 'neutral'}>{row.status}</StatusBadge>
              ),
            },
            {
              key: 'media',
              header: 'Media',
              width: '1fr',
              render: (row) =>
                row.mediaAsset?.externalMediaId ??
                row.ingestionEvent?.externalMediaId ??
                row.id.slice(0, 8),
            },
            {
              key: 'created',
              header: 'Criado',
              width: '160px',
              render: (row) => formatDate(row.createdAt),
            },
            {
              key: 'actions',
              header: '',
              width: '100px',
              render: (row) =>
                (row.status === 'FAILED_RETRYABLE' || row.status === 'FAILED_FINAL') && (
                  <Button
                    variant="secondary"
                    disabled={retryMutation.isPending}
                    onClick={() => retryMutation.mutate(row.id)}
                  >
                    Retry
                  </Button>
                ),
            },
          ]}
          rows={jobs}
        />
      </Card>
    </>
  );
}

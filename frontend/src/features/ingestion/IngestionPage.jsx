import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { fetchIngestionEvents, triggerSync } from '../../api/ingestion';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { formatDate } from '../../lib/format';

function eventTone(status) {
  if (status === 'QUEUED' || status === 'NORMALIZED') return 'success';
  if (status === 'FAILED') return 'danger';
  return 'info';
}

export default function IngestionPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: events = [], isLoading, error, refetch } = useQuery({
    queryKey: ['ingestion', 'events'],
    queryFn: fetchIngestionEvents,
  });

  const syncMutation = useMutation({
    mutationFn: () => triggerSync(),
    onSuccess: (data) => {
      toast.success(`Sync: ${data.ingested} novos em ${data.connections} conexões.`);
      queryClient.invalidateQueries({ queryKey: ['ingestion'] });
    },
    onError: () => toast.error('Falha ao sincronizar.'),
  });

  return (
    <>
      <PageHeader
        title="Ingestão"
        description="Sincronização com Instagram e eventos ingeridos."
        actions={
          <Button
            variant="primary"
            disabled={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
          >
            <RefreshCw size={16} style={{ marginRight: 6 }} />
            {syncMutation.isPending ? 'A sincronizar...' : 'Sincronizar agora'}
          </Button>
        }
      />

      <Card title="Eventos recentes">
        <DataTable
          loading={isLoading}
          error={error ? 'Erro ao carregar eventos.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Nenhum evento"
          emptyDescription="Conecte um perfil e execute a sincronização."
          columns={[
            { key: 'source', header: 'Origem', width: '100px', render: (r) => (
              <StatusBadge tone="neutral">{r.source}</StatusBadge>
            )},
            { key: 'status', header: 'Status', width: '120px', render: (r) => (
              <StatusBadge tone={eventTone(r.status)}>{r.status}</StatusBadge>
            )},
            { key: 'media', header: 'Media', width: '1fr', render: (r) => (
              <code style={{ fontSize: '0.85rem' }}>{r.externalMediaId ?? r.id.slice(0, 8)}</code>
            )},
            { key: 'at', header: 'Recebido', width: '160px', render: (r) => formatDate(r.receivedAt) },
          ]}
          rows={events}
        />
      </Card>
    </>
  );
}

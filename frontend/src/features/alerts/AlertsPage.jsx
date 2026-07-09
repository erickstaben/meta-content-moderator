import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchAlerts } from '../../api/analysis';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/format';

function severityTone(severity) {
  if (severity === 'CRITICAL' || severity === 'HIGH') return 'danger';
  if (severity === 'MEDIUM') return 'warning';
  return 'info';
}

export default function AlertsPage() {
  const { data: alerts = [], isLoading, error, refetch } = useQuery({
    queryKey: ['alerts'],
    queryFn: fetchAlerts,
  });

  return (
    <>
      <PageHeader
        title="Alertas de violação"
        description="Notificações geradas quando a análise detecta conteúdo fora das regras."
      />

      <Card>
        <DataTable
          loading={isLoading}
          error={error ? 'Erro ao carregar alertas.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Nenhum alerta"
          columns={[
            {
              key: 'severity',
              header: 'Severidade',
              width: '100px',
              render: (r) => (
                <StatusBadge tone={severityTone(r.severity)}>{r.severity}</StatusBadge>
              ),
            },
            { key: 'title', header: 'Título', width: '1fr', render: (r) => <strong>{r.title}</strong> },
            { key: 'message', header: 'Mensagem', width: '2fr', render: (r) => r.message },
            {
              key: 'delivery',
              header: 'Entrega',
              width: '100px',
              render: (r) => (
                <StatusBadge tone={r.deliveryStatus === 'SENT' ? 'success' : 'neutral'}>
                  {r.deliveryStatus}
                </StatusBadge>
              ),
            },
            {
              key: 'profile',
              header: 'Perfil',
              width: '100px',
              render: (r) => (
                <Link to={`/dashboard/profiles/${r.licensedProfileId}`}>Ver</Link>
              ),
            },
            {
              key: 'created',
              header: 'Criado',
              width: '150px',
              render: (r) => formatDate(r.createdAt),
            },
          ]}
          rows={alerts}
        />
      </Card>
    </>
  );
}

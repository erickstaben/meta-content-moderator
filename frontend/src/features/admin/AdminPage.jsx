import { useQuery } from '@tanstack/react-query';
import { fetchAdminOverview } from '../../api/analysis';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';

export default function AdminPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
  });

  const totals = data?.totals;

  return (
    <>
      <PageHeader
        title="Consola do provider"
        description="Visão cross-tenant para SUPER_ADMIN."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, marginBottom: 24 }}>
        <MetricCard label="Tenants" value={isLoading ? '—' : totals?.tenants ?? 0} />
        <MetricCard label="Utilizadores" value={isLoading ? '—' : totals?.users ?? 0} />
        <MetricCard label="Perfis" value={isLoading ? '—' : totals?.profiles ?? 0} />
        <MetricCard label="Alertas pendentes" value={isLoading ? '—' : totals?.pendingAlerts ?? 0} tone="accent" />
      </div>

      <Card title="Tenants">
        <DataTable
          loading={isLoading}
          error={error ? 'Erro ao carregar.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Sem tenants"
          columns={[
            { key: 'slug', header: 'Slug', width: '1fr', render: (t) => <code>{t.slug}</code> },
            { key: 'name', header: 'Nome', width: '1fr', render: (t) => t.name },
            { key: 'profiles', header: 'Perfis', width: '80px', render: (t) => t._count?.licensedProfiles ?? 0 },
            { key: 'events', header: 'Eventos', width: '80px', render: (t) => t._count?.ingestionEvents ?? 0 },
            {
              key: 'circuit',
              header: 'Circuito',
              width: '100px',
              render: (t) => (
                <StatusBadge tone={t.usagePolicy?.circuitState === 'OK' ? 'success' : 'danger'}>
                  {t.usagePolicy?.circuitState ?? 'OK'}
                </StatusBadge>
              ),
            },
          ]}
          rows={data?.tenants ?? []}
        />
      </Card>
    </>
  );
}

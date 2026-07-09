import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchAnalysisResults, fetchMediaAssets } from '../../api/analysis';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/format';
import { VERDICT_TONES } from '../../lib/status';

export default function ContentsPage() {
  const { data: assets = [], isLoading: assetsLoading, refetch: refetchAssets } = useQuery({
    queryKey: ['media-assets'],
    queryFn: fetchMediaAssets,
  });

  const { data: results = [], isLoading: resultsLoading, refetch: refetchResults } = useQuery({
    queryKey: ['analysis-results'],
    queryFn: fetchAnalysisResults,
  });

  return (
    <>
      <PageHeader
        title="Conteúdos"
        description="Mídias ingeridas e resultados de análise no tenant."
      />

      <Card title="Mídias armazenadas">
        <DataTable
          loading={assetsLoading}
          onRetry={() => void refetchAssets()}
          emptyTitle="Sem mídias"
          columns={[
            {
              key: 'id',
              header: 'ID externo',
              width: '1fr',
              render: (r) => <code style={{ fontSize: '0.85rem' }}>{r.externalMediaId}</code>,
            },
            { key: 'type', header: 'Tipo', width: '80px', render: (r) => r.mediaType ?? '—' },
            {
              key: 'storage',
              header: 'Storage',
              width: '90px',
              render: (r) => (
                <StatusBadge tone={r.storageKey ? 'success' : 'neutral'}>
                  {r.storageKey ? 'OK' : 'Pendente'}
                </StatusBadge>
              ),
            },
            {
              key: 'profile',
              header: 'Perfil',
              width: '120px',
              render: (r) => (
                <Link to={`/dashboard/profiles/${r.licensedProfileId}`}>Ver perfil</Link>
              ),
            },
          ]}
          rows={assets}
        />
      </Card>

      <Card title="Resultados de análise" style={{ marginTop: 'var(--space-6)' }}>
        <DataTable
          loading={resultsLoading}
          onRetry={() => void refetchResults()}
          emptyTitle="Sem análises"
          columns={[
            {
              key: 'verdict',
              header: 'Veredito',
              width: '110px',
              render: (r) => (
                <StatusBadge tone={VERDICT_TONES[r.verdict] ?? 'neutral'}>{r.verdict}</StatusBadge>
              ),
            },
            { key: 'summary', header: 'Resumo', width: '1fr', render: (r) => r.summary ?? '—' },
            {
              key: 'media',
              header: 'Media',
              width: '1fr',
              render: (r) => r.mediaAsset?.externalMediaId ?? r.mediaAssetId?.slice(0, 8),
            },
            {
              key: 'at',
              header: 'Analisado',
              width: '160px',
              render: (r) => formatDate(r.analyzedAt),
            },
          ]}
          rows={results}
        />
      </Card>

    </>
  );
}

import { useQuery } from '@tanstack/react-query';
import { fetchBillingUsage } from '../../api/analysis';
import Card from '../../components/ui/Card';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import { formatCents } from '../../lib/format';
import styles from './BillingPage.module.css';

export default function BillingPage() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ['billing', 'usage'],
    queryFn: fetchBillingUsage,
  });

  const entries = summary?.entries ?? [];

  return (
    <>
      <PageHeader
        title="Utilização e custos"
        description="Ledger de consumo do tenant no mês corrente."
      />

      <div className={styles.metrics}>
        <MetricCard
          label="Custo estimado (mês)"
          value={isLoading ? '—' : formatCents(summary?.totalCents)}
          tone="accent"
        />
        <MetricCard label="Mês" value={isLoading ? '—' : summary?.month ?? '—'} />
      </div>

      <Card title="Por tipo de recurso">
        {isLoading ? (
          <p className={styles.muted}>A carregar...</p>
        ) : entries.length === 0 ? (
          <p className={styles.muted}>Sem consumo registado neste mês.</p>
        ) : (
          <ul className={styles.list}>
            {entries.map((row) => (
              <li key={row.resourceType}>
                <strong>{row.resourceType}</strong>
                <span>
                  {row._sum?.quantity ?? 0} un. · {formatCents(row._sum?.unitCostCents ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

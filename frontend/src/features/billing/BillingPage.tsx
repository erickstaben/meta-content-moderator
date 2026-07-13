import { useQuery } from '@tanstack/react-query';
import { fetchBillingUsage } from '@/api/analysis';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCents } from '@/lib/format';

export default function BillingPage() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ['billing', 'usage'],
    queryFn: fetchBillingUsage,
  });

  const entries = summary?.entries ?? [];

  return (
    <>
      <PageHeader
        title="Utilização"
        description="Transparência de custo e consumo do tenant no mês corrente."
      />

      {isLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            {
              label: 'Custo estimado (mês)',
              value: formatCents(summary?.totalCents),
              tone: 'default',
            },
            { label: 'Mês', value: summary?.month ?? '—' },
            { label: 'Tipos de recurso', value: entries.length },
          ]}
        />
      )}

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={`sk-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <p className="p-12 text-center text-sm text-muted-foreground">
            Sem consumo registado neste mês.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recurso</TableHead>
                <TableHead className="text-right">Quantidade</TableHead>
                <TableHead className="text-right">Custo unit.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((row: {
                resourceType: string;
                _sum?: { quantity?: number; unitCostCents?: number };
              }) => (
                <TableRow key={row.resourceType}>
                  <TableCell className="font-medium">{row.resourceType}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {row._sum?.quantity ?? 0}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatCents(row._sum?.unitCostCents ?? 0)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}

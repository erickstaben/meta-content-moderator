import { useQuery } from '@tanstack/react-query';
import { fetchAdminOverview } from '@/api/analysis';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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

      {isLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            { label: 'Tenants', value: totals?.tenants ?? 0 },
            { label: 'Utilizadores', value: totals?.users ?? 0 },
            { label: 'Perfis', value: totals?.profiles ?? 0 },
            {
              label: 'Alertas pendentes',
              value: totals?.pendingAlerts ?? 0,
              tone: (totals?.pendingAlerts ?? 0) > 0 ? 'warning' : 'default',
            },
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
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-destructive">Erro ao carregar dados.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slug</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead className="w-20">Perfis</TableHead>
                <TableHead className="w-20">Eventos</TableHead>
                <TableHead className="w-28">Circuito</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.tenants ?? []).map((tenant: {
                id: string;
                slug: string;
                name: string;
                _count?: { licensedProfiles?: number; ingestionEvents?: number };
                usagePolicy?: { circuitState?: string };
              }) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-mono text-xs">{tenant.slug}</TableCell>
                  <TableCell>{tenant.name}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {tenant._count?.licensedProfiles ?? 0}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {tenant._count?.ingestionEvents ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        tenant.usagePolicy?.circuitState === 'OK'
                          ? 'border-verdict-pass/30 text-verdict-pass'
                          : 'border-verdict-fail/30 text-verdict-fail'
                      }
                    >
                      {tenant.usagePolicy?.circuitState ?? 'OK'}
                    </Badge>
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

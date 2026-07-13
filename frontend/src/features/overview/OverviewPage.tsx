import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { RefreshCw, Plus, ArrowRight } from 'lucide-react';
import { fetchAlerts } from '@/api/analysis';
import { fetchIngestionEvents } from '@/api/ingestion';
import { fetchProfiles } from '@/api/profiles';
import { fetchProcessingJobs, fetchProcessingStats } from '@/api/processing';
import { JobStatusBadge } from '@/components/domain/JobStatusBadge';
import { SeverityBadge } from '@/components/domain/SeverityBadge';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { connectionLabel, profileTitle } from '@/lib/status';

export default function OverviewPage() {
  const { data: profilesData, isLoading: profilesLoading } = useQuery({
    queryKey: ['profiles', '', 1],
    queryFn: () => fetchProfiles({ page: 1, pageSize: 100 }),
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['processing', 'stats'],
    queryFn: fetchProcessingStats,
  });

  const { data: failedJobs = [] } = useQuery({
    queryKey: ['processing', 'jobs', { status: 'FAILED' }],
    queryFn: () => fetchProcessingJobs({ status: 'FAILED', limit: 5 }),
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: fetchAlerts,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['ingestion', 'events'],
    queryFn: fetchIngestionEvents,
  });

  const profiles = profilesData?.items ?? [];
  const connected = profiles.filter((p) => p.socialConnections?.[0]?.status === 'ACTIVE').length;
  const criticalAlerts = (alerts as Array<{ severity: string }>).filter(
    (a) => a.severity === 'CRITICAL' || a.severity === 'HIGH',
  );
  const queuedEvents = (events as Array<{ status: string }>).filter((e) => e.status === 'QUEUED').length;

  const metricsLoading = profilesLoading || statsLoading;

  return (
    <>
      <PageHeader
        title="Visão geral"
        description="O que precisa da sua atenção agora."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/queue">
              <RefreshCw className="h-4 w-4" />
              Abrir fila
            </Link>
          </Button>
        }
      />

      {metricsLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            { label: 'Licenciados activos', value: connected },
            { label: 'Na fila', value: stats?.tenant?.queued ?? 0 },
            { label: 'A processar', value: stats?.tenant?.running ?? 0 },
            {
              label: 'Alertas críticos',
              value: criticalAlerts.length,
              tone: criticalAlerts.length > 0 ? 'danger' : 'default',
            },
            { label: 'Eventos em fila', value: queuedEvents },
          ]}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Atenção imediata</h2>
          {failedJobs.length === 0 && criticalAlerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada pendente — tudo em ordem.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {(failedJobs as Array<{ engineJobId: string; licensedProfileName: string }>).map((job) => (
                <li key={job.engineJobId} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <JobStatusBadge status="FAILED" />
                    <span className="text-muted-foreground">{job.licensedProfileName}</span>
                  </div>
                  <Link to="/dashboard/queue" className="text-xs text-primary hover:underline">
                    Ver fila
                  </Link>
                </li>
              ))}
              {(criticalAlerts as Array<{ id: string; title: string; severity: 'CRITICAL' | 'HIGH' }>)
                .slice(0, 5)
                .map((alert) => (
                  <li key={alert.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <span>{alert.title}</span>
                    </div>
                    <Link to="/dashboard/alerts" className="text-xs text-primary hover:underline">
                      Ver
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Atalhos</h2>
          <div className="flex flex-col gap-2">
            <Button variant="outline" className="justify-between" asChild>
              <Link to="/dashboard/profiles?action=new">
                <span className="flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Novo licenciado
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" className="justify-between" asChild>
              <Link to="/dashboard/ingestion">
                <span>Sincronizar ingestão</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" className="justify-between" asChild>
              <Link to="/dashboard/alerts">
                <span>Ver alertas</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Licenciados recentes</h2>
            <Link to="/dashboard/profiles" className="text-xs text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          {profilesLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : profiles.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum perfil cadastrado.{' '}
              <Link to="/dashboard/profiles?action=new" className="text-primary hover:underline">
                Cadastrar o primeiro
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {profiles.slice(0, 6).map((profile) => (
                <li key={profile.id} className="flex items-center justify-between py-2 text-sm">
                  <Link
                    to={`/dashboard/profiles/${profile.id}`}
                    className="font-medium text-foreground hover:text-primary"
                  >
                    @{profileTitle(profile)}
                  </Link>
                  <Badge variant="outline">{connectionLabel(profile)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

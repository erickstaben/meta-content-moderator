import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchProfiles } from '../../api/profiles';
import { fetchIngestionEvents, fetchIngestionStats } from '../../api/ingestion';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { connectionLabel, connectionTone, profileTitle } from '../../lib/status';
import styles from './OverviewPage.module.css';

export default function OverviewPage() {
  const { data: profilesData, isLoading: profilesLoading } = useQuery({
    queryKey: ['profiles', '', 1],
    queryFn: () => fetchProfiles({ page: 1, pageSize: 100 }),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['ingestion', 'events'],
    queryFn: fetchIngestionEvents,
  });

  const { data: stats } = useQuery({
    queryKey: ['ingestion', 'stats'],
    queryFn: fetchIngestionStats,
  });

  const profiles = profilesData?.items ?? [];
  const connected = profiles.filter((p) => p.socialConnections?.[0]?.status === 'ACTIVE').length;
  const disabled = profiles.filter((p) => p.disabledAt).length;
  const queuedEvents = events.filter((e) => e.status === 'QUEUED').length;
  const jobCount =
    stats?.jobs?.reduce((sum, g) => {
      const c = typeof g._count === 'number' ? g._count : g._count?._all ?? 0;
      return sum + c;
    }, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Visão geral"
        description="Resumo da monitoria de conteúdo da marca."
      />

      <div className={styles.metrics}>
        <MetricCard label="Licenciados" value={profilesLoading ? '—' : profilesData?.total ?? 0} />
        <MetricCard label="Instagram activo" value={profilesLoading ? '—' : connected} tone="accent" />
        <MetricCard label="Desabilitados" value={profilesLoading ? '—' : disabled} />
        <MetricCard label="Eventos em fila" value={queuedEvents} />
        <MetricCard label="Jobs" value={jobCount} />
        <MetricCard label="Alertas pendentes" value={stats?.pendingAlerts ?? 0} />
      </div>

      <div className={styles.grid}>
        <Card title="Ações rápidas">
          <div className={styles.quickActions}>
            <Link to="/dashboard/profiles?action=new" className={styles.quickLink}>
              Novo licenciado
            </Link>
            <Link to="/dashboard/profiles" className={styles.quickLink}>
              Pesquisar licenciados
            </Link>
            <Link to="/dashboard/ingestion" className={styles.quickLink}>
              Sincronizar Instagram
            </Link>
            <Link to="/dashboard/alerts" className={styles.quickLink}>
              Ver alertas
            </Link>
          </div>
        </Card>

        <Card title="Licenciados recentes">
          {profilesLoading ? (
            <p className={styles.muted}>A carregar...</p>
          ) : profiles.length === 0 ? (
            <EmptyState
              title="Nenhum perfil"
              action={
                <Link to="/dashboard/profiles?action=new" className={styles.primaryLink}>
                  Cadastrar
                </Link>
              }
            />
          ) : (
            <ul className={styles.list}>
              {profiles.slice(0, 6).map((profile) => (
                <li key={profile.id}>
                  <Link to={`/dashboard/profiles/${profile.id}`} className={styles.profileLink}>
                    @{profileTitle(profile)}
                  </Link>
                  <StatusBadge tone={connectionTone(profile)}>
                    {connectionLabel(profile)}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

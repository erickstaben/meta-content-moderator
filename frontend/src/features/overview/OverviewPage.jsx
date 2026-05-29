import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { connectionLabel, connectionTone } from '../../lib/profile-utils';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import styles from './OverviewPage.module.css';

export default function OverviewPage() {
  const [profiles, setProfiles] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [profilesRes, eventsRes] = await Promise.all([
          api.get('/api/licensed-profiles'),
          api.get('/api/ingestion/events'),
        ]);
        setProfiles(profilesRes.data ?? []);
        setEvents(eventsRes.data ?? []);
      } catch (error) {
        console.error('Failed to load overview', error);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  const connected = profiles.filter((p) => p.socialConnections?.[0]?.status === 'ACTIVE').length;
  const pending = profiles.filter((p) => !p.socialConnections?.[0]).length;
  const queuedEvents = events.filter((e) => e.status === 'QUEUED').length;

  return (
    <>
      <PageHeader
        title="Visao geral"
        description="Resumo da monitoria de conteudo da marca: perfis, conexoes Instagram e ingestao."
      />

      <div className={styles.metrics}>
        <MetricCard label="Perfis cadastrados" value={loading ? '—' : profiles.length} />
        <MetricCard
          label="Instagram conectado"
          value={loading ? '—' : connected}
          tone="accent"
        />
        <MetricCard label="Aguardando autorizacao" value={loading ? '—' : pending} />
        <MetricCard label="Eventos em fila" value={loading ? '—' : queuedEvents} />
      </div>

      <div className={styles.grid}>
        <Card
          title="Acoes rapidas"
          actions={
            <Link to="/dashboard/ingestion" className={styles.inlineLink}>
              Ir para ingestao
            </Link>
          }
        >
          <div className={styles.quickActions}>
            <Link to="/dashboard/profiles" className={styles.quickLink}>
              Cadastrar terceiro e enviar convite
            </Link>
            <Link to="/dashboard/ingestion" className={styles.quickLink}>
              Sincronizar posts do Instagram
            </Link>
          </div>
        </Card>

        <Card title="Perfis recentes">
          {loading ? (
            <p className={styles.muted}>Carregando...</p>
          ) : profiles.length === 0 ? (
            <EmptyState
              title="Nenhum perfil ainda"
              description="Cadastre o primeiro terceiro para iniciar a monitoria."
              action={
                <Link to="/dashboard/profiles" className={styles.primaryLink}>
                  Cadastrar perfil
                </Link>
              }
            />
          ) : (
            <ul className={styles.list}>
              {profiles.slice(0, 5).map((profile) => (
                <li key={profile.id}>
                  <strong>@{profile.displayName ?? profile.id.slice(0, 8)}</strong>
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

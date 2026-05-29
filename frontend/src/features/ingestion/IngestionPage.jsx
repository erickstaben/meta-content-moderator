import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import styles from './IngestionPage.module.css';

function eventTone(status) {
  if (status === 'QUEUED' || status === 'NORMALIZED') return 'success';
  if (status === 'FAILED') return 'danger';
  return 'info';
}

export default function IngestionPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/ingestion/events');
      setEvents(response.data ?? []);
    } catch (error) {
      console.error('Failed to load events', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  async function handleTriggerSync() {
    setSyncing(true);
    try {
      const { data } = await api.post('/api/ingestion/sync');
      window.alert(
        `Sync: ${data.ingested} novos itens em ${data.connections} conexoes ativas.`,
      );
      await loadEvents();
    } catch {
      window.alert('Falha ao sincronizar.');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Ingestao"
        description="Sincronizacao com Instagram e eventos ingeridos para preparacao de midia e analise."
        actions={
          <Button variant="primary" disabled={syncing} onClick={() => void handleTriggerSync()}>
            {syncing ? 'Sincronizando...' : 'Sincronizar agora'}
          </Button>
        }
      />

      <Card title="Como funciona">
        <ol className={styles.steps}>
          <li>Sync busca posts novos nas contas Instagram conectadas.</li>
          <li>Cada post vira um evento idempotente na fila.</li>
          <li>O worker baixa a midia para o MinIO e publica na fila de analise.</li>
        </ol>
      </Card>

      <Card title="Eventos recentes" className={styles.spaced}>
        {loading ? (
          <p className={styles.muted}>Carregando...</p>
        ) : events.length === 0 ? (
          <EmptyState
            title="Nenhum evento"
            description="Conecte um perfil e execute a sincronizacao."
            action={
              <Button variant="primary" disabled={syncing} onClick={() => void handleTriggerSync()}>
                Sincronizar Instagram
              </Button>
            }
          />
        ) : (
          <div className={styles.table}>
            <div className={`${styles.row} ${styles.head}`}>
              <span>Origem</span>
              <span>Status</span>
              <span>Media</span>
              <span>Recebido em</span>
            </div>
            {events.map((event) => (
              <div key={event.id} className={styles.row}>
                <StatusBadge tone="neutral">{event.source}</StatusBadge>
                <StatusBadge tone={eventTone(event.status)}>{event.status}</StatusBadge>
                <span className={styles.mono}>
                  {event.externalMediaId ?? event.id.slice(0, 8)}
                </span>
                <span className={styles.muted}>
                  {new Date(event.receivedAt).toLocaleString('pt-BR')}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { fetchProfile, resendInvite, updateProfile } from '../../api/profiles';
import { triggerSync } from '../../api/ingestion';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import MetricCard from '../../components/ui/MetricCard';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import Tabs from '../../components/ui/Tabs';
import { useToast } from '../../components/ui/Toast';
import {
  buildInviteUrl,
  connectionLabel,
  connectionTone,
  profileTitle,
  VERDICT_TONES,
} from '../../lib/status';
import { formatDate, formatRelative } from '../../lib/format';
import styles from './ProfileDetailPage.module.css';

const TABS = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'posts', label: 'Posts' },
  { id: 'connection', label: 'Conexão' },
  { id: 'invites', label: 'Convites' },
];

export default function ProfileDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [expandedPost, setExpandedPost] = useState(null);

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => fetchProfile(id),
  });

  const syncMutation = useMutation({
    mutationFn: () => triggerSync(id),
    onSuccess: (result) => {
      toast.success(`Sync: ${result.ingested} novos itens.`);
      queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
    onError: () => toast.error('Falha na sincronização.'),
  });

  const disableMutation = useMutation({
    mutationFn: (disabled) => updateProfile(id, { disabled }),
    onSuccess: () => {
      toast.success('Estado atualizado.');
      queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => resendInvite(id),
    onSuccess: (result) => {
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      toast.success('Convite copiado.');
      queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
  });

  if (isLoading) {
    return <p className={styles.muted}>A carregar perfil...</p>;
  }

  if (error || !profile) {
    return (
      <Card>
        <p>Perfil não encontrado.</p>
        <Link to="/dashboard/profiles">Voltar à lista</Link>
      </Card>
    );
  }

  const connection = profile.socialConnections?.[0];
  const posts = profile.mediaAssets ?? [];

  return (
    <>
      <Link to="/dashboard/profiles" className={styles.back}>
        <ArrowLeft size={16} /> Voltar aos licenciados
      </Link>

      <PageHeader
        title={`@${profileTitle(profile)}`}
        description={profile.displayName ?? profile.inviteeEmail ?? 'Perfil licenciado'}
        actions={
          <div className={styles.headerActions}>
            {profile.disabledAt ? (
              <Button
                variant="secondary"
                onClick={() => disableMutation.mutate(false)}
              >
                Reativar
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  disabled={!connection || syncMutation.isPending}
                  onClick={() => syncMutation.mutate()}
                >
                  <RefreshCw size={16} />
                  Sincronizar
                </Button>
                <Button variant="secondary" onClick={() => disableMutation.mutate(true)}>
                  Desabilitar
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className={styles.badges}>
        <StatusBadge tone={connectionTone(profile)}>{connectionLabel(profile)}</StatusBadge>
        {profile.disabledAt && (
          <StatusBadge tone="neutral">Ingestão pausada desde {formatDate(profile.disabledAt)}</StatusBadge>
        )}
      </div>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'overview' && (
        <div className={styles.metrics}>
          <MetricCard label="Posts ingeridos" value={profile._count?.mediaAssets ?? 0} />
          <MetricCard label="Alertas" value={profile._count?.violationAlerts ?? 0} tone="accent" />
          <MetricCard label="Eventos" value={profile._count?.ingestionEvents ?? 0} />
        </div>
      )}

      {tab === 'posts' && (
        <Card title="Posts e análises">
          {posts.length === 0 ? (
            <p className={styles.muted}>Nenhum post ingerido ainda. Execute a sincronização.</p>
          ) : (
            <ul className={styles.postList}>
              {posts.map((post) => {
                const latest = post.analysisResults?.[0];
                const isOpen = expandedPost === post.id;
                return (
                  <li key={post.id} className={styles.postItem}>
                    <button
                      type="button"
                      className={styles.postHead}
                      onClick={() => setExpandedPost(isOpen ? null : post.id)}
                    >
                      <div>
                        <code className={styles.mediaId}>{post.externalMediaId}</code>
                        <span className={styles.muted}>
                          {post.mediaType ?? 'media'} · {formatRelative(post.createdAt)}
                        </span>
                      </div>
                      <div className={styles.postMeta}>
                        {latest ? (
                          <StatusBadge tone={VERDICT_TONES[latest.verdict] ?? 'neutral'}>
                            {latest.verdict}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Sem análise</StatusBadge>
                        )}
                        {post.storageKey && (
                          <StatusBadge tone="success">MinIO</StatusBadge>
                        )}
                      </div>
                    </button>
                    {isOpen && (
                      <div className={styles.postBody}>
                        {post.title && <p>{post.title}</p>}
                        {post.analysisResults?.length ? (
                          <ul className={styles.analysisList}>
                            {post.analysisResults.map((ar) => (
                              <li key={ar.id}>
                                <div className={styles.analysisRow}>
                                  <StatusBadge tone={VERDICT_TONES[ar.verdict] ?? 'neutral'}>
                                    {ar.verdict}
                                  </StatusBadge>
                                  <span>{formatDate(ar.analyzedAt)}</span>
                                </div>
                                {ar.summary && <p className={styles.muted}>{ar.summary}</p>}
                                {ar.alerts?.map((alert) => (
                                  <div key={alert.id} className={styles.alertBox}>
                                    <strong>{alert.title}</strong>
                                    <p>{alert.message}</p>
                                    <StatusBadge tone="neutral">{alert.deliveryStatus}</StatusBadge>
                                  </div>
                                ))}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className={styles.muted}>Ainda sem resultado de análise para este post.</p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {tab === 'connection' && (
        <Card title="Instagram">
          {!connection ? (
            <p className={styles.muted}>
              Sem conexão activa. Envie um convite na aba Convites.
            </p>
          ) : (
            <dl className={styles.dl}>
              <dt>Utilizador</dt>
              <dd>@{connection.username}</dd>
              <dt>Estado</dt>
              <dd>
                <StatusBadge tone={connectionTone(profile)}>{connection.status}</StatusBadge>
              </dd>
              <dt>Último sync</dt>
              <dd>{formatDate(connection.lastSyncedAt)}</dd>
              <dt>Token expira</dt>
              <dd>{formatDate(connection.expiresAt)}</dd>
            </dl>
          )}
        </Card>
      )}

      {tab === 'invites' && (
        <Card
          title="Convites"
          actions={
            !connection && (
              <Button
                variant="secondary"
                disabled={resendMutation.isPending}
                onClick={() => resendMutation.mutate()}
              >
                Gerar novo convite
              </Button>
            )
          }
        >
          {profile.invites?.length ? (
            <ul className={styles.inviteList}>
              {profile.invites.map((inv) => (
                <li key={inv.id}>
                  <StatusBadge tone={inv.status === 'PENDING' ? 'warning' : 'neutral'}>
                    {inv.status}
                  </StatusBadge>
                  <span className={styles.muted}>Expira {formatDate(inv.expiresAt)}</span>
                  {inv.status === 'PENDING' && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        void navigator.clipboard.writeText(buildInviteUrl(inv.token));
                        toast.success('Link copiado.');
                      }}
                    >
                      Copiar link
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Nenhum convite registado.</p>
          )}
        </Card>
      )}

    </>
  );
}

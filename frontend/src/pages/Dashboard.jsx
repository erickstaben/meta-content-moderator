import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearStoredAuth, createApiClient } from '../auth/session';
import styles from './Dashboard.module.css';

const api = createApiClient();

function connectionLabel(profile) {
  const connection = profile.socialConnections?.[0];
  if (!connection) {
    const pendingInvite = profile.invites?.[0];
    return pendingInvite ? 'Aguardando autorizacao' : 'Sem conexao';
  }
  const labels = {
    ACTIVE: 'Instagram conectado',
    NEEDS_REAUTH: 'Reconectar Instagram',
    EXPIRED: 'Token expirado',
    REVOKED: 'Acesso revogado',
  };
  return labels[connection.status] ?? connection.status;
}

function statusClass(profile) {
  const connection = profile.socialConnections?.[0];
  if (connection?.status === 'ACTIVE') return styles.statusActive;
  if (connection?.status === 'NEEDS_REAUTH' || connection?.status === 'EXPIRED') {
    return styles.statusWarning;
  }
  return styles.statusPending;
}

function buildInviteUrl(token) {
  return `${window.location.origin}/connect?invite=${token}`;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState('');
  const [ingestionEvents, setIngestionEvents] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const userEmail = localStorage.getItem('userEmail');

  const loadProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const response = await api.get('/api/licensed-profiles');
      setProfiles(response.data ?? []);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      console.error('Failed to load licensed profiles', error);
    } finally {
      setLoadingProfiles(false);
    }
  }, [navigate]);

  const loadIngestionEvents = useCallback(async () => {
    try {
      const response = await api.get('/api/ingestion/events');
      setIngestionEvents(response.data ?? []);
    } catch (error) {
      if (error.response?.status !== 401) {
        console.error('Failed to load ingestion events', error);
      }
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
    void loadIngestionEvents();
  }, [loadProfiles, loadIngestionEvents]);

  async function handleTriggerSync() {
    setSyncing(true);
    try {
      const { data } = await api.post('/api/ingestion/sync');
      window.alert(
        `Sync concluido: ${data.ingested} novos itens em ${data.connections} conexoes.`,
      );
      await loadIngestionEvents();
    } catch (error) {
      console.error('Sync failed', error);
      window.alert('Falha ao sincronizar perfis Instagram.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateProfile(event) {
    event.preventDefault();
    setCreating(true);
    setLastInviteUrl('');

    try {
      const { data } = await api.post('/api/licensed-profiles', {
        displayName: displayName.trim(),
        inviteeEmail: inviteeEmail.trim() || undefined,
      });
      setLastInviteUrl(data.invite?.inviteUrl ?? '');
      setDisplayName('');
      setInviteeEmail('');
      await loadProfiles();
    } catch (error) {
      console.error('Failed to create profile', error);
      window.alert('Nao foi possivel cadastrar o perfil.');
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyInvite(token) {
    const url = buildInviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      window.alert('Link de convite copiado.');
    } catch {
      window.prompt('Copie o link de convite:', url);
    }
  }

  async function handleSelectProfile(profileId) {
    const profile = profiles.find((p) => p.id === profileId);
    const connection = profile?.socialConnections?.[0];
    if (!connection || connection.status !== 'ACTIVE') {
      window.alert('Este perfil ainda nao autorizou o Instagram.');
      return;
    }

    setSelectedProfileId(profileId);
    setLoadingPosts(true);
    try {
      const response = await api.get(`/api/consultants/${profileId}/posts`);
      setPosts(response.data ?? []);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      console.error('Failed to load posts', error);
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }

  async function handleDownloadVideo(videoId) {
    setDownloadingId(videoId);
    try {
      const response = await api.post(
        '/api/videos/download-stream',
        { videoId, consultantId: selectedProfileId },
        { responseType: 'blob' },
      );

      const fileUrl = URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = fileUrl;
      link.download = `video_${videoId}.mp4`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(fileUrl);
    } catch (error) {
      console.error('Failed to download video', error);
      window.alert('Nao foi possivel baixar o video.');
    } finally {
      setDownloadingId('');
    }
  }

  function handleLogout() {
    clearStoredAuth();
    navigate('/login', { replace: true });
  }

  return (
    <main className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Monitoria de conteudo</h1>
          <p>
            {userEmail
              ? `Sessao: ${userEmail}. Cadastre terceiros e envie o link de autorizacao do Instagram.`
              : 'Cadastre terceiros e envie o link de autorizacao do Instagram.'}
          </p>
        </div>
        <button type="button" className={styles.logout} onClick={handleLogout}>
          Sair
        </button>
      </header>

      <section className={styles.section}>
        <h2>Cadastrar terceiro</h2>
        <form className={styles.form} onSubmit={handleCreateProfile}>
          <label>
            Nome / identificacao
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex.: Consultor Joao"
              required
            />
          </label>
          <label>
            Email do convidado (opcional)
            <input
              type="email"
              value={inviteeEmail}
              onChange={(e) => setInviteeEmail(e.target.value)}
              placeholder="joao@example.com"
            />
          </label>
          <button type="submit" className={styles.primary} disabled={creating}>
            {creating ? 'Cadastrando...' : 'Cadastrar e gerar convite'}
          </button>
        </form>
        {lastInviteUrl && (
          <div className={styles.inviteBox}>
            <p>Convite gerado — envie este link ao terceiro:</p>
            <code className={styles.inviteUrl}>{lastInviteUrl}</code>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void navigator.clipboard.writeText(lastInviteUrl)}
            >
              Copiar link
            </button>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Ingestao de conteudo</h2>
          <button
            type="button"
            className={styles.secondary}
            disabled={syncing}
            onClick={() => void handleTriggerSync()}
          >
            {syncing ? 'Sincronizando...' : 'Sincronizar Instagram agora'}
          </button>
        </div>
        {ingestionEvents.length > 0 ? (
          <ul className={styles.eventList}>
            {ingestionEvents.slice(0, 8).map((event) => (
              <li key={event.id}>
                <span className={styles.badge}>{event.source}</span>
                <span className={styles.badge}>{event.status}</span>
                <span>{event.externalMediaId ?? event.id.slice(0, 8)}</span>
                <small>{new Date(event.receivedAt).toLocaleString('pt-BR')}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>
            Nenhum evento ingerido ainda. Conecte um perfil e execute a sincronizacao.
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h2>Perfis licenciados</h2>
        {loadingProfiles ? (
          <p>Carregando...</p>
        ) : profiles.length === 0 ? (
          <p className={styles.muted}>Nenhum perfil cadastrado ainda.</p>
        ) : (
          <div className={styles.grid}>
            {profiles.map((profile) => {
              const connection = profile.socialConnections?.[0];
              const pendingInvite = profile.invites?.[0];
              const title =
                connection?.username ??
                profile.displayName ??
                'Perfil sem nome';

              return (
                <article
                  key={profile.id}
                  className={`${styles.card} ${
                    selectedProfileId === profile.id ? styles.selected : ''
                  }`}
                >
                  <strong>@{title.replace(/^@/, '')}</strong>
                  <span className={`${styles.status} ${statusClass(profile)}`}>
                    {connectionLabel(profile)}
                  </span>
                  {profile.inviteeEmail && (
                    <span className={styles.muted}>{profile.inviteeEmail}</span>
                  )}
                  <div className={styles.cardActions}>
                    {pendingInvite?.token && (
                      <button
                        type="button"
                        className={styles.secondary}
                        onClick={() => handleCopyInvite(pendingInvite.token)}
                      >
                        Copiar convite
                      </button>
                    )}
                    {connection?.status === 'ACTIVE' && (
                      <button
                        type="button"
                        className={styles.primary}
                        onClick={() => handleSelectProfile(profile.id)}
                      >
                        Ver posts
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedProfileId && (
        <section className={styles.section}>
          <h2>Posts do perfil</h2>
          {loadingPosts ? (
            <p>Carregando posts...</p>
          ) : posts.length === 0 ? (
            <p className={styles.muted}>Nenhum post encontrado.</p>
          ) : (
            <div className={styles.posts}>
              {posts.map((post) => (
                <article key={post.id} className={styles.post}>
                  <div>
                    <p className={styles.caption}>{post.caption || 'Sem legenda'}</p>
                    <small>{new Date(post.timestamp).toLocaleDateString('pt-BR')}</small>
                    <span className={styles.badge}>{post.media_type}</span>
                  </div>
                  {post.media_type === 'VIDEO' && (
                    <button
                      type="button"
                      className={styles.download}
                      disabled={downloadingId === post.id}
                      onClick={() => handleDownloadVideo(post.id)}
                    >
                      {downloadingId === post.id ? 'Baixando...' : 'Baixar MP4'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

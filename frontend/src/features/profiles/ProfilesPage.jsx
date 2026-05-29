import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import {
  buildInviteUrl,
  connectionLabel,
  connectionTone,
  profileTitle,
} from '../../lib/profile-utils';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import styles from './ProfilesPage.module.css';

export default function ProfilesPage() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState('');

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/licensed-profiles');
      setProfiles(response.data ?? []);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/login', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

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
    } catch {
      window.alert('Nao foi possivel cadastrar o perfil.');
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyInvite(token) {
    const url = buildInviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      window.alert('Link copiado.');
    } catch {
      window.prompt('Copie o link:', url);
    }
  }

  async function handleSelectProfile(profileId) {
    const profile = profiles.find((p) => p.id === profileId);
    if (profile?.socialConnections?.[0]?.status !== 'ACTIVE') {
      window.alert('Este perfil ainda nao autorizou o Instagram.');
      return;
    }
    setSelectedProfileId(profileId);
    setLoadingPosts(true);
    try {
      const response = await api.get(`/api/consultants/${profileId}/posts`);
      setPosts(response.data ?? []);
    } catch {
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
    } catch {
      window.alert('Nao foi possivel baixar o video.');
    } finally {
      setDownloadingId('');
    }
  }

  return (
    <>
      <PageHeader
        title="Perfis licenciados"
        description="Cadastre terceiros (consultores/influenciadores) e envie o convite para autorizar o Instagram."
      />

      <Card title="Cadastrar terceiro">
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
          <Button type="submit" disabled={creating}>
            {creating ? 'Cadastrando...' : 'Cadastrar e gerar convite'}
          </Button>
        </form>
        {lastInviteUrl && (
          <div className={styles.inviteBox}>
            <p>Convite gerado:</p>
            <code>{lastInviteUrl}</code>
            <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(lastInviteUrl)}>
              Copiar link
            </Button>
          </div>
        )}
      </Card>

      <Card title="Perfis monitorados" className={styles.spaced}>
        {loading ? (
          <p className={styles.muted}>Carregando...</p>
        ) : profiles.length === 0 ? (
          <EmptyState title="Nenhum perfil" description="Cadastre o primeiro terceiro acima." />
        ) : (
          <div className={styles.grid}>
            {profiles.map((profile) => {
              const pendingInvite = profile.invites?.[0];
              const isActive = profile.socialConnections?.[0]?.status === 'ACTIVE';
              return (
                <article
                  key={profile.id}
                  className={`${styles.profileCard} ${
                    selectedProfileId === profile.id ? styles.selected : ''
                  }`}
                >
                  <div className={styles.profileHeader}>
                    <strong>@{profileTitle(profile)}</strong>
                    <StatusBadge tone={connectionTone(profile)}>
                      {connectionLabel(profile)}
                    </StatusBadge>
                  </div>
                  {profile.inviteeEmail && (
                    <span className={styles.muted}>{profile.inviteeEmail}</span>
                  )}
                  <div className={styles.actions}>
                    {pendingInvite?.token && (
                      <Button
                        variant="secondary"
                        onClick={() => handleCopyInvite(pendingInvite.token)}
                      >
                        Copiar convite
                      </Button>
                    )}
                    {isActive && (
                      <Button variant="primary" onClick={() => handleSelectProfile(profile.id)}>
                        Ver posts
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      {selectedProfileId && (
        <Card title="Posts do perfil" className={styles.spaced}>
          {loadingPosts ? (
            <p className={styles.muted}>Carregando posts...</p>
          ) : posts.length === 0 ? (
            <EmptyState title="Sem posts" description="Nenhum post retornado pela API." />
          ) : (
            <ul className={styles.posts}>
              {posts.map((post) => (
                <li key={post.id} className={styles.post}>
                  <div>
                    <p>{post.caption || 'Sem legenda'}</p>
                    <small>{new Date(post.timestamp).toLocaleDateString('pt-BR')}</small>
                    <StatusBadge tone="info">{post.media_type}</StatusBadge>
                  </div>
                  {post.media_type === 'VIDEO' && (
                    <Button
                      variant="secondary"
                      disabled={downloadingId === post.id}
                      onClick={() => handleDownloadVideo(post.id)}
                    >
                      {downloadingId === post.id ? 'Baixando...' : 'Baixar MP4'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}

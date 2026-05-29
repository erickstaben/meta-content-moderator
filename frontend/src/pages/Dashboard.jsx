import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearStoredAuth, createApiClient } from '../auth/session';
import styles from './Dashboard.module.css';

const api = createApiClient();

export default function Dashboard() {
  const navigate = useNavigate();
  const [consultants, setConsultants] = useState([]);
  const [selectedConsultant, setSelectedConsultant] = useState('');
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const userEmail = localStorage.getItem('userEmail');

  useEffect(() => {
    async function loadConsultants() {
      try {
        const response = await api.get('/api/consultants');
        setConsultants(response.data ?? []);
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        console.error('Failed to load consultants', error);
      }
    }

    void loadConsultants();
  }, [navigate]);

  async function handleSelectConsultant(consultantId) {
    setSelectedConsultant(consultantId);
    setLoadingPosts(true);
    try {
      const response = await api.get(`/api/consultants/${consultantId}/posts`);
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
        {
          videoId,
          consultantId: selectedConsultant,
        },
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
          <h1>Painel de Downloads</h1>
          <p>
            {userEmail
              ? `Sessao: ${userEmail}. Selecione um perfil licenciado e baixe os videos.`
              : 'Selecione um perfil licenciado e baixe os videos disponiveis.'}
          </p>
        </div>
        <button type="button" className={styles.logout} onClick={handleLogout}>
          Sair
        </button>
      </header>

      <section className={styles.section}>
        <h2>Consultores conectados</h2>
        <div className={styles.grid}>
          {consultants.map((consultant) => (
            <button
              key={consultant.id}
              type="button"
              className={`${styles.card} ${
                selectedConsultant === consultant.id ? styles.selected : ''
              }`}
              onClick={() => handleSelectConsultant(consultant.id)}
            >
              <strong>@{consultant.instagram_username}</strong>
              <span>{consultant.id.slice(0, 8)}...</span>
            </button>
          ))}
        </div>
      </section>

      {selectedConsultant && (
        <section className={styles.section}>
          <h2>Posts do consultor</h2>
          {loadingPosts ? (
            <p>Carregando posts...</p>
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

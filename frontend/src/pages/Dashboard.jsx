import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import styles from './Dashboard.module.css';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export default function Dashboard() {
  const [consultants, setConsultants] = useState([]);
  const [selectedConsultant, setSelectedConsultant] = useState('');
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const token = localStorage.getItem('token');

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  useEffect(() => {
    async function loadConsultants() {
      try {
        const response = await axios.get(`${API_BASE}/api/consultants`, {
          headers: authHeaders,
        });
        setConsultants(response.data ?? []);
      } catch (error) {
        console.error('Failed to load consultants', error);
      }
    }

    void loadConsultants();
  }, [authHeaders]);

  async function handleSelectConsultant(consultantId) {
    setSelectedConsultant(consultantId);
    setLoadingPosts(true);
    try {
      const response = await axios.get(
        `${API_BASE}/api/consultants/${consultantId}/posts`,
        { headers: authHeaders },
      );
      setPosts(response.data ?? []);
    } catch (error) {
      console.error('Failed to load posts', error);
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }

  async function handleDownloadVideo(videoId) {
    setDownloadingId(videoId);
    try {
      const response = await axios.post(
        `${API_BASE}/api/videos/download-stream`,
        {
          videoId,
          consultantId: selectedConsultant,
        },
        {
          headers: authHeaders,
          responseType: 'blob',
        },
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
    localStorage.removeItem('token');
    window.location.href = '/';
  }

  return (
    <main className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Painel de Downloads</h1>
          <p>Selecione um consultor e baixe os videos disponiveis.</p>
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

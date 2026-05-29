import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import styles from './Home.module.css';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export default function Connect() {
  const [searchParams] = useSearchParams();
  const invite = searchParams.get('invite');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!invite) {
      setError('Link de convite invalido.');
      return;
    }

    async function loadPreview() {
      try {
        const { data } = await axios.get(`${API_BASE}/api/invites/${invite}`);
        setPreview(data);
      } catch {
        setError('Convite expirado ou invalido.');
      }
    }

    void loadPreview();
  }, [invite]);

  const instagramAuthUrl = useMemo(() => {
    if (!invite) {
      return '';
    }

    const clientId = import.meta.env.VITE_INSTAGRAM_CLIENT_ID ?? '';
    const redirectUri =
      import.meta.env.VITE_INSTAGRAM_REDIRECT_URI ??
      `${API_BASE}/auth/instagram/callback`;
    const scope = 'instagram_business_basic';

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      response_type: 'code',
      state: invite,
    });

    return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
  }, [invite]);

  if (error) {
    return (
      <main className={styles.container}>
        <section className={styles.card}>
          <h1>Convite invalido</h1>
          <p>{error}</p>
        </section>
      </main>
    );
  }

  if (!preview) {
    return (
      <main className={styles.container}>
        <section className={styles.card}>
          <p>Carregando convite...</p>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <h1>Autorizar Instagram</h1>
        <p>
          <strong>{preview.tenantName}</strong> solicita acesso para monitorar
          publicacoes de{' '}
          <strong>{preview.profileDisplayName ?? 'seu perfil'}</strong> conforme
          o contrato da marca.
        </p>
        <a className={styles.cta} href={instagramAuthUrl}>
          Autorizar com Instagram
        </a>
        <p style={{ marginTop: 16, fontSize: 14, color: '#6b7280' }}>
          Voce nao precisa criar conta na plataforma — apenas autorizar o acesso.
        </p>
      </section>
    </main>
  );
}

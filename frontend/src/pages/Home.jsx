import { useMemo } from 'react';
import styles from './Home.module.css';

export default function Home() {
  const instagramAuthUrl = useMemo(() => {
    const clientId = import.meta.env.VITE_INSTAGRAM_CLIENT_ID ?? '';
    const redirectUri = import.meta.env.VITE_INSTAGRAM_REDIRECT_URI
      ? String(import.meta.env.VITE_INSTAGRAM_REDIRECT_URI)
      : `${window.location.origin}/auth/instagram/callback`;
    const scope = 'instagram_business_basic,instagram_manage_contents';

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      response_type: 'code',
    });

    return `https://api.instagram.com/oauth/authorize?${params.toString()}`;
  }, []);

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <h1>Instagram Video Downloader</h1>
        <p>
          Autorize o acesso da conta Instagram profissional e baixe videos em
          MP4 com seguranca.
        </p>
        <a className={styles.cta} href={instagramAuthUrl}>
          Conectar Instagram
        </a>
      </section>
    </main>
  );
}

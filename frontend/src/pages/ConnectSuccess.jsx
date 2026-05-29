import { useSearchParams } from 'react-router-dom';
import styles from './Home.module.css';

export default function ConnectSuccess() {
  const [searchParams] = useSearchParams();
  const username = searchParams.get('username');
  const tenant = searchParams.get('tenant');

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <h1>Conta conectada</h1>
        <p>
          {username
            ? `@${username} foi associado com sucesso`
            : 'Instagram associado com sucesso'}
          {tenant ? ` para ${tenant}.` : '.'}
        </p>
        <p style={{ color: '#6b7280' }}>
          Pode fechar esta pagina. A marca vera suas publicacoes no painel de
          monitoria.
        </p>
      </section>
    </main>
  );
}

import { useSearchParams } from 'react-router-dom';
import styles from './Home.module.css';

export default function ConnectError() {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason') ?? 'unknown';

  const message =
    reason === 'missing_invite'
      ? 'Link de convite ausente. Peça um novo link à marca.'
      : 'Nao foi possivel concluir a autorizacao. Tente novamente ou solicite um novo convite.';

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <h1>Falha na conexao</h1>
        <p>{message}</p>
      </section>
    </main>
  );
}

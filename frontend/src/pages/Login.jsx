import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../auth/session';
import styles from './Home.module.css';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@default.local');
  const [password, setPassword] = useState('changeme');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Email ou senha invalidos.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <h1>Monitoria de conteudo</h1>
        <p>Acesso para administradores da marca (tenant).</p>
        <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
          <label htmlFor="email" style={{ display: 'block', marginBottom: 8 }}>
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', marginBottom: 16, padding: 10 }}
          />
          <label htmlFor="password" style={{ display: 'block', marginBottom: 8 }}>
            Senha
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: '100%', marginBottom: 16, padding: 10 }}
          />
          {error && <p style={{ color: '#b91c1c' }}>{error}</p>}
          <button type="submit" className={styles.cta} disabled={loading}>
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
        <p style={{ marginTop: 24, fontSize: 14, color: '#6b7280' }}>
          Terceiro convidado? Use o link de convite enviado pela sua marca — nao
          faca login aqui.
        </p>
      </section>
    </main>
  );
}

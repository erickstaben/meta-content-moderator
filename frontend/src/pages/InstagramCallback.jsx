import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function InstagramCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (error) {
      window.alert('Falha na autenticacao com Instagram.');
      navigate('/', { replace: true });
      return;
    }

    if (token) {
      localStorage.setItem('token', token);

      const consultantId = searchParams.get('consultantId');
      const username = searchParams.get('username');
      const tenantSlug = searchParams.get('tenantSlug');

      if (consultantId) {
        localStorage.setItem('consultantId', consultantId);
      }
      if (username) {
        localStorage.setItem('username', username);
      }
      if (tenantSlug) {
        localStorage.setItem('tenantSlug', tenantSlug);
      }

      navigate('/dashboard', { replace: true });
      return;
    }

    navigate('/', { replace: true });
  }, [navigate, searchParams]);

  return (
    <main style={{ padding: '2rem', textAlign: 'center' }}>
      <h2>Autenticando conta Instagram...</h2>
      <p>Voce sera redirecionado automaticamente.</p>
    </main>
  );
}

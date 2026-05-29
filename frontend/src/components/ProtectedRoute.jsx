import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  clearStoredAuth,
  fetchSession,
  getStoredAuth,
  isPlatformAdminSession,
} from '../auth/session';

export default function ProtectedRoute({ children }) {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    async function verify() {
      const { token } = getStoredAuth();
      if (!token) {
        setStatus('unauthenticated');
        return;
      }

      try {
        const session = await fetchSession();
        if (!session || !isPlatformAdminSession(session)) {
          clearStoredAuth();
          setStatus('unauthenticated');
          return;
        }
        setStatus('ok');
      } catch {
        clearStoredAuth();
        setStatus('unauthenticated');
      }
    }

    void verify();
  }, []);

  if (status === 'loading') {
    return (
      <main style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Verificando sessao...</p>
      </main>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
}

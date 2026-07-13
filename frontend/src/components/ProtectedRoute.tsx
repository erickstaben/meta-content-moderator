import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import {
  clearStoredAuth,
  fetchSession,
  getStoredAuth,
  isPlatformAdminSession,
} from '@/auth/session';

type Props = {
  children: ReactNode;
};

type AuthStatus = 'loading' | 'unauthenticated' | 'ok';

export default function ProtectedRoute({ children }: Props) {
  const [status, setStatus] = useState<AuthStatus>('loading');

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
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-8">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
        <p className="text-sm text-muted-foreground">Verificando sessão...</p>
      </main>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
}

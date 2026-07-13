import { CheckCircle2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PlatformBadge } from '@/components/domain/PlatformBadge';
import { PublicShell } from '@/components/layout/PublicShell';

export default function ConnectSuccess() {
  const [searchParams] = useSearchParams();
  const username = searchParams.get('username');
  const tenant = searchParams.get('tenant');

  return (
    <PublicShell>
      <section className="space-y-4 rounded-lg border border-border bg-card p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-verdict-pass" aria-hidden />
        <div className="flex justify-center">
          <PlatformBadge platform="INSTAGRAM" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">Conta conectada</h1>
        <p className="text-sm text-muted-foreground">
          {username ? (
            <>
              <strong className="text-foreground">@{username}</strong> foi associado com sucesso
            </>
          ) : (
            'Rede social associada com sucesso'
          )}
          {tenant ? (
            <>
              {' '}
              para <strong className="text-foreground">{tenant}</strong>.
            </>
          ) : (
            '.'
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          Pode fechar esta página. A marca verá as suas publicações no painel de monitoria.
        </p>
      </section>
    </PublicShell>
  );
}

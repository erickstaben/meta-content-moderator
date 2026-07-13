import { AlertCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PublicShell } from '@/components/layout/PublicShell';

const REASONS: Record<string, string> = {
  missing_invite: 'Link de convite ausente. Peça um novo link à marca.',
  expired_invite: 'Este convite expirou. Solicite um novo link à marca.',
  oauth_denied: 'Autorização cancelada no Instagram. Pode tentar novamente.',
};

export default function ConnectError() {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason') ?? 'unknown';

  const message =
    REASONS[reason] ??
    'Não foi possível concluir a autorização. Tente novamente ou solicite um novo convite.';

  return (
    <PublicShell>
      <section className="space-y-4 rounded-lg border border-border bg-card p-6 text-center shadow-sm">
        <AlertCircle className="mx-auto h-12 w-12 text-verdict-fail" aria-hidden />
        <h1 className="text-xl font-semibold text-foreground">Falha na conexão</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        <p className="text-xs text-muted-foreground">
          Se o problema persistir, contacte a marca que o convidou.
        </p>
      </section>
    </PublicShell>
  );
}

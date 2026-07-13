import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PlatformBadge } from '@/components/domain/PlatformBadge';
import { PublicShell } from '@/components/layout/PublicShell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const API_BASE = import.meta.env.VITE_API_URL || '';

type InvitePreview = {
  tenantName: string;
  profileDisplayName: string | null;
};

export default function Connect() {
  const [searchParams] = useSearchParams();
  const invite = searchParams.get('invite');
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!invite) {
      setError('Link de convite inválido.');
      return;
    }

    async function loadPreview() {
      try {
        const { data } = await axios.get<InvitePreview>(`${API_BASE}/api/invites/${invite}`);
        setPreview(data);
      } catch {
        setError('Convite expirado ou inválido.');
      }
    }

    void loadPreview();
  }, [invite]);

  const instagramAuthUrl = useMemo(() => {
    if (!invite) return '';

    const clientId = import.meta.env.VITE_INSTAGRAM_CLIENT_ID ?? '';
    const redirectUri =
      import.meta.env.VITE_INSTAGRAM_REDIRECT_URI ?? `${API_BASE}/auth/instagram/callback`;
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
      <PublicShell>
        <section className="space-y-4 rounded-lg border border-border bg-card p-6 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-foreground">Convite inválido</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <p className="text-sm text-muted-foreground">
            Peça um novo link à marca que o convidou.
          </p>
        </section>
      </PublicShell>
    );
  }

  if (!preview) {
    return (
      <PublicShell>
        <div className="space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm">
          <Skeleton className="mx-auto h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <section className="space-y-6 rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="space-y-2 text-center">
          <div className="flex justify-center">
            <PlatformBadge platform="INSTAGRAM" />
          </div>
          <h1 className="text-xl font-semibold text-foreground">Autorizar rede social</h1>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{preview.tenantName}</strong> solicita acesso para
            monitorar publicações de{' '}
            <strong className="text-foreground">
              {preview.profileDisplayName ?? 'o seu perfil'}
            </strong>{' '}
            conforme o contrato da marca.
          </p>
        </div>

        <Button className="w-full" size="lg" asChild>
          <a href={instagramAuthUrl}>Autorizar com Instagram</a>
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Não precisa criar conta na plataforma — apenas autorizar o acesso.
        </p>
      </section>
    </PublicShell>
  );
}

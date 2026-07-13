import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { fetchProfile, resendInvite, updateProfile } from '@/api/profiles';
import { triggerSync } from '@/api/ingestion';
import { PlatformBadge } from '@/components/domain/PlatformBadge';
import { VerdictBadge, type Verdict } from '@/components/domain/VerdictBadge';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildInviteUrl, connectionLabel, profileTitle } from '@/lib/status';
import { formatDate, formatRelative } from '@/lib/format';

export default function ProfileDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('overview');

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => fetchProfile(id!),
    enabled: !!id,
  });

  const syncMutation = useMutation({
    mutationFn: () => triggerSync(id),
    onSuccess: (result) => {
      toast.success(`Sync: ${result.ingested} novos itens.`);
      void queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
    onError: () => toast.error('Falha na sincronização.'),
  });

  const disableMutation = useMutation({
    mutationFn: (disabled: boolean) => updateProfile(id!, { disabled }),
    onSuccess: () => {
      toast.success('Estado atualizado.');
      void queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => resendInvite(id!),
    onSuccess: (result) => {
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      toast.success('Convite copiado.');
      void queryClient.invalidateQueries({ queryKey: ['profile', id] });
    },
  });

  if (isLoading) {
    return <Skeleton className="h-48 w-full" />;
  }

  if (error || !profile) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center">
        <p className="text-sm text-destructive">Perfil não encontrado.</p>
        <Button variant="link" asChild className="mt-2">
          <Link to="/dashboard/profiles">Voltar à lista</Link>
        </Button>
      </div>
    );
  }

  const connection = profile.socialConnections?.[0];
  const posts = profile.mediaAssets ?? [];

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-4 -ml-2" asChild>
        <Link to="/dashboard/profiles">
          <ArrowLeft className="h-4 w-4" />
          Voltar aos licenciados
        </Link>
      </Button>

      <PageHeader
        title={`@${profileTitle(profile)}`}
        description={profile.displayName ?? profile.inviteeEmail ?? 'Perfil licenciado'}
        actions={
          !profile.disabledAt && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!connection || syncMutation.isPending}
                onClick={() => syncMutation.mutate()}
              >
                <RefreshCw className="h-4 w-4" />
                Sincronizar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => disableMutation.mutate(true)}
              >
                Desabilitar
              </Button>
            </div>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge variant="outline">{connectionLabel(profile)}</Badge>
        {profile.disabledAt && (
          <Badge variant="secondary">
            Ingestão pausada desde {formatDate(profile.disabledAt)}
          </Badge>
        )}
        {profile.disabledAt && (
          <Button variant="outline" size="sm" onClick={() => disableMutation.mutate(false)}>
            Reativar
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Visão</TabsTrigger>
          <TabsTrigger value="posts">Conteúdos</TabsTrigger>
          <TabsTrigger value="connection">Conexão</TabsTrigger>
          <TabsTrigger value="invites">Convites</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <MetricStrip
            items={[
              { label: 'Posts ingeridos', value: profile._count?.mediaAssets ?? 0 },
              {
                label: 'Alertas',
                value: profile._count?.violationAlerts ?? 0,
                tone: (profile._count?.violationAlerts ?? 0) > 0 ? 'warning' : 'default',
              },
              { label: 'Eventos', value: profile._count?.ingestionEvents ?? 0 },
            ]}
          />
        </TabsContent>

        <TabsContent value="posts">
          <div className="rounded-lg border border-border bg-card">
            {posts.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum post ingerido. Execute a sincronização.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Veredito</TableHead>
                    <TableHead>Ingerido</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {posts.map((post: {
                    id: string;
                    externalMediaId: string;
                    mediaType: string | null;
                    storageKey: string | null;
                    createdAt: string;
                    analysisResults?: Array<{ verdict: Verdict }>;
                  }) => {
                    const latest = post.analysisResults?.[0];
                    return (
                      <TableRow key={post.id}>
                        <TableCell className="font-mono text-xs">{post.externalMediaId}</TableCell>
                        <TableCell className="text-muted-foreground">{post.mediaType ?? '—'}</TableCell>
                        <TableCell>
                          {latest ? (
                            <VerdictBadge verdict={latest.verdict} />
                          ) : (
                            <Badge variant="outline">Pendente</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatRelative(post.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="connection">
          <div className="rounded-lg border border-border bg-card p-6 text-sm">
            {!connection ? (
              <p className="text-muted-foreground">
                Sem conexão activa. Envie um convite na aba Convites.
              </p>
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Rede</dt>
                  <dd className="mt-1">
                    <PlatformBadge platform="INSTAGRAM" />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Utilizador</dt>
                  <dd>@{connection.username}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Estado</dt>
                  <dd>{connection.status}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Último sync</dt>
                  <dd>{formatDate(connection.lastSyncedAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Token expira</dt>
                  <dd>{formatDate(connection.expiresAt)}</dd>
                </div>
              </dl>
            )}
          </div>
        </TabsContent>

        <TabsContent value="invites">
          <div className="rounded-lg border border-border bg-card p-6">
            <div className="mb-4 flex justify-end">
              {!connection && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={resendMutation.isPending}
                  onClick={() => resendMutation.mutate()}
                >
                  Gerar novo convite
                </Button>
              )}
            </div>
            {profile.invites?.length ? (
              <ul className="space-y-3 text-sm">
                {profile.invites.map((inv: { id: string; status: string; expiresAt: string; token: string }) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{inv.status}</Badge>
                      <span className="text-muted-foreground">
                        Expira {formatDate(inv.expiresAt)}
                      </span>
                    </div>
                    {inv.status === 'PENDING' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard.writeText(buildInviteUrl(inv.token));
                          toast.success('Link copiado.');
                        }}
                      >
                        Copiar link
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhum convite registado.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

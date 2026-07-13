import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MoreHorizontal, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  createProfile,
  deleteProfile,
  fetchProfiles,
  resendInvite,
  updateProfile,
} from '@/api/profiles';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildInviteUrl, connectionLabel, profileTitle } from '@/lib/status';
import { formatDate } from '@/lib/format';

type Profile = {
  id: string;
  displayName: string | null;
  inviteeEmail: string | null;
  disabledAt: string | null;
  createdAt: string;
  socialConnections?: Array<{ status: string; username: string }>;
  invites?: Array<{ token: string; status: string }>;
};

export default function ProfilesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['profiles', debouncedSearch, page],
    queryFn: () =>
      fetchProfiles({ search: debouncedSearch || undefined, page, pageSize: 20 }),
  });

  const createMutation = useMutation({
    mutationFn: createProfile,
    onSuccess: (result) => {
      toast.success('Perfil criado. Convite copiado.');
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      setCreateOpen(false);
      setDisplayName('');
      setInviteeEmail('');
      void queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao criar perfil.'),
  });

  const disableMutation = useMutation({
    mutationFn: ({ id, disabled }: { id: string; disabled: boolean }) =>
      updateProfile(id, { disabled }),
    onSuccess: () => {
      toast.success('Estado do perfil atualizado.');
      void queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao atualizar perfil.'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProfile,
    onSuccess: () => {
      toast.success('Perfil removido.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao remover perfil.'),
  });

  const resendMutation = useMutation({
    mutationFn: resendInvite,
    onSuccess: (result) => {
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      toast.success('Novo convite copiado.');
    },
    onError: () => toast.error('Falha ao reenviar convite.'),
  });

  const items = (data?.items ?? []) as Profile[];

  return (
    <>
      <PageHeader
        title="Licenciados"
        description="Perfis autorizados a representar a marca."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo licenciado
          </Button>
        }
      />

      <div className="mb-4 flex items-end gap-3">
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Pesquisar</Label>
          <Input
            placeholder="Nome ou @instagram…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {data?.total != null && (
          <p className="pb-2 text-sm text-muted-foreground">{data.total} perfil(is)</p>
        )}
      </div>

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={`sk-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-destructive">Erro ao carregar perfis.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Nenhum licenciado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cadastre o primeiro terceiro para iniciar a monitoria.
            </p>
            <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
              Novo licenciado
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Perfil</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Email convite</TableHead>
                <TableHead>Cadastro</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button
                      type="button"
                      className="font-medium text-foreground hover:text-primary"
                      onClick={() => navigate(`/dashboard/profiles/${row.id}`)}
                    >
                      @{profileTitle(row)}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{connectionLabel(row)}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.inviteeEmail ?? '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/dashboard/profiles/${row.id}`)}>
                          Ver detalhe
                        </DropdownMenuItem>
                        {row.invites?.[0] && (
                          <DropdownMenuItem
                            onClick={() => {
                              void navigator.clipboard.writeText(
                                buildInviteUrl(row.invites![0].token),
                              );
                              toast.success('Link copiado.');
                            }}
                          >
                            Copiar convite
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          disabled={!!row.socialConnections?.[0]}
                          onClick={() => resendMutation.mutate(row.id)}
                        >
                          Reenviar convite
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() =>
                            disableMutation.mutate({ id: row.id, disabled: !row.disabledAt })
                          }
                        >
                          {row.disabledAt ? 'Reativar' : 'Desabilitar'}
                        </DropdownMenuItem>
                        <DropdownMenuItem destructive onClick={() => setDeleteTarget(row)}>
                          Remover
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <span className="text-muted-foreground">
            Página {page} de {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Seguinte
          </Button>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo licenciado</DialogTitle>
            <DialogDescription>
              Cria o perfil e gera um link de convite para autorização da rede.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="displayName">Nome / identificador</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="ex: influencer_nome"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inviteeEmail">Email do convidado (opcional)</Label>
              <Input
                id="inviteeEmail"
                type="email"
                value={inviteeEmail}
                onChange={(e) => setInviteeEmail(e.target.value)}
                placeholder="email@exemplo.com"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!displayName.trim() || createMutation.isPending}
              onClick={() =>
                createMutation.mutate({
                  displayName: displayName.trim(),
                  inviteeEmail: inviteeEmail.trim() || undefined,
                })
              }
            >
              {createMutation.isPending ? 'A criar…' : 'Criar e gerar convite'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover licenciado</DialogTitle>
            <DialogDescription>
              Tem a certeza que deseja remover @{profileTitle(deleteTarget ?? {})}? Esta ação é
              irreversível.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

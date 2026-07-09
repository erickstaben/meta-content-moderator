import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  createProfile,
  deleteProfile,
  fetchProfiles,
  resendInvite,
  updateProfile,
} from '../../api/profiles';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import DropdownMenu from '../../components/ui/DropdownMenu';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import SearchInput from '../../components/ui/SearchInput';
import StatusBadge from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import {
  buildInviteUrl,
  connectionLabel,
  connectionTone,
  profileTitle,
} from '../../lib/status';
import { formatDate } from '../../lib/format';
import styles from './ProfilesPage.module.css';

export default function ProfilesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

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
      toast.success('Perfil criado. Convite gerado.');
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      setCreateOpen(false);
      setDisplayName('');
      setInviteeEmail('');
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao criar perfil.'),
  });

  const disableMutation = useMutation({
    mutationFn: ({ id, disabled }) => updateProfile(id, { disabled }),
    onSuccess: () => {
      toast.success('Estado do perfil atualizado.');
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao atualizar perfil.'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProfile,
    onSuccess: () => {
      toast.success('Perfil removido.');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: () => toast.error('Falha ao remover perfil.'),
  });

  const resendMutation = useMutation({
    mutationFn: resendInvite,
    onSuccess: (result) => {
      void navigator.clipboard.writeText(result.invite.inviteUrl);
      toast.success('Novo convite copiado para a área de transferência.');
    },
    onError: () => toast.error('Falha ao reenviar convite.'),
  });

  const items = data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Licenciados"
        description="Pesquise, acompanhe e gira os perfis monitorizados da marca."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus size={18} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Novo licenciado
          </Button>
        }
      />

      <Card>
        <div className={styles.toolbar}>
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Pesquisar por nome ou @instagram..."
          />
          {data?.total != null && (
            <span className={styles.count}>{data.total} perfil(is)</span>
          )}
        </div>

        <DataTable
          loading={isLoading}
          error={error ? 'Não foi possível carregar os perfis.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Nenhum licenciado"
          emptyDescription="Cadastre o primeiro terceiro para iniciar a monitoria."
          emptyAction={
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              Novo licenciado
            </Button>
          }
          columns={[
            { key: 'name', header: 'Perfil', width: '1.2fr', render: (row) => (
              <button
                type="button"
                className={styles.nameLink}
                onClick={() => navigate(`/dashboard/profiles/${row.id}`)}
              >
                @{profileTitle(row)}
              </button>
            )},
            { key: 'status', header: 'Estado', width: '160px', render: (row) => (
              <StatusBadge tone={connectionTone(row)}>{connectionLabel(row)}</StatusBadge>
            )},
            { key: 'email', header: 'Email convite', width: '1fr', render: (row) => (
              <span className={styles.muted}>{row.inviteeEmail ?? '—'}</span>
            )},
            { key: 'created', header: 'Cadastro', width: '140px', render: (row) => (
              <span className={styles.muted}>{formatDate(row.createdAt)}</span>
            )},
            { key: 'actions', header: '', width: '48px', render: (row) => (
              <DropdownMenu
                items={[
                  {
                    label: 'Ver detalhe',
                    onClick: () => navigate(`/dashboard/profiles/${row.id}`),
                  },
                  ...(row.invites?.[0]
                    ? [{
                        label: 'Copiar convite',
                        onClick: () => {
                          void navigator.clipboard.writeText(
                            buildInviteUrl(row.invites[0].token),
                          );
                          toast.success('Link copiado.');
                        },
                      }]
                    : []),
                  {
                    label: 'Reenviar convite',
                    disabled: !!row.socialConnections?.[0],
                    onClick: () => resendMutation.mutate(row.id),
                  },
                  {
                    label: row.disabledAt ? 'Reativar' : 'Desabilitar',
                    onClick: () =>
                      disableMutation.mutate({ id: row.id, disabled: !row.disabledAt }),
                  },
                  {
                    label: 'Remover',
                    danger: true,
                    onClick: () => setDeleteTarget(row),
                  },
                ]}
              />
            )},
          ]}
          rows={items}
        />

        {data && data.totalPages > 1 && (
          <div className={styles.pagination}>
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </Button>
            <span>
              Página {page} de {data.totalPages}
            </span>
            <Button
              variant="secondary"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Seguinte
            </Button>
          </div>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo licenciado"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!displayName.trim() || createMutation.isPending}
              onClick={() =>
                createMutation.mutate({
                  displayName: displayName.trim(),
                  inviteeEmail: inviteeEmail.trim() || undefined,
                })
              }
            >
              {createMutation.isPending ? 'A criar...' : 'Criar e gerar convite'}
            </Button>
          </>
        }
      >
        <div className={styles.form}>
          <label>
            Nome / identificador
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="ex: @influencer_nome"
            />
          </label>
          <label>
            Email do convidado (opcional)
            <input
              type="email"
              value={inviteeEmail}
              onChange={(e) => setInviteeEmail(e.target.value)}
              placeholder="email@exemplo.com"
            />
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        title="Remover licenciado"
        message={`Tem a certeza que deseja remover @${profileTitle(deleteTarget ?? {})}? Esta ação é irreversível e apaga o histórico associado.`}
        confirmLabel="Remover"
        danger
        loading={deleteMutation.isPending}
      />
    </>
  );
}

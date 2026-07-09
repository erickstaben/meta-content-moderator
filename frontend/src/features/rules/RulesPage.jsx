import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { createRuleSet, deleteRuleSet, fetchRules, updateRuleSet } from '../../api/rules';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import DropdownMenu from '../../components/ui/DropdownMenu';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import styles from './RulesPage.module.css';

const EMPTY_RULE = { code: '', description: '', severity: 'MEDIUM' };

export default function RulesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [rules, setRules] = useState([{ ...EMPTY_RULE }]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: ruleSets = [], isLoading, error, refetch } = useQuery({
    queryKey: ['rules'],
    queryFn: fetchRules,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createRuleSet({
        name: name.trim(),
        rules: rules.filter((r) => r.code && r.description),
      }),
    onSuccess: () => {
      toast.success('Conjunto de regras criado.');
      setCreateOpen(false);
      setName('');
      setRules([{ ...EMPTY_RULE }]);
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
    onError: () => toast.error('Falha ao criar regras.'),
  });

  const activateMutation = useMutation({
    mutationFn: (id) => updateRuleSet(id, { isActive: true }),
    onSuccess: () => {
      toast.success('Conjunto activado.');
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRuleSet,
    onSuccess: () => {
      toast.success('Conjunto removido.');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  function updateRule(index, field, value) {
    setRules((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  return (
    <>
      <PageHeader
        title="Regras de conduta"
        description="Conjuntos de regras usados pelo analisador para classificar violações."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus size={18} style={{ marginRight: 6 }} />
            Novo conjunto
          </Button>
        }
      />

      <Card>
        <DataTable
          loading={isLoading}
          error={error ? 'Erro ao carregar regras.' : null}
          onRetry={() => void refetch()}
          emptyTitle="Sem regras"
          emptyDescription="Crie o primeiro conjunto de regras."
          emptyAction={
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              Novo conjunto
            </Button>
          }
          columns={[
            {
              key: 'name',
              header: 'Nome',
              width: '1fr',
              render: (row) => (
                <span>
                  <strong>{row.name}</strong>
                  <span className={styles.muted}> v{row.version}</span>
                </span>
              ),
            },
            {
              key: 'rules',
              header: 'Regras',
              width: '80px',
              render: (row) => row.rules?.length ?? 0,
            },
            {
              key: 'active',
              header: 'Estado',
              width: '100px',
              render: (row) => (
                <StatusBadge tone={row.isActive ? 'success' : 'neutral'}>
                  {row.isActive ? 'Activo' : 'Inactivo'}
                </StatusBadge>
              ),
            },
            {
              key: 'actions',
              header: '',
              width: '48px',
              render: (row) => (
                <DropdownMenu
                  items={[
                    {
                      label: 'Activar',
                      disabled: row.isActive,
                      onClick: () => activateMutation.mutate(row.id),
                    },
                    {
                      label: 'Remover',
                      danger: true,
                      onClick: () => setDeleteTarget(row),
                    },
                  ]}
                />
              ),
            },
          ]}
          rows={ruleSets}
        />
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo conjunto de regras"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!name.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Criar
            </Button>
          </>
        }
      >
        <div className={styles.form}>
          <label>
            Nome
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {rules.map((rule, index) => (
            <div key={index} className={styles.ruleRow}>
              <input
                placeholder="Código"
                value={rule.code}
                onChange={(e) => updateRule(index, 'code', e.target.value)}
              />
              <input
                placeholder="Descrição"
                value={rule.description}
                onChange={(e) => updateRule(index, 'description', e.target.value)}
              />
              <select
                value={rule.severity}
                onChange={(e) => updateRule(index, 'severity', e.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() => setRules((p) => [...p, { ...EMPTY_RULE }])}
          >
            Adicionar regra
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        title="Remover conjunto"
        message={`Remover "${deleteTarget?.name}"?`}
        confirmLabel="Remover"
        danger
        loading={deleteMutation.isPending}
      />
    </>
  );
}

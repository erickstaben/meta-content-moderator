import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createRuleSet, deleteRuleSet, fetchRules, updateRuleSet } from '@/api/rules';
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MoreHorizontal } from 'lucide-react';

const EMPTY_RULE = { code: '', description: '', severity: 'MEDIUM' };

type RuleSet = {
  id: string;
  name: string;
  version: number;
  isActive: boolean;
  rules?: Array<{ code: string; description: string; severity: string }>;
};

export default function RulesPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [rules, setRules] = useState([{ ...EMPTY_RULE }]);
  const [deleteTarget, setDeleteTarget] = useState<RuleSet | null>(null);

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
      void queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
    onError: () => toast.error('Falha ao criar regras.'),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => updateRuleSet(id, { isActive: true }),
    onSuccess: () => {
      toast.success('Conjunto activado.');
      void queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRuleSet,
    onSuccess: () => {
      toast.success('Conjunto removido.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  function updateRule(index: number, field: string, value: string) {
    setRules((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  const activeSet = (ruleSets as RuleSet[]).find((r) => r.isActive);

  return (
    <>
      <PageHeader
        title="Regras de conduta"
        description="Estas regras vão no payload de cada job de análise enviado ao motor."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo conjunto
          </Button>
        }
      />

      {activeSet && (
        <p className="mb-4 text-sm text-muted-foreground">
          Activo: <strong>{activeSet.name}</strong> (v{activeSet.version}) ·{' '}
          {activeSet.rules?.length ?? 0} regras
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={`sk-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-destructive">Erro ao carregar regras.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : ruleSets.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Sem regras</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Crie o primeiro conjunto de regras de conduta.
            </p>
            <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
              Novo conjunto
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="w-20">Regras</TableHead>
                <TableHead className="w-28">Estado</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(ruleSets as RuleSet[]).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <strong>{row.name}</strong>
                    <span className="ml-2 text-muted-foreground">v{row.version}</span>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {row.rules?.length ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.isActive ? 'outline' : 'secondary'}>
                      {row.isActive ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={row.isActive}
                          onClick={() => activateMutation.mutate(row.id)}
                        >
                          Activar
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo conjunto de regras</DialogTitle>
            <DialogDescription>
              Apenas um conjunto pode estar activo por tenant.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="ruleSetName">Nome</Label>
              <Input
                id="ruleSetName"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {rules.map((rule, index) => (
              <div key={`rule-${index}`} className="grid gap-2 sm:grid-cols-3">
                <Input
                  placeholder="Código"
                  value={rule.code}
                  onChange={(e) => updateRule(index, 'code', e.target.value)}
                />
                <Input
                  placeholder="Descrição"
                  value={rule.description}
                  onChange={(e) => updateRule(index, 'description', e.target.value)}
                />
                <Select
                  value={rule.severity}
                  onValueChange={(v) => updateRule(index, 'severity', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">LOW</SelectItem>
                    <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                    <SelectItem value="HIGH">HIGH</SelectItem>
                    <SelectItem value="CRITICAL">CRITICAL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRules((p) => [...p, { ...EMPTY_RULE }])}
            >
              Adicionar regra
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!name.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover conjunto</DialogTitle>
            <DialogDescription>Remover &quot;{deleteTarget?.name}&quot;?</DialogDescription>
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

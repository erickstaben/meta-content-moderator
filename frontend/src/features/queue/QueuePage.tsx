import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  cancelProcessingJob,
  fetchProcessingJobs,
  fetchProcessingStats,
  updateProcessingJob,
} from '@/api/processing';
import type { JobStatus } from '@/components/domain/JobStatusBadge';
import { JobStatusBadge } from '@/components/domain/JobStatusBadge';
import { PlatformBadge } from '@/components/domain/PlatformBadge';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';

type ProcessingJob = {
  engineJobId: string;
  queueJobId: string;
  tenantId: string;
  licensedProfileId: string;
  licensedProfileName: string;
  mediaAssetId: string;
  externalMediaId: string;
  platform: Platform;
  mediaType: string;
  status: JobStatus;
  priority: number;
  deadline: string | null;
  enqueuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  attempts: number;
  queuePosition: number | null;
  error: { code: string; message: string; retryable: boolean } | null;
};

const STATUS_OPTIONS: Array<{ value: JobStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'QUEUED', label: 'Na fila' },
  { value: 'RUNNING', label: 'A processar' },
  { value: 'FAILED', label: 'Falhou' },
  { value: 'SUCCEEDED', label: 'Concluído' },
  { value: 'CANCELED', label: 'Cancelado' },
];

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function QueuePage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'ALL'>('ALL');
  const [priorityMin, setPriorityMin] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ProcessingJob | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newPriority, setNewPriority] = useState('');
  const [newDeadline, setNewDeadline] = useState('');

  const listParams = useMemo(
    () => ({
      status: statusFilter === 'ALL' ? undefined : statusFilter,
      priorityMin: priorityMin ? Number(priorityMin) : undefined,
      queueJobId: search || undefined,
    }),
    [statusFilter, priorityMin, search],
  );

  const {
    data: stats,
    isLoading: statsLoading,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['processing', 'stats'],
    queryFn: fetchProcessingStats,
  });

  const {
    data: jobs = [],
    isLoading,
    error,
    refetch: refetchJobs,
  } = useQuery({
    queryKey: ['processing', 'jobs', listParams],
    queryFn: () => fetchProcessingJobs(listParams),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['processing'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      priority,
      deadline,
    }: {
      id: string;
      priority?: number;
      deadline?: string | null;
    }) => updateProcessingJob(id, { priority, deadline }),
    onSuccess: (job: ProcessingJob) => {
      toast.success('Job atualizado.');
      setSelected(job);
      invalidate();
    },
    onError: () => toast.error('Não foi possível atualizar o job.'),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelProcessingJob,
    onSuccess: (job: ProcessingJob) => {
      toast.success('Job cancelado.');
      setSelected(job);
      invalidate();
    },
    onError: () => toast.error('Não foi possível cancelar o job.'),
  });

  function openJob(job: ProcessingJob) {
    setSelected(job);
    setNewPriority(String(job.priority));
    setNewDeadline(job.deadline ? job.deadline.slice(0, 16) : '');
    setSheetOpen(true);
  }

  function handleRefresh() {
    void refetchStats();
    void refetchJobs();
  }

  const failedCount = jobs.filter((j: ProcessingJob) => j.status === 'FAILED').length;

  return (
    <>
      <PageHeader
        title="Fila de análise"
        description="Processamento de conteúdo pelo motor de análise (via API Moderator)."
        actions={
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </Button>
        }
      />

      {statsLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            { label: 'Na fila', value: stats?.tenant?.queued ?? 0 },
            { label: 'A processar', value: stats?.tenant?.running ?? 0, tone: 'default' },
            {
              label: 'Capacidade',
              value: stats?.global.capacitySlots ?? '—',
              hint: 'slots GPU (global)',
            },
            {
              label: 'Falhas (lista)',
              value: failedCount,
              tone: failedCount > 0 ? 'danger' : 'default',
            },
          ]}
        />
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-40 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as JobStatus | 'ALL')}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-32 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Prioridade mín.</Label>
          <Input
            type="number"
            min={1}
            max={100}
            placeholder="50"
            value={priorityMin}
            onChange={(e) => setPriorityMin(e.target.value)}
          />
        </div>
        <div className="min-w-[200px] flex-1 space-y-1.5">
          <Label className="text-xs text-muted-foreground">queueJobId / engineJobId</Label>
          <Input
            placeholder="Pesquisar…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-destructive">Erro ao carregar a fila.</p>
            <Button variant="outline" size="sm" onClick={() => void refetchJobs()}>
              Tentar novamente
            </Button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Nenhum job na fila</p>
            <p className="mt-1 text-sm text-muted-foreground">
              A ingestão alimenta esta fila quando o conteúdo está pronto para análise.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">Pos.</TableHead>
                <TableHead className="w-16">Prio</TableHead>
                <TableHead>Rede</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Licenciado</TableHead>
                <TableHead>Enfileirado</TableHead>
                <TableHead className="w-20">Tent.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job: ProcessingJob) => (
                <TableRow
                  key={job.engineJobId}
                  className="cursor-pointer"
                  onClick={() => openJob(job)}
                >
                  <TableCell>
                    <JobStatusBadge status={job.status} />
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {job.queuePosition ?? '—'}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{job.priority}</TableCell>
                  <TableCell>
                    <PlatformBadge platform={job.platform} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{job.mediaType}</TableCell>
                  <TableCell>{job.licensedProfileName}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(job.enqueuedAt)}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{job.attempts}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>Detalhe do job</SheetTitle>
                <SheetDescription>
                  {selected.licensedProfileName} · {selected.externalMediaId}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex items-center gap-2">
                  <JobStatusBadge status={selected.status} />
                  <PlatformBadge platform={selected.platform} />
                </div>

                <dl className="space-y-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">engineJobId</dt>
                    <dd className="font-mono text-xs">{selected.engineJobId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">queueJobId</dt>
                    <dd className="font-mono text-xs break-all">{selected.queueJobId}</dd>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Posição na fila</dt>
                      <dd>{selected.queuePosition ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Prioridade</dt>
                      <dd>{selected.priority}</dd>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Enfileirado</dt>
                      <dd>{formatDate(selected.enqueuedAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Deadline</dt>
                      <dd>{formatDate(selected.deadline)}</dd>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Início</dt>
                      <dd>{formatDate(selected.startedAt)}</dd>
                    </div>
                  </div>
                  {selected.error && (
                    <div className="rounded-md border border-destructive/30 bg-orange-50 p-3">
                      <p className="font-medium text-verdict-fail">{selected.error.code}</p>
                      <p className="mt-1 text-muted-foreground">{selected.error.message}</p>
                    </div>
                  )}
                </dl>

                <Separator />

                {selected.status === 'QUEUED' && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="priority">Nova prioridade (1–100)</Label>
                      <Input
                        id="priority"
                        type="number"
                        min={1}
                        max={100}
                        value={newPriority}
                        onChange={(e) => setNewPriority(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="deadline">Deadline (opcional)</Label>
                      <Input
                        id="deadline"
                        type="datetime-local"
                        value={newDeadline}
                        onChange={(e) => setNewDeadline(e.target.value)}
                      />
                    </div>
                    <Button
                      className="w-full"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: selected.engineJobId,
                          priority: Number(newPriority),
                          deadline: newDeadline
                            ? new Date(newDeadline).toISOString()
                            : null,
                        })
                      }
                    >
                      Atualizar fila
                    </Button>
                  </div>
                )}

                {['QUEUED', 'RUNNING'].includes(selected.status) && (
                  <Button
                    variant="destructive"
                    className="w-full"
                    disabled={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate(selected.engineJobId)}
                  >
                    Cancelar job
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { fetchIngestionEvents, triggerSync } from '@/api/ingestion';
import { fetchProcessingStats } from '@/api/processing';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate } from '@/lib/format';

function eventTone(status: string): 'default' | 'success' | 'danger' {
  if (status === 'QUEUED' || status === 'NORMALIZED') return 'success';
  if (status === 'FAILED') return 'danger';
  return 'default';
}

export default function IngestionPage() {
  const queryClient = useQueryClient();

  const { data: events = [], isLoading, error, refetch } = useQuery({
    queryKey: ['ingestion', 'events'],
    queryFn: fetchIngestionEvents,
  });

  const { data: queueStats } = useQuery({
    queryKey: ['processing', 'stats'],
    queryFn: fetchProcessingStats,
  });

  const syncMutation = useMutation({
    mutationFn: () => triggerSync(),
    onSuccess: (data) => {
      toast.success(`Sync: ${data.ingested} novos em ${data.connections} conexões.`);
      void queryClient.invalidateQueries({ queryKey: ['ingestion'] });
    },
    onError: () => toast.error('Falha ao sincronizar.'),
  });

  const webhookCount = (events as Array<{ source: string }>).filter((e) => e.source === 'WEBHOOK').length;
  const syncCount = (events as Array<{ source: string }>).filter((e) => e.source === 'SYNC').length;
  const failedCount = (events as Array<{ status: string }>).filter((e) => e.status === 'FAILED').length;

  return (
    <>
      <PageHeader
        title="Ingestão"
        description="Eventos recebidos da rede social — webhook e sincronização."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/dashboard/queue">Abrir fila</Link>
            </Button>
            <Button
              size="sm"
              disabled={syncMutation.isPending}
              onClick={() => syncMutation.mutate()}
            >
              <RefreshCw className="h-4 w-4" />
              {syncMutation.isPending ? 'A sincronizar…' : 'Sincronizar agora'}
            </Button>
          </div>
        }
      />

      <MetricStrip
        items={[
          { label: 'Eventos', value: events.length },
          { label: 'Via webhook', value: webhookCount },
          { label: 'Via sync', value: syncCount },
          { label: 'Falhas', value: failedCount, tone: failedCount > 0 ? 'danger' : 'default' },
          {
            label: 'Jobs na fila',
            value: queueStats?.tenant?.queued ?? '—',
            hint: 'análise',
          },
        ]}
      />

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={`sk-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-destructive">Erro ao carregar eventos.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Nenhum evento</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Conecte um licenciado e execute a sincronização.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Origem</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Media ID</TableHead>
                <TableHead>Recebido</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(events as Array<{
                id: string;
                source: string;
                status: string;
                externalMediaId: string | null;
                receivedAt: string;
              }>).map((event) => (
                <TableRow key={event.id}>
                  <TableCell>
                    <Badge variant="outline">{event.source}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        eventTone(event.status) === 'success'
                          ? 'border-verdict-pass/30 text-verdict-pass'
                          : eventTone(event.status) === 'danger'
                            ? 'border-verdict-fail/30 text-verdict-fail'
                            : ''
                      }
                    >
                      {event.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {event.externalMediaId ?? event.id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(event.receivedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchAlerts } from '@/api/analysis';
import { SeverityBadge } from '@/components/domain/SeverityBadge';
import { MetricStrip } from '@/components/layout/MetricStrip';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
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
import { formatDate } from '@/lib/format';

type Alert = {
  id: string;
  licensedProfileId: string;
  analysisResultId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  message: string;
  deliveryStatus: string;
  createdAt: string;
};

const SEVERITY_OPTIONS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;
const DELIVERY_OPTIONS = ['ALL', 'SENT', 'PENDING', 'FAILED'] as const;

export default function AlertsPage() {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<(typeof SEVERITY_OPTIONS)[number]>('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState<(typeof DELIVERY_OPTIONS)[number]>('ALL');
  const [selected, setSelected] = useState<Alert | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data: alerts = [], isLoading, error, refetch } = useQuery({
    queryKey: ['alerts'],
    queryFn: fetchAlerts,
  });

  const filtered = useMemo(() => {
    return (alerts as Alert[]).filter((alert) => {
      if (severityFilter !== 'ALL' && alert.severity !== severityFilter) return false;
      if (deliveryFilter !== 'ALL' && alert.deliveryStatus !== deliveryFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${alert.title} ${alert.message} ${alert.licensedProfileId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, search, severityFilter, deliveryFilter]);

  const criticalCount = (alerts as Alert[]).filter((a) => a.severity === 'CRITICAL').length;
  const highCount = (alerts as Alert[]).filter((a) => a.severity === 'HIGH').length;
  const pendingDelivery = (alerts as Alert[]).filter((a) => a.deliveryStatus !== 'SENT').length;

  return (
    <>
      <PageHeader
        title="Alertas"
        description="Triagem de violações detectadas na análise de conteúdo."
      />

      {isLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            { label: 'Total', value: alerts.length },
            { label: 'CRITICAL', value: criticalCount, tone: criticalCount > 0 ? 'danger' : 'default' },
            { label: 'HIGH', value: highCount, tone: highCount > 0 ? 'warning' : 'default' },
            { label: 'Entrega pendente', value: pendingDelivery },
          ]}
        />
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Pesquisar</Label>
          <Input
            placeholder="Título, mensagem…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-36 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Severidade</Label>
          <Select
            value={severityFilter}
            onValueChange={(v) => setSeverityFilter(v as typeof severityFilter)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas</SelectItem>
              <SelectItem value="CRITICAL">CRITICAL</SelectItem>
              <SelectItem value="HIGH">HIGH</SelectItem>
              <SelectItem value="MEDIUM">MEDIUM</SelectItem>
              <SelectItem value="LOW">LOW</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-36 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Entrega</Label>
          <Select
            value={deliveryFilter}
            onValueChange={(v) => setDeliveryFilter(v as typeof deliveryFilter)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas</SelectItem>
              <SelectItem value="SENT">Enviado</SelectItem>
              <SelectItem value="PENDING">Pendente</SelectItem>
              <SelectItem value="FAILED">Falhou</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
            <p className="text-sm text-destructive">Erro ao carregar alertas.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Nenhum alerta</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Alertas aparecem quando a análise detecta violações de conduta.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Severidade</TableHead>
                <TableHead>Título</TableHead>
                <TableHead>Entrega</TableHead>
                <TableHead>Quando</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((alert) => (
                <TableRow
                  key={alert.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelected(alert);
                    setSheetOpen(true);
                  }}
                >
                  <TableCell>
                    <SeverityBadge severity={alert.severity} />
                  </TableCell>
                  <TableCell className="font-medium">{alert.title}</TableCell>
                  <TableCell>
                    <Badge variant={alert.deliveryStatus === 'SENT' ? 'outline' : 'secondary'}>
                      {alert.deliveryStatus}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(alert.createdAt)}
                  </TableCell>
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
                <SheetTitle>{selected.title}</SheetTitle>
                <SheetDescription>{formatDate(selected.createdAt)}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-4 text-sm">
                <SeverityBadge severity={selected.severity} />
                <p>{selected.message}</p>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Entrega</dt>
                    <dd>{selected.deliveryStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Licenciado</dt>
                    <dd>
                      <Link
                        to={`/dashboard/profiles/${selected.licensedProfileId}`}
                        className="text-primary hover:underline"
                      >
                        Ver perfil
                      </Link>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Resultado de análise</dt>
                    <dd className="font-mono text-xs">{selected.analysisResultId}</dd>
                  </div>
                </dl>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

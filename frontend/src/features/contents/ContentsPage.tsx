import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchMediaAssets } from '@/api/analysis';
import { PlatformBadge } from '@/components/domain/PlatformBadge';
import { VerdictBadge, type Verdict } from '@/components/domain/VerdictBadge';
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
import { Separator } from '@/components/ui/separator';
import { SeverityBadge } from '@/components/domain/SeverityBadge';
import { formatDate } from '@/lib/format';

type MediaAsset = {
  id: string;
  licensedProfileId: string;
  externalMediaId: string;
  mediaType: string | null;
  title: string | null;
  storageKey: string | null;
  createdAt: string;
  analysisResults?: Array<{
    id: string;
    verdict: Verdict;
    severity: string | null;
    summary: string | null;
    evidence: unknown;
    analyzedAt: string;
    alerts?: Array<{ id: string; title: string; severity: string }>;
  }>;
};

const VERDICT_OPTIONS: Array<{ value: Verdict | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'PASS', label: 'Aprovado' },
  { value: 'FAIL', label: 'Violação' },
  { value: 'INCONCLUSIVE', label: 'Inconclusivo' },
];

const TYPE_OPTIONS = ['ALL', 'VIDEO', 'IMAGE', 'CAROUSEL'] as const;

export default function ContentsPage() {
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<Verdict | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_OPTIONS)[number]>('ALL');
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data: assets = [], isLoading, error, refetch } = useQuery({
    queryKey: ['media-assets'],
    queryFn: fetchMediaAssets,
  });

  const filtered = useMemo(() => {
    return (assets as MediaAsset[]).filter((asset) => {
      const latest = asset.analysisResults?.[0];
      if (verdictFilter !== 'ALL' && latest?.verdict !== verdictFilter) return false;
      if (typeFilter !== 'ALL' && asset.mediaType !== typeFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${asset.externalMediaId} ${asset.title ?? ''} ${asset.licensedProfileId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, search, verdictFilter, typeFilter]);

  const passCount = (assets as MediaAsset[]).filter((a) => a.analysisResults?.[0]?.verdict === 'PASS').length;
  const failCount = (assets as MediaAsset[]).filter((a) => a.analysisResults?.[0]?.verdict === 'FAIL').length;
  const pendingCount = (assets as MediaAsset[]).filter((a) => !a.analysisResults?.length).length;

  function openAsset(asset: MediaAsset) {
    setSelected(asset);
    setSheetOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Conteúdos"
        description="Inventário de mídias ingeridas e vereditos de análise."
      />

      {isLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : (
        <MetricStrip
          items={[
            { label: 'Total', value: assets.length },
            { label: 'Aprovados', value: passCount, tone: 'success' },
            { label: 'Violações', value: failCount, tone: failCount > 0 ? 'danger' : 'default' },
            { label: 'Sem análise', value: pendingCount },
          ]}
        />
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Pesquisar</Label>
          <Input
            placeholder="ID externo, legenda…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-40 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Veredito</Label>
          <Select
            value={verdictFilter}
            onValueChange={(v) => setVerdictFilter(v as Verdict | 'ALL')}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VERDICT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-36 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Tipo</Label>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos</SelectItem>
              <SelectItem value="VIDEO">Vídeo</SelectItem>
              <SelectItem value="IMAGE">Imagem</SelectItem>
              <SelectItem value="CAROUSEL">Carrossel</SelectItem>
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
            <p className="text-sm text-destructive">Erro ao carregar conteúdos.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">Nenhum conteúdo encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              A ingestão alimenta esta lista quando há mídia pronta para análise.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rede</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>ID externo</TableHead>
                <TableHead>Veredito</TableHead>
                <TableHead>Storage</TableHead>
                <TableHead>Analisado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((asset) => {
                const latest = asset.analysisResults?.[0];
                return (
                  <TableRow
                    key={asset.id}
                    className="cursor-pointer"
                    onClick={() => openAsset(asset)}
                  >
                    <TableCell>
                      <PlatformBadge platform="INSTAGRAM" />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{asset.mediaType ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{asset.externalMediaId}</TableCell>
                    <TableCell>
                      {latest ? (
                        <VerdictBadge verdict={latest.verdict} />
                      ) : (
                        <Badge variant="outline">Pendente</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={asset.storageKey ? 'outline' : 'secondary'}>
                        {asset.storageKey ? 'OK' : 'Pendente'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(latest?.analyzedAt ?? null)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>Detalhe do conteúdo</SheetTitle>
                <SheetDescription>{selected.externalMediaId}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex items-center gap-2">
                  <PlatformBadge platform="INSTAGRAM" />
                  <Badge variant="outline">{selected.mediaType ?? '—'}</Badge>
                </div>

                {selected.title && (
                  <p className="text-muted-foreground">{selected.title}</p>
                )}

                <dl className="space-y-2">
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
                    <dt className="text-xs text-muted-foreground">Ingerido em</dt>
                    <dd>{formatDate(selected.createdAt)}</dd>
                  </div>
                </dl>

                <Separator />

                {selected.analysisResults?.[0] ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <VerdictBadge verdict={selected.analysisResults[0].verdict} />
                      {selected.analysisResults[0].severity && (
                        <SeverityBadge
                          severity={
                            selected.analysisResults[0].severity as
                              | 'CRITICAL'
                              | 'HIGH'
                              | 'MEDIUM'
                              | 'LOW'
                          }
                        />
                      )}
                    </div>
                    {selected.analysisResults[0].summary && (
                      <p>{selected.analysisResults[0].summary}</p>
                    )}
                    {selected.analysisResults[0].alerts?.map((alert) => (
                      <div
                        key={alert.id}
                        className="rounded-md border border-destructive/30 bg-orange-50 p-3"
                      >
                        <p className="font-medium">{alert.title}</p>
                        <Link
                          to="/dashboard/alerts"
                          className="mt-1 text-xs text-primary hover:underline"
                        >
                          Ver em Alertas
                        </Link>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">Ainda sem resultado de análise.</p>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

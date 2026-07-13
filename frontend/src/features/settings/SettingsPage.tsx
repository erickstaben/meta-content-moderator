import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchNotificationSettings, updateNotificationSettings } from '@/api/settings';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['settings', 'notifications'],
    queryFn: fetchNotificationSettings,
  });

  const [webhookUrl, setWebhookUrl] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    if (data?.notifications) {
      setWebhookUrl(data.notifications.webhookUrl ?? '');
      setAlertEmail(data.notifications.alertEmail ?? '');
      setEnabled(data.notifications.enabled ?? true);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateNotificationSettings({
        webhookUrl: webhookUrl.trim() || null,
        alertEmail: alertEmail.trim() || null,
        enabled,
      }),
    onSuccess: () => {
      toast.success('Definições guardadas.');
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: () => toast.error('Falha ao guardar definições.'),
  });

  return (
    <>
      <PageHeader
        title="Definições"
        description="Configuração do tenant e notificações de alertas."
        actions={
          <Button
            size="sm"
            disabled={saveMutation.isPending || isLoading}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? 'A guardar…' : 'Guardar'}
          </Button>
        }
      />

      <div className="max-w-xl space-y-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="mb-4 text-sm font-semibold">Tenant</h2>
          {isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Nome</dt>
                <dd className="mt-1">{data?.tenant?.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Slug</dt>
                <dd className="mt-1 font-mono text-xs">{data?.tenant?.slug}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="mb-4 text-sm font-semibold">Notificações de violação</h2>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Alertas activos
            </label>
            <Separator />
            <div className="space-y-1.5">
              <Label htmlFor="webhookUrl">Webhook URL</Label>
              <Input
                id="webhookUrl"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="alertEmail">Email de alerta</Label>
              <Input
                id="alertEmail"
                type="email"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                placeholder="alertas@marca.com"
              />
            </div>
          </form>
        </section>
      </div>
    </>
  );
}

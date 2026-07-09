import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchNotificationSettings, updateNotificationSettings } from '../../api/settings';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import PageHeader from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/Toast';
import styles from './SettingsPage.module.css';

export default function SettingsPage() {
  const toast = useToast();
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
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: () => toast.error('Falha ao guardar definições.'),
  });

  return (
    <>
      <PageHeader
        title="Definições"
        description="Configuração do tenant e notificações de alertas."
      />

      <Card title="Tenant">
        {isLoading ? (
          <p className={styles.muted}>A carregar...</p>
        ) : (
          <dl className={styles.dl}>
            <dt>Nome</dt>
            <dd>{data?.tenant?.name}</dd>
            <dt>Slug</dt>
            <dd>
              <code>{data?.tenant?.slug}</code>
            </dd>
          </dl>
        )}
      </Card>

      <Card
        title="Notificações de violação"
        className={styles.spaced}
        actions={
          <Button
            variant="primary"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? 'A guardar...' : 'Guardar'}
          </Button>
        }
      >
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
        >
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            Alertas activos
          </label>
          <label>
            Webhook URL
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://..."
            />
          </label>
          <label>
            Email de alerta
            <input
              type="email"
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              placeholder="alertas@marca.com"
            />
          </label>
        </form>
      </Card>
    </>
  );
}

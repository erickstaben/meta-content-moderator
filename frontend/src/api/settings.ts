import { api } from '@/lib/api';

export function fetchNotificationSettings() {
  return api.get('/api/settings/notifications').then((r) => r.data);
}

export function updateNotificationSettings(body: {
  webhookUrl?: string | null;
  alertEmail?: string | null;
  enabled?: boolean;
}) {
  return api.put('/api/settings/notifications', body).then((r) => r.data);
}

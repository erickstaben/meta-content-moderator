export const CONNECTION_LABELS: Record<string, string> = {
  ACTIVE: 'Instagram conectado',
  NEEDS_REAUTH: 'Reconectar Instagram',
  EXPIRED: 'Token expirado',
  REVOKED: 'Acesso revogado',
};

export type ProfileSummary = {
  displayName?: string | null;
  disabledAt?: string | null;
  socialConnections?: Array<{ status: string; username?: string }>;
  invites?: Array<{ token: string; status: string }>;
};

export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export function connectionLabel(profile: ProfileSummary): string {
  if (profile.disabledAt) return 'Desabilitado';
  const connection = profile.socialConnections?.[0];
  if (!connection) {
    const pendingInvite = profile.invites?.[0];
    return pendingInvite ? 'Aguardando autorização' : 'Sem conexão';
  }
  return CONNECTION_LABELS[connection.status] ?? connection.status;
}

export function connectionTone(profile: ProfileSummary): Tone {
  if (profile.disabledAt) return 'neutral';
  const connection = profile.socialConnections?.[0];
  if (connection?.status === 'ACTIVE') return 'success';
  if (connection?.status === 'NEEDS_REAUTH' || connection?.status === 'EXPIRED') {
    return 'warning';
  }
  return 'neutral';
}

export function profileTitle(profile: ProfileSummary): string {
  const connection = profile.socialConnections?.[0];
  const title = connection?.username ?? profile.displayName ?? 'Perfil sem nome';
  return title.replace(/^@/, '');
}

export function buildInviteUrl(token: string): string {
  return `${window.location.origin}/connect?invite=${token}`;
}

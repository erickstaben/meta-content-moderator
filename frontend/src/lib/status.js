export const CONNECTION_LABELS = {
  ACTIVE: 'Instagram conectado',
  NEEDS_REAUTH: 'Reconectar Instagram',
  EXPIRED: 'Token expirado',
  REVOKED: 'Acesso revogado',
};

export const VERDICT_TONES = {
  PASS: 'success',
  FAIL: 'danger',
  INCONCLUSIVE: 'warning',
};

export const JOB_TONES = {
  COMPLETED: 'success',
  FAILED_FINAL: 'danger',
  FAILED_RETRYABLE: 'danger',
  ANALYZING: 'warning',
  PREPARING: 'warning',
  READY_FOR_ANALYSIS: 'info',
  RECEIVED: 'neutral',
};

export function connectionLabel(profile) {
  if (profile.disabledAt) return 'Desabilitado';
  const connection = profile.socialConnections?.[0];
  if (!connection) {
    const pendingInvite = profile.invites?.[0];
    return pendingInvite ? 'Aguardando autorização' : 'Sem conexão';
  }
  return CONNECTION_LABELS[connection.status] ?? connection.status;
}

export function connectionTone(profile) {
  if (profile.disabledAt) return 'neutral';
  const connection = profile.socialConnections?.[0];
  if (connection?.status === 'ACTIVE') return 'success';
  if (connection?.status === 'NEEDS_REAUTH' || connection?.status === 'EXPIRED') {
    return 'warning';
  }
  return 'neutral';
}

export function profileTitle(profile) {
  const connection = profile.socialConnections?.[0];
  const title = connection?.username ?? profile.displayName ?? 'Perfil sem nome';
  return title.replace(/^@/, '');
}

export function buildInviteUrl(token) {
  return `${window.location.origin}/connect?invite=${token}`;
}

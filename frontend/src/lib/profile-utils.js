export function connectionLabel(profile) {
  const connection = profile.socialConnections?.[0];
  if (!connection) {
    const pendingInvite = profile.invites?.[0];
    return pendingInvite ? 'Aguardando autorizacao' : 'Sem conexao';
  }
  const labels = {
    ACTIVE: 'Instagram conectado',
    NEEDS_REAUTH: 'Reconectar Instagram',
    EXPIRED: 'Token expirado',
    REVOKED: 'Acesso revogado',
  };
  return labels[connection.status] ?? connection.status;
}

export function connectionTone(profile) {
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

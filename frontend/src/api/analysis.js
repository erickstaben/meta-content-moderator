import { api } from '../lib/api';

export function fetchAnalysisResults() {
  return api.get('/api/analysis/results').then((r) => r.data);
}

export function fetchMediaAssets() {
  return api.get('/api/media-assets').then((r) => r.data);
}

export function fetchAlerts() {
  return api.get('/api/alerts').then((r) => r.data);
}

export function fetchBillingUsage() {
  return api.get('/api/billing/usage').then((r) => r.data);
}

export function fetchAdminOverview() {
  return api.get('/api/admin/overview').then((r) => r.data);
}

import { api } from '../lib/api';

export function fetchRules() {
  return api.get('/api/rules').then((r) => r.data);
}

export function createRuleSet(body) {
  return api.post('/api/rules', body).then((r) => r.data);
}

export function updateRuleSet(id, body) {
  return api.patch(`/api/rules/${id}`, body).then((r) => r.data);
}

export function deleteRuleSet(id) {
  return api.delete(`/api/rules/${id}`).then((r) => r.data);
}

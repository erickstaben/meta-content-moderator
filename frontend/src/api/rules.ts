import { api } from '@/lib/api';

export type RuleInput = {
  code: string;
  description: string;
  severity: string;
};

export function fetchRules() {
  return api.get('/api/rules').then((r) => r.data);
}

export function createRuleSet(body: { name: string; rules: RuleInput[] }) {
  return api.post('/api/rules', body).then((r) => r.data);
}

export function updateRuleSet(id: string, body: { isActive?: boolean }) {
  return api.patch(`/api/rules/${id}`, body).then((r) => r.data);
}

export function deleteRuleSet(id: string) {
  return api.delete(`/api/rules/${id}`).then((r) => r.data);
}

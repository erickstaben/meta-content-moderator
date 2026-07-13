import { api } from '@/lib/api';

export type ProfilesQuery = {
  search?: string;
  page?: number;
  pageSize?: number;
};

export function fetchProfiles(params: ProfilesQuery = {}) {
  return api.get('/api/licensed-profiles', { params }).then((r) => r.data);
}

export function fetchProfile(id: string) {
  return api.get(`/api/licensed-profiles/${id}`).then((r) => r.data);
}

export function createProfile(body: { displayName: string; inviteeEmail?: string }) {
  return api.post('/api/licensed-profiles', body).then((r) => r.data);
}

export function updateProfile(id: string, body: { disabled?: boolean }) {
  return api.patch(`/api/licensed-profiles/${id}`, body).then((r) => r.data);
}

export function deleteProfile(id: string) {
  return api.delete(`/api/licensed-profiles/${id}`).then((r) => r.data);
}

export function resendInvite(id: string) {
  return api.post(`/api/licensed-profiles/${id}/invites/resend`).then((r) => r.data);
}

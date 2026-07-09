import { api } from '../lib/api';

export function fetchProfiles(params = {}) {
  return api.get('/api/licensed-profiles', { params }).then((r) => r.data);
}

export function fetchProfile(id) {
  return api.get(`/api/licensed-profiles/${id}`).then((r) => r.data);
}

export function createProfile(body) {
  return api.post('/api/licensed-profiles', body).then((r) => r.data);
}

export function updateProfile(id, body) {
  return api.patch(`/api/licensed-profiles/${id}`, body).then((r) => r.data);
}

export function deleteProfile(id) {
  return api.delete(`/api/licensed-profiles/${id}`).then((r) => r.data);
}

export function resendInvite(id) {
  return api.post(`/api/licensed-profiles/${id}/invites/resend`).then((r) => r.data);
}

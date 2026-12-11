import api from '../httpClient';

export const registrationApi = {
  catalog: (signal) => api.get('/api/registration/catalog', { signal }).then((r) => r.data),
  pending: (signal) => api.get('/api/registration/pending', { signal }).then((r) => r.data),
  place: (id, classId) => api.post(`/api/registration/pending/${id}/place`, { classId }).then((r) => r.data),
};

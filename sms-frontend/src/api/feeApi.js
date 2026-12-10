import api from './axiosInstance';

/** Fees (FeesController). Amounts are in rupees; the server owns every number. */
export const feeApi = {
  // Admin: POST /api/fees  { studentId, title, totalAmount, dueDate }
  create: (dto) => api.post('/api/fees', dto).then((r) => r.data),

  // Admin: GET /api/fees?studentId=&status=&pageNumber=&pageSize=  -> plain array (no totals)
  list: (params, signal) => api.get('/api/fees', { params, signal }).then((r) => r.data),

  // Student: GET /api/fees/my
  mine: (signal) => api.get('/api/fees/my', { signal }).then((r) => r.data),

  get: (id, signal) => api.get(`/api/fees/${id}`, { signal }).then((r) => r.data),

  // Admin: only works while the fee has no payment activity
  remove: (id) => api.delete(`/api/fees/${id}`).then((r) => r.data),
};

import api from './axiosInstance';

export const studentApi = {
  
  list: (params, signal) =>
    api.get('/api/StudentPagination/students', { params, signal }).then((r) => r.data),
  
  profile: (signal) => api.get('/api/Students/student-profile', { signal }).then((r) => r.data),
  updateProfile: (dto) => api.put('/api/Students/Update-student', dto).then((r) => r.data),
};

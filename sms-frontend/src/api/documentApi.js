import api from './axiosInstance';

export const documentApi = {
  list: (params, signal) => api.get('/api/Document', { params, signal }).then((r) => r.data),

  upload: ({ studentId, file }, onProgress, signal) => {
    const form = new FormData();
    form.append('StudentId', String(studentId)); // DocumentUploadDto.StudentId
    form.append('File', file); // DocumentUploadDto.File ([FromForm] IFormFile)
    return api
      .post('/api/Document/upload', form, {
        signal,
        timeout: 120000,
        onUploadProgress: (e) => {
          if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
        },
      })
      .then((r) => r.data);
  },

  view: (id) => api.get(`/api/Document/${id}/view`, { responseType: 'blob' }).then((r) => r.data),
  download: (id) => api.get(`/api/Document/${id}/download`, { responseType: 'blob' }).then((r) => r.data),
  remove: (id) => api.delete(`/api/Document/${id}`).then((r) => r.data),
};

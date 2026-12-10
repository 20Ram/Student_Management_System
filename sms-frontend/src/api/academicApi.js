import api from './axiosInstance';

/**
 * Academic structure endpoints. Property names in request bodies are matched
 * case-insensitively by ASP.NET, so camelCase is fine.
 *
 *   Course  -> has many Classes (Course + Semester + Section + AcademicYear)
 *   Class   -> has many Subjects and many (current) student Enrollments
 *   Subject -> taught by Teachers through TeacherAssignments
 */
export const courseApi = {
  list: (params, signal) => api.get('/api/Courses', { params, signal }).then((r) => r.data),
  get: (id, signal) => api.get(`/api/Courses/${id}`, { signal }).then((r) => r.data),
  create: (dto) => api.post('/api/Courses', dto).then((r) => r.data),
  update: (id, dto) => api.put(`/api/Courses/${id}`, dto).then((r) => r.data),
  deactivate: (id) => api.patch(`/api/Courses/${id}/deactivate`).then((r) => r.data),
};

export const classApi = {
  // Admin only. params: { courseId?, includeInactive? }
  list: (params, signal) => api.get('/api/Classes', { params, signal }).then((r) => r.data),
  // Admin + Teacher
  get: (id, signal) => api.get(`/api/Classes/${id}`, { signal }).then((r) => r.data),
  create: (dto) => api.post('/api/Classes', dto).then((r) => r.data),
  update: (id, dto) => api.put(`/api/Classes/${id}`, dto).then((r) => r.data),
  deactivate: (id) => api.patch(`/api/Classes/${id}/deactivate`).then((r) => r.data),
  // ClassRosterController (Admin, or a Teacher assigned to a subject in the class)
  students: (id, signal) => api.get(`/api/Classes/${id}/students`, { signal }).then((r) => r.data),
  subjects: (id, signal) => api.get(`/api/Classes/${id}/subjects`, { signal }).then((r) => r.data),
};

export const subjectApi = {
  // Admin only. params: { classId?, includeInactive? }
  list: (params, signal) => api.get('/api/Subjects', { params, signal }).then((r) => r.data),
  get: (id, signal) => api.get(`/api/Subjects/${id}`, { signal }).then((r) => r.data),
  create: (dto) => api.post('/api/Subjects', dto).then((r) => r.data),
  update: (id, dto) => api.put(`/api/Subjects/${id}`, dto).then((r) => r.data),
  deactivate: (id) => api.patch(`/api/Subjects/${id}/deactivate`).then((r) => r.data),
};

export const enrollmentApi = {
  // params: { classId?, studentId?, includeHistory? }
  list: (params, signal) => api.get('/api/Enrollments', { params, signal }).then((r) => r.data),
  // Enrolling moves the student: any other current enrollment is closed.
  enroll: (dto) => api.post('/api/Enrollments', dto).then((r) => r.data),
  remove: (id) => api.delete(`/api/Enrollments/${id}`).then((r) => r.data),
};

export const assignmentApi = {
  // params: { teacherId?, subjectId? }
  list: (params, signal) => api.get('/api/TeacherAssignments', { params, signal }).then((r) => r.data),
  // teacherId is Teacher.Id (NOT the user id), subjectId is Subject.Id
  assign: (dto) => api.post('/api/TeacherAssignments', dto).then((r) => r.data),
  remove: (id) => api.delete(`/api/TeacherAssignments/${id}`).then((r) => r.data),
};

export const myApi = {
  academics: (signal) => api.get('/api/my/academics', { signal }).then((r) => r.data), // Student
  teaching: (signal) => api.get('/api/my/teaching', { signal }).then((r) => r.data), // Teacher
};

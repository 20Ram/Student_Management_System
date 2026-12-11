import api from "../httpClient";

export const adminApi = {
  dashboard: (signal) =>
    api.get("/api/Admin/dashboard", { signal }).then((r) => r.data),
  users: (signal) => api.get("/api/Admin/user", { signal }).then((r) => r.data),
  teachers: (signal) =>
    api.get("/api/Admin/teachers", { signal }).then((r) => r.data),
  approveTeacher: (userId) => api.patch(`/api/Admin/teachers/${userId}/approve`).then((r) => r.data),
  changeRole: (id, roll) =>
    api.put(`/api/Admin/change-role/${id}`, { Roll: roll }).then((r) => r.data),
  // The route template is "Delete-User{id}" - there is no slash before the id.
  deleteUser: (id) =>
    api.delete(`/api/Admin/Delete-User${id}`).then((r) => r.data),
  createStudent: (dto) =>
    api.post("/api/Admin/create-student", dto).then((r) => r.data),
  createTeacher: (dto) =>
    api.post("/api/Admin/create-teacher", dto).then((r) => r.data),

  // GET /api/Admin/audit-logs?limit=  (newest first)
  auditLogs: ({ limit = 100 } = {}, signal) =>
    api.get("/api/Admin/audit-logs", { params: { limit }, signal }).then((r) => r.data),

  /**
   * OPTIONAL endpoint (see docs/BACKEND_GAPS.md). Assigning a teacher to a subject needs the
   * Teacher *record* id, but /api/Admin/teachers only returns user ids. If the API has
   * GET /api/Admin/teacher-records -> [{ id, userId, name, email, department }] we use it.
   * Resolves to null when the route doesn't exist, so the UI can fall back gracefully.
   */
  teacherRecords: async (signal) => {
    try {
      const r = await api.get("/api/Admin/teacher-records", { signal });
      return Array.isArray(r.data) ? r.data : null;
    } catch (e) {
      if ([404, 405].includes(e.response?.status)) return null;
      throw e;
    }
  },
};

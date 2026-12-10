import api from "./axiosInstance";

export const teacherApi = {
  dashboard: (signal) =>
    api.get("/api/Teacher/dashboard", { signal }).then((r) => r.data),
  // Students (as user records) in classes where this teacher is assigned a subject.
  myStudents: (signal) =>
    api.get("/api/Teacher/students", { signal }).then((r) => r.data),
  lookupStudent: (email, signal) =>
    api
      .get("/api/Teacher/student", { params: { email }, signal })
      .then((r) => r.data),
  profile: (signal) =>
    api.get("/api/Teacher/teacher-profile", { signal }).then((r) => r.data),
  updateProfile: (dto) =>
    api.put("/api/Teacher/Update-teacher", dto).then((r) => r.data),

  updateStudent: (email, dto) =>
    api
      .put(`/api/Teacher/Update-student${encodeURIComponent(email)}`, dto)
      .then((r) => r.data),
};

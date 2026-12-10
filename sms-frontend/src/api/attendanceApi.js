import api from './axiosInstance';

export const attendanceApi = {
  classDay: (classId, date, signal) =>
    api.get(`/api/attendance/class/${classId}`, { params: { date }, signal }).then((r) => r.data),
  saveClassDay: (classId, attendanceDate, records) =>
    api.put(`/api/attendance/class/${classId}`, { attendanceDate, records }).then((r) => r.data),
  mine: (params, signal) => api.get('/api/attendance/mine', { params, signal }).then((r) => r.data),
};

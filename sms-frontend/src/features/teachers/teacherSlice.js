import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases, notWhileLoading } from '../../app/asyncHelpers';
import { adminApi } from '../../services/api/adminApi';
import { teacherApi } from '../../services/api/teacherApi';

// Admin: teacher accounts (raw users - the API exposes no age/department for them).
export const fetchTeachers = apiThunk('teachers/fetchList', (_a, { signal }) => adminApi.teachers(signal), {
  condition: notWhileLoading((s) => s.teachers.list),
});
export const createTeacher = apiThunk('teachers/create', async (dto, { dispatch }) => {
  const result = await adminApi.createTeacher(dto);
  dispatch(fetchTeachers());
  return result;
});

// Teacher: own dashboard and profile.
export const fetchTeacherDashboard = apiThunk(
  'teachers/fetchDashboard',
  (_a, { signal }) => teacherApi.dashboard(signal),
  { condition: notWhileLoading((s) => s.teachers.dashboard) }
);
export const fetchTeacherProfile = apiThunk('teachers/fetchProfile', (_a, { signal }) =>
  teacherApi.profile(signal)
);
export const updateTeacherProfile = apiThunk('teachers/updateProfile', async (dto, { dispatch }) => {
  const result = await teacherApi.updateProfile(dto);
  await dispatch(fetchTeacherProfile());
  return result;
});

const slice = createSlice({
  name: 'teachers',
  initialState: {
    list: { items: [], status: 'idle', error: null },
    create: { status: 'idle', error: null },
    dashboard: { data: null, status: 'idle', error: null },
    profile: { data: null, status: 'idle', error: null },
    update: { status: 'idle', error: null },
  },
  reducers: {},
  extraReducers: (builder) => {
    addAsyncCases(builder, fetchTeachers, 'list', (s, a) => {
      s.list.items = Array.isArray(a.payload) ? a.payload : [];
    });
    addAsyncCases(builder, createTeacher, 'create');
    addAsyncCases(builder, fetchTeacherDashboard, 'dashboard', (s, a) => {
      s.dashboard.data = a.payload;
    });
    addAsyncCases(builder, fetchTeacherProfile, 'profile', (s, a) => {
      s.profile.data = a.payload;
    });
    addAsyncCases(builder, updateTeacherProfile, 'update');
  },
});

export const selectTeacherList = (s) => s.teachers.list;
export const selectTeacherDashboard = (s) => s.teachers.dashboard;
export const selectTeacherProfile = (s) => s.teachers.profile;
export default slice.reducer;

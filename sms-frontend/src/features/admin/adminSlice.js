import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases, notWhileLoading } from '../../app/asyncHelpers';
import { adminApi } from '../../services/api/adminApi';

export const fetchAdminDashboard = apiThunk(
  'admin/fetchDashboard',
  (_arg, { signal }) => adminApi.dashboard(signal),
  { condition: notWhileLoading((s) => s.admin.dashboard) }
);
export const fetchUsers = apiThunk('admin/fetchUsers', (_arg, { signal }) => adminApi.users(signal), {
  condition: notWhileLoading((s) => s.admin.users),
});
export const changeUserRole = apiThunk('admin/changeRole', async ({ id, role }, { dispatch }) => {
  const result = await adminApi.changeRole(id, role);
  dispatch(fetchUsers());
  return result;
});
export const deleteUser = apiThunk('admin/deleteUser', async (id, { dispatch }) => {
  const result = await adminApi.deleteUser(id);
  dispatch(fetchUsers());
  dispatch(fetchAdminDashboard());
  return result;
});

const slice = createSlice({
  name: 'admin',
  initialState: {
    dashboard: { data: null, status: 'idle', error: null },
    users: { items: [], status: 'idle', error: null },
    roleChange: { status: 'idle', error: null },
    removal: { status: 'idle', error: null },
  },
  reducers: {},
  extraReducers: (builder) => {
    addAsyncCases(builder, fetchAdminDashboard, 'dashboard', (s, a) => {
      s.dashboard.data = a.payload;
    });
    addAsyncCases(builder, fetchUsers, 'users', (s, a) => {
      s.users.items = Array.isArray(a.payload) ? a.payload : [];
    });
    addAsyncCases(builder, changeUserRole, 'roleChange');
    addAsyncCases(builder, deleteUser, 'removal');
  },
});

export const selectAdminDashboard = (s) => s.admin.dashboard;
export const selectUsers = (s) => s.admin.users;
export default slice.reducer;

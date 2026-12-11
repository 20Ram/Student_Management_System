import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases } from '../../app/asyncHelpers';
import { feeApi } from '../../services/api/feeApi';

// Student: GET /api/fees/my
export const fetchMyFees = apiThunk('fees/fetchMine', (_a, { signal }) => feeApi.mine(signal));

// Admin: GET /api/fees. `params` = { studentId?, status?, pageNumber, pageSize }
export const fetchAdminFees = apiThunk('fees/fetchAdminList', (params, { signal }) => feeApi.list(params, signal));

export const createFee = apiThunk('fees/create', (dto) => feeApi.create(dto));

export const deleteFee = apiThunk('fees/delete', (id) => feeApi.remove(id).then((r) => ({ ...r, id })));

const slice = createSlice({
  name: 'fees',
  initialState: {
    mine: { items: [], status: 'idle', error: null },
    adminList: { items: [], status: 'idle', error: null },
    create: { status: 'idle', error: null },
    removal: { status: 'idle', error: null },
  },
  reducers: {},
  extraReducers: (builder) => {
    addAsyncCases(builder, fetchMyFees, 'mine', (s, a) => {
      s.mine.items = Array.isArray(a.payload) ? a.payload : [];
    });
    addAsyncCases(builder, fetchAdminFees, 'adminList', (s, a) => {
      s.adminList.items = Array.isArray(a.payload) ? a.payload : [];
    });
    addAsyncCases(builder, createFee, 'create');
    addAsyncCases(builder, deleteFee, 'removal', (s, a) => {
      s.adminList.items = s.adminList.items.filter((f) => f.id !== a.payload.id);
    });
  },
});

export const selectMyFees = (s) => s.fees.mine;
export const selectAdminFees = (s) => s.fees.adminList;
export default slice.reducer;

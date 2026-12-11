import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases } from '../../app/asyncHelpers';
import { adminApi } from '../../services/api/adminApi';
import { studentApi } from '../../services/api/studentApi';
import { teacherApi } from '../../services/api/teacherApi';

// Admin + Teacher: paginated list. `params` uses the PaginationQueryDto property names.
export const fetchStudents = apiThunk('students/fetchList', (params, { signal }) =>
  studentApi.list(params, signal)
);
// Lightweight list for the document-upload student picker (kept apart from the table's list).
export const fetchStudentOptions = apiThunk('students/fetchOptions', (search, { signal }) =>
  studentApi.list({ PageNumber: 1, PageSize: 100, SortBy: 'name', SortOrder: 'asc', ...(search ? { Search: search } : {}) }, signal)
);
export const createStudent = apiThunk('students/create', (dto) => adminApi.createStudent(dto));

// Teacher: lookup by email and update (needs the email of the record being edited).
export const lookupStudent = apiThunk('students/lookup', (email, { signal }) =>
  teacherApi.lookupStudent(email, signal)
);
export const updateStudentByTeacher = apiThunk('students/updateByTeacher', ({ email, dto }) =>
  teacherApi.updateStudent(email, dto)
);

// Student: own profile.
export const fetchStudentProfile = apiThunk('students/fetchProfile', (_a, { signal }) =>
  studentApi.profile(signal)
);
export const updateStudentProfile = apiThunk('students/updateProfile', async (dto, { dispatch }) => {
  const result = await studentApi.updateProfile(dto);
  await dispatch(fetchStudentProfile());
  return result;
});

const slice = createSlice({
  name: 'students',
  initialState: {
    list: { items: [], pageNumber: 1, pageSize: 10, totalRecord: 0, totalPage: 0, status: 'idle', error: null },
    options: { items: [], status: 'idle', error: null },
    create: { status: 'idle', error: null },
    lookup: { data: null, status: 'idle', error: null },
    update: { status: 'idle', error: null },
    profile: { data: null, status: 'idle', error: null },
    profileUpdate: { status: 'idle', error: null },
  },
  reducers: {
    clearLookup(state) {
      state.lookup = { data: null, status: 'idle', error: null };
    },
  },
  extraReducers: (builder) => {
    // PaginatedResponseDto { data, pageNumber, pageSize, totalRecord, totalPage }
    addAsyncCases(builder, fetchStudents, 'list', (s, a) => {
      const p = a.payload ?? {};
      s.list.items = Array.isArray(p.data) ? p.data : [];
      s.list.pageNumber = p.pageNumber ?? 1;
      s.list.pageSize = p.pageSize ?? s.list.pageSize;
      s.list.totalRecord = p.totalRecord ?? 0;
      s.list.totalPage = p.totalPage ?? 0;
    });
    addAsyncCases(builder, fetchStudentOptions, 'options', (s, a) => {
      s.options.items = Array.isArray(a.payload?.data) ? a.payload.data : [];
    });
    addAsyncCases(builder, createStudent, 'create');
    addAsyncCases(builder, lookupStudent, 'lookup', (s, a) => {
      s.lookup.data = a.payload;
    });
    addAsyncCases(builder, updateStudentByTeacher, 'update');
    addAsyncCases(builder, fetchStudentProfile, 'profile', (s, a) => {
      s.profile.data = a.payload;
    });
    addAsyncCases(builder, updateStudentProfile, 'profileUpdate');
  },
});

export const { clearLookup } = slice.actions;
export const selectStudentList = (s) => s.students.list;
export const selectStudentOptions = (s) => s.students.options;
export const selectStudentLookup = (s) => s.students.lookup;
export const selectStudentProfile = (s) => s.students.profile;
export default slice.reducer;

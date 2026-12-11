import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases } from '../../app/asyncHelpers';
import { assignmentApi, classApi, courseApi, enrollmentApi, myApi, subjectApi } from '../../services/api/academicApi';
import { adminApi } from '../../services/api/adminApi';

/**
 * Read models for the academic structure. Writes (create / edit / deactivate / enroll / assign)
 * are plain API calls made by the page that owns the form; the page then re-dispatches the
 * relevant fetch below. Every fetch is cancellable and ignores superseded responses.
 */
export const fetchCourses = apiThunk('academic/courses', (p, { signal }) => courseApi.list(p, signal));
export const fetchClasses = apiThunk('academic/classes', (p, { signal }) => classApi.list(p, signal));
export const fetchSubjects = apiThunk('academic/subjects', (p, { signal }) => subjectApi.list(p, signal));
export const fetchEnrollments = apiThunk('academic/enrollments', (p, { signal }) => enrollmentApi.list(p, signal));
export const fetchAssignments = apiThunk('academic/assignments', (p, { signal }) => assignmentApi.list(p, signal));
export const fetchAuditLogs = apiThunk('academic/auditLogs', (p, { signal }) => adminApi.auditLogs(p, signal));
export const fetchTeacherRecords = apiThunk('academic/teacherRecords', (_p, { signal }) => adminApi.teacherRecords(signal));
export const fetchMyAcademics = apiThunk('academic/myAcademics', (_p, { signal }) => myApi.academics(signal));
export const fetchMyTeaching = apiThunk('academic/myTeaching', (_p, { signal }) => myApi.teaching(signal));

/**
 * One class page = the class + its roster (students, subjects). Admins additionally get the
 * enrollment rows (needed to un-enrol) and the teacher assignments (needed to un-assign).
 */
export const fetchClassDetail = apiThunk('academic/classDetail', async ({ id, isAdmin }, { signal }) => {
  const [cls, students, subjects, enrollments, assignments] = await Promise.all([
    classApi.get(id, signal),
    classApi.students(id, signal),
    classApi.subjects(id, signal),
    isAdmin ? enrollmentApi.list({ classId: id }, signal) : Promise.resolve([]),
    isAdmin ? assignmentApi.list({}, signal) : Promise.resolve([]),
  ]);
  const subjectIds = new Set((subjects ?? []).map((s) => s.id));
  return {
    cls,
    students: students ?? [],
    subjects: subjects ?? [],
    enrollments: enrollments ?? [],
    assignments: (assignments ?? []).filter((a) => subjectIds.has(a.subjectId)),
  };
});

const list = () => ({ items: [], status: 'idle', error: null });
const asArray = (v) => (Array.isArray(v) ? v : []);

const slice = createSlice({
  name: 'academic',
  initialState: {
    courses: list(),
    classes: list(),
    subjects: list(),
    enrollments: list(),
    assignments: list(),
    auditLogs: list(),
    teacherRecords: { ...list(), available: null }, // available: null = unknown, false = route missing
    myTeaching: list(),
    myAcademics: { data: null, status: 'idle', error: null },
    classDetail: { data: null, status: 'idle', error: null },
  },
  reducers: {
    clearClassDetail(state) {
      state.classDetail = { data: null, status: 'idle', error: null };
    },
  },
  extraReducers: (b) => {
    addAsyncCases(b, fetchCourses, 'courses', (s, a) => { s.courses.items = asArray(a.payload); });
    addAsyncCases(b, fetchClasses, 'classes', (s, a) => { s.classes.items = asArray(a.payload); });
    addAsyncCases(b, fetchSubjects, 'subjects', (s, a) => { s.subjects.items = asArray(a.payload); });
    addAsyncCases(b, fetchEnrollments, 'enrollments', (s, a) => { s.enrollments.items = asArray(a.payload); });
    addAsyncCases(b, fetchAssignments, 'assignments', (s, a) => { s.assignments.items = asArray(a.payload); });
    addAsyncCases(b, fetchAuditLogs, 'auditLogs', (s, a) => { s.auditLogs.items = asArray(a.payload); });
    addAsyncCases(b, fetchTeacherRecords, 'teacherRecords', (s, a) => {
      s.teacherRecords.available = Array.isArray(a.payload);
      s.teacherRecords.items = asArray(a.payload);
    });
    addAsyncCases(b, fetchMyTeaching, 'myTeaching', (s, a) => { s.myTeaching.items = asArray(a.payload); });
    addAsyncCases(b, fetchMyAcademics, 'myAcademics', (s, a) => { s.myAcademics.data = a.payload; });
    addAsyncCases(b, fetchClassDetail, 'classDetail', (s, a) => { s.classDetail.data = a.payload; });
  },
});

export const { clearClassDetail } = slice.actions;

export const selectCourses = (s) => s.academic.courses;
export const selectClasses = (s) => s.academic.classes;
export const selectSubjects = (s) => s.academic.subjects;
export const selectEnrollments = (s) => s.academic.enrollments;
export const selectAssignments = (s) => s.academic.assignments;
export const selectAuditLogs = (s) => s.academic.auditLogs;
export const selectTeacherRecords = (s) => s.academic.teacherRecords;
export const selectMyTeaching = (s) => s.academic.myTeaching;
export const selectMyAcademics = (s) => s.academic.myAcademics;
export const selectClassDetail = (s) => s.academic.classDetail;

export default slice.reducer;

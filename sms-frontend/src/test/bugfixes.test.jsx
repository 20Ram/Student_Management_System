import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TeacherDashboardPage from '../pages/teacher/TeacherDashboardPage';
import TeacherClassesPage from '../pages/teacher/TeacherClassesPage';
import ClassDetailPage from '../pages/shared/ClassDetailPage';
import StudentsPage from '../pages/shared/StudentsPage';
import EditStudentModal from '../components/modals/EditStudentModal';
import AdminTeachersPage from '../pages/admin/AdminTeachersPage';
import StudentProfilePage from '../pages/student/StudentProfilePage';
import TeacherProfilePage from '../pages/teacher/TeacherProfilePage';

const mocks = vi.hoisted(() => ({
  approveTeacher: vi.fn(),
  updateStudent: vi.fn(),
  updateStudentProfile: vi.fn(),
  updateTeacherProfile: vi.fn(),
  teacherDashboard: vi.fn(() => Promise.resolve({ message: 'Welcome', totalStudent: 2, average_Marks: 88.5 })),
  myTeaching: vi.fn(() => Promise.resolve([{ assignmentId: 1, classId: 10, subjectName: 'Math', subjectCode: 'M1', credits: 3, semester: 1, section: 'A', academicYear: '2026-2027', studentCount: 2 }])),
  classGet: vi.fn(() => Promise.resolve({ id: 1, semester: 1, section: 'A', academicYear: '2026-2027', isActive: true, studentCount: 1, capacity: 30 })),
  classStudents: vi.fn(() => Promise.resolve([{ studentId: 1, name: 'Alice', email: 'alice@test.local', age: 20, marks: 91.5, enrolledAt: '2026-09-01T00:00:00Z' }])),
  classSubjects: vi.fn(() => Promise.resolve([{ id: 5, code: 'CS101', name: 'Algorithms', credits: 3, teachers: [{ teacherId: 2, name: 'Prof' }] }])),
  courseGet: vi.fn(),
  studentList: vi.fn(() => Promise.resolve({ data: [{ id: 1, name: 'Alice', email: 'alice@test.local', age: 20, marks: 88.5 }], pageNumber: 1, pageSize: 10, totalRecord: 1, totalPage: 1 })),
  studentProfile: vi.fn(() => Promise.resolve({ id: 1, studentId: 1, name: 'Alice', email: 'alice@test.local', age: 0, course: 'CS', marks: 90 })),
  teacherProfile: vi.fn(() => Promise.resolve({ id: 2, name: 'Prof', email: 'prof@test.local', roll: 'Teacher', age: 0, department: 'Physics' })),
}));

vi.mock('../services/api/adminApi', () => ({
  adminApi: {
    approveTeacher: mocks.approveTeacher,
    teachers: vi.fn(() => Promise.resolve([{ id: 5, name: 'New Teacher', email: 'new@test.local', isApproved: false }])),
    createTeacher: vi.fn(),
    teacherRecords: vi.fn(() => Promise.resolve([])),
  },
}));
vi.mock('../services/api/teacherApi', () => ({
  teacherApi: {
    dashboard: mocks.teacherDashboard,
    myStudents: vi.fn(() => Promise.resolve([])),
    lookupStudent: vi.fn(),
    profile: mocks.teacherProfile,
    updateProfile: mocks.updateTeacherProfile,
    updateStudent: mocks.updateStudent,
  },
}));
vi.mock('../services/api/studentApi', () => ({
  studentApi: {
    list: mocks.studentList,
    profile: mocks.studentProfile,
    updateProfile: mocks.updateStudentProfile,
  },
}));
vi.mock('../services/api/academicApi', () => ({
  myApi: { teaching: mocks.myTeaching, academics: vi.fn() },
  courseApi: { get: mocks.courseGet },
  classApi: { get: mocks.classGet, students: mocks.classStudents, subjects: mocks.classSubjects },
  subjectApi: {}, enrollmentApi: {}, assignmentApi: {},
}));

import authReducer from '../features/auth/authSlice';
import teachersReducer from '../features/teachers/teacherSlice';
import studentsReducer from '../features/students/studentSlice';
import academicReducer from '../features/academics/academicSlice';
import notificationsReducer from '../features/notifications/notificationsSlice';

function renderWithStore(ui, { role = 'Teacher', preloadedAuth = null } = {}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      teachers: teachersReducer,
      students: studentsReducer,
      academic: academicReducer,
      notifications: notificationsReducer,
    },
    preloadedState: {
      auth: preloadedAuth ?? {
        token: 'fake-token',
        user: { id: 1, name: 'Tester', email: 'tester@test.local', role },
        expiresAt: Date.now() + 3600000,
        pending: null,
        registerDraft: null,
        register: { status: 'idle', error: null },
        login: { status: 'idle', error: null },
        verify: { status: 'idle', error: null },
        resend: { status: 'idle', error: null },
      },
    },
  });
  return { store, ...render(<Provider store={store}><MemoryRouter>{ui}</MemoryRouter></Provider>) };
}

describe('Teacher Marks access & role restrictions (BUG-03, BUG-05, BUG-12)', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); });

  it('TeacherDashboardPage shows scoped My students and Average marks for assigned classes only', async () => {
    renderWithStore(<TeacherDashboardPage />, { role: 'Teacher' });
    expect(await screen.findByText('My students')).toBeInTheDocument();
    expect(screen.getByText('Average marks')).toBeInTheDocument();
    expect(screen.getByText('88.5')).toBeInTheDocument();
    expect(screen.getAllByText('In your assigned classes')).toHaveLength(2);
    expect(screen.queryByText(/across the school/i)).not.toBeInTheDocument();
  });

  it('StudentsPage for Teacher shows Marks column, hides Course column, and uses Assigned students tab', async () => {
    renderWithStore(<StudentsPage />, { role: 'Teacher' });
    expect(await screen.findByRole('tab', { name: 'Assigned students' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'All students' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Course' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Marks' })).toBeInTheDocument();
    expect(screen.getAllByText('88.5').length).toBeGreaterThan(0);
  });

  it('EditStudentModal for Teacher allows Name, Age, and validated Marks while blocking Email and Course', async () => {
    mocks.updateStudent.mockResolvedValue({ student: { id: 1, name: 'Alice B', email: 'alice@test.local', age: 20, marks: 94.5 } });
    renderWithStore(<EditStudentModal student={{ id: 1, name: 'Alice', email: 'alice@test.local', age: 20, marks: 88.5 }} onClose={vi.fn()} onSaved={vi.fn()} />);
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/course/i)).not.toBeInTheDocument();
    const marksInput = screen.getByLabelText(/marks/i);
    expect(marksInput).toHaveValue(88.5);
    fireEvent.change(marksInput, { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText(/Marks must be at most 100/i)).toBeInTheDocument();
    expect(mocks.updateStudent).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Alice B' } });
    fireEvent.change(marksInput, { target: { value: '94.5' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(mocks.updateStudent).toHaveBeenCalledWith('alice@test.local', { Name: 'Alice B', Age: 20, Marks: 94.5 }));
  });
});

describe('BUG-12: Admin approval error toast & optional Age on profiles', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); });

  it('AdminTeachersPage shows error toast when teacher approval fails and omits stale alert', async () => {
    mocks.approveTeacher.mockRejectedValue({ isAxiosError: true, response: { status: 500, data: { message: 'Approval failed' } } });
    const { store } = renderWithStore(<AdminTeachersPage />, { role: 'Admin' });
    expect(screen.queryByText(/department and age aren't shown/i)).not.toBeInTheDocument();
    const [approveBtn] = await screen.findAllByRole('button', { name: /approve/i });
    fireEvent.click(approveBtn);
    await waitFor(() => {
      const toasts = store.getState().notifications.toasts;
      expect(toasts.some((t) => t.type === 'error' && t.message === 'Approval failed')).toBe(true);
    });
  });

  it('StudentProfilePage clears Age=0 and allows saving Name when Age is omitted', async () => {
    mocks.updateStudentProfile.mockResolvedValue({ student: { id: 1, name: 'Alice New', email: 'alice@test.local', age: 0 } });
    renderWithStore(<StudentProfilePage />, { role: 'Student' });
    const nameInput = await screen.findByLabelText(/full name/i);
    const ageInput = screen.getByLabelText(/^age/i);
    expect(ageInput).toHaveValue(null);
    expect(screen.queryByLabelText(/department/i)).not.toBeInTheDocument();
    fireEvent.change(nameInput, { target: { value: 'Alice New' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(mocks.updateStudentProfile).toHaveBeenCalledWith({ Name: 'Alice New', Email: 'alice@test.local' }));
  });

  it('TeacherProfilePage clears Age=0 and allows saving Department when Age is omitted', async () => {
    mocks.updateTeacherProfile.mockResolvedValue({ teacher: { id: 2, name: 'Prof', email: 'prof@test.local', age: 0, department: 'Mathematics' } });
    renderWithStore(<TeacherProfilePage />, { role: 'Teacher' });
    const deptInput = await screen.findByLabelText(/department/i);
    const ageInput = screen.getByLabelText(/^age/i);
    expect(ageInput).toHaveValue(null);
    fireEvent.change(deptInput, { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(mocks.updateTeacherProfile).toHaveBeenCalledWith({ Name: 'Prof', Email: 'prof@test.local', Department: 'Mathematics' }));
  });
});

describe('Teacher ClassDetailPage & TeacherClassesPage regression checks', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); });

  it('ClassDetailPage loads assigned class for Teacher with Marks column and without calling courseApi', async () => {
    const store = configureStore({
      reducer: {
        auth: authReducer,
        teachers: teachersReducer,
        students: studentsReducer,
        academic: academicReducer,
        notifications: notificationsReducer,
      },
      preloadedState: {
        auth: {
          token: 'fake-token',
          user: { id: 10, name: 'Prof', email: 'prof@test.local', role: 'Teacher' },
          expiresAt: Date.now() + 3600000,
          pending: null,
          registerDraft: null,
          register: { status: 'idle', error: null },
          login: { status: 'idle', error: null },
          verify: { status: 'idle', error: null },
          resend: { status: 'idle', error: null },
        },
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/teacher/classes/1']}>
          <Routes>
            <Route path="/teacher/classes/:id" element={<ClassDetailPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByRole('heading', { name: /Semester 1 · Section A/i })).toBeInTheDocument();
    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getByRole('columnheader', { name: 'Marks' })).toBeInTheDocument();
    expect(screen.getAllByText('91.5').length).toBeGreaterThan(0);
    expect(mocks.courseGet).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('tab', { name: /Subjects & teachers/i }));
    expect(await screen.findAllByText('Algorithms')).not.toHaveLength(0);
  });

  it('TeacherClassesPage omits Course column', async () => {
    renderWithStore(<TeacherClassesPage />, { role: 'Teacher' });
    expect((await screen.findAllByText('Math')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('columnheader', { name: 'Course' })).not.toBeInTheDocument();
  });
});

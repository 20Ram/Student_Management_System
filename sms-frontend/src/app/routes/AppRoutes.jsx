import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLES, roleHome } from '../../shared/utils/constants';
import { useAuth } from '../../shared/hooks/useAuth';
import ProtectedRoute from './ProtectedRoute';
import RoleProtectedRoute from './RoleProtectedRoute';
import PublicOnlyRoute from './PublicOnlyRoute';
import AppShell from '../../shared/components/layout/AppShell';

import LoginPage from '../../pages/public/LoginPage';
import RegisterPage from '../../pages/public/RegisterPage';
import VerifyOtpPage from '../../pages/public/VerifyOtpPage';

import AdminDashboardPage from '../../pages/admin/AdminDashboardPage';
import AdminUsersPage from '../../pages/admin/AdminUsersPage';
import AdminTeachersPage from '../../pages/admin/AdminTeachersPage';
import StudentsPage from '../../pages/shared/StudentsPage';
import DocumentsPage from '../../pages/shared/DocumentsPage';
import ChatPage from '../../pages/shared/ChatPage';

import TeacherDashboardPage from '../../pages/teacher/TeacherDashboardPage';
import TeacherProfilePage from '../../pages/teacher/TeacherProfilePage';

import StudentDashboardPage from '../../pages/student/StudentDashboardPage';
import StudentProfilePage from '../../pages/student/StudentProfilePage';

import UnauthorizedPage from '../../pages/public/UnauthorizedPage';
import NotFoundPage from '../../pages/public/NotFoundPage';
import StudentFeesPage from '../../pages/student/StudentFeesPage';
import AdminFeesPage from '../../pages/admin/AdminFeesPage';
import AdminCoursesPage from '../../pages/admin/AdminCoursesPage';
import AdminClassesPage from '../../pages/admin/AdminClassesPage';
import AdminSubjectsPage from '../../pages/admin/AdminSubjectsPage';
import AdminEnrollmentsPage from '../../pages/admin/AdminEnrollmentsPage';
import AdminAssignmentsPage from '../../pages/admin/AdminAssignmentsPage';
import AdminAuditLogsPage from '../../pages/admin/AdminAuditLogsPage';
import ClassDetailPage from '../../pages/shared/ClassDetailPage';
import TeacherClassesPage from '../../pages/teacher/TeacherClassesPage';
import StudentAcademicsPage from '../../pages/student/StudentAcademicsPage';
import AttendancePage from '../../pages/shared/AttendancePage';

function RootRedirect() {
  const { isAuthenticated, role } = useAuth();
  return <Navigate to={isAuthenticated ? roleHome(role) : '/login'} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="/verify-otp" element={<VerifyOtpPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route element={<RoleProtectedRoute allowed={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/students" element={<StudentsPage />} />
            <Route path="/admin/teachers" element={<AdminTeachersPage />} />
            <Route path="/admin/documents" element={<DocumentsPage />} />
            <Route path="/admin/fees" element={<AdminFeesPage />} />
            <Route path="/admin/courses" element={<AdminCoursesPage />} />
            <Route path="/admin/classes" element={<AdminClassesPage />} />
            <Route path="/admin/classes/:id" element={<ClassDetailPage />} />
            <Route path="/admin/subjects" element={<AdminSubjectsPage />} />
            <Route path="/admin/enrollments" element={<AdminEnrollmentsPage />} />
            <Route path="/admin/assignments" element={<AdminAssignmentsPage />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="/admin/attendance" element={<AttendancePage />} />
          </Route>


          <Route element={<RoleProtectedRoute allowed={[ROLES.TEACHER]} />}>
            <Route path="/teacher" element={<Navigate to="/teacher/dashboard" replace />} />
            <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
            <Route path="/teacher/students" element={<StudentsPage />} />
            <Route path="/teacher/profile" element={<TeacherProfilePage />} />
            <Route path="/teacher/classes" element={<TeacherClassesPage />} />
            <Route path="/teacher/classes/:id" element={<ClassDetailPage />} />
            <Route path="/teacher/documents" element={<DocumentsPage />} />
            <Route path="/teacher/attendance" element={<AttendancePage />} />
          </Route>

          <Route element={<RoleProtectedRoute allowed={[ROLES.STUDENT]} />}>
            <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/profile" element={<StudentProfilePage />} />
            <Route path="/student/documents" element={<DocumentsPage />} />
            <Route path="/student/fees" element={<StudentFeesPage />} />
            <Route path="/student/academics" element={<StudentAcademicsPage />} />
            <Route path="/student/attendance" element={<AttendancePage />} />
          </Route>

          <Route path="/chat" element={<ChatPage />} />
        </Route>
      </Route>

      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/not-found" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/not-found" replace />} />
    </Routes>
  );
}

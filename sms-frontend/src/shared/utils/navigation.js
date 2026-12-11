import {
  BookOpen, CalendarCheck, ClipboardList, FileText, GraduationCap, History, Layers, LayoutDashboard,
  Library, MessageSquare, School, UserCheck, UserRound, Users, Wallet,
} from 'lucide-react';
import { ROLES } from './constants';

// An entry with `heading` renders as a small section label in the sidebar.
export const NAV_BY_ROLE = {
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { heading: 'People' },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/students', label: 'Students', icon: GraduationCap },
    { to: '/admin/teachers', label: 'Teachers', icon: School },
    { heading: 'Academics' },
    { to: '/admin/courses', label: 'Courses', icon: Library },
    { to: '/admin/classes', label: 'Classes', icon: Layers },
    { to: '/admin/subjects', label: 'Subjects', icon: BookOpen },
    { to: '/admin/enrollments', label: 'Enrollments', icon: UserCheck },
    { to: '/admin/assignments', label: 'Teacher assignments', icon: ClipboardList },
    { to: '/admin/attendance', label: 'Attendance', icon: CalendarCheck },
    { heading: 'Records' },
    { to: '/admin/fees', label: 'Fees & payments', icon: Wallet },
    { to: '/admin/documents', label: 'Documents', icon: FileText },
    { to: '/admin/audit-logs', label: 'Audit logs', icon: History },
    { heading: 'Help' },
    { to: '/chat', label: 'Assistant', icon: MessageSquare },
  ],
  [ROLES.TEACHER]: [
    { to: '/teacher/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/teacher/classes', label: 'My classes', icon: CalendarCheck },
    { to: '/teacher/attendance', label: 'Attendance', icon: ClipboardList },
    { to: '/teacher/students', label: 'Students', icon: GraduationCap },
    { to: '/teacher/documents', label: 'Documents', icon: FileText },
    { to: '/teacher/profile', label: 'My profile', icon: UserRound },
    { to: '/chat', label: 'Assistant', icon: MessageSquare },
  ],
  [ROLES.STUDENT]: [
    { to: '/student/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/student/academics', label: 'My academics', icon: BookOpen },
    { to: '/student/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/student/fees', label: 'Fees', icon: Wallet },
    { to: '/student/documents', label: 'Documents', icon: FileText },
    { to: '/student/profile', label: 'My profile', icon: UserRound },
    { to: '/chat', label: 'Assistant', icon: MessageSquare },
  ],
};

const SEGMENT_TITLES = {
  dashboard: 'Dashboard',
  users: 'Users',
  students: 'Students',
  teachers: 'Teachers',
  documents: 'Documents',
  profile: 'My profile',
  chat: 'Assistant',
  fees: 'Fees',
  courses: 'Courses',
  classes: 'Classes',
  subjects: 'Subjects',
  enrollments: 'Enrollments',
  assignments: 'Teacher assignments',
  'audit-logs': 'Audit logs',
  academics: 'My academics',
  attendance: 'Attendance',
};

// Teachers see "classes" as the ones they teach.
const TEACHER_TITLES = { classes: 'My classes' };

export const segmentTitle = (segment, role) => {
  if (/^\d+$/.test(segment)) return 'Details';
  if (role === ROLES.TEACHER && TEACHER_TITLES[segment]) return TEACHER_TITLES[segment];
  return SEGMENT_TITLES[segment] ?? segment;
};

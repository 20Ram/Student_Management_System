# API calls used by the frontend

Base URL = `VITE_API_BASE_URL`. JWT is sent as `Authorization: Bearer`. Roles: Admin (A), Teacher (T), Student (S).

| Area | Calls | Role |
|---|---|---|
| Auth | POST `/api/Auth/register`, `verify-otp`, `Login`, `verify-Login` | public |
| Users | GET `/api/Admin/user`, `teachers`, `dashboard`, `audit-logs?limit=`; PUT `change-role/{id}`; DELETE `Delete-User{id}`; POST `create-student`, `create-teacher` | A |
| Teacher records | GET `/api/Admin/teacher-records` (teacher entity IDs, distinct from user IDs) | A |
| Students | GET `/api/StudentPagination/students` (Search, PageNumber, PageSize, SortBy, SortOrder) | A,T |
| Student self | GET `/api/Students/student-profile`; PUT `Update-student` | S |
| Teacher | GET `/api/Teacher/dashboard`, `students`, `student?email=`, `teacher-profile`; PUT `Update-teacher`, `Update-student{email}` | T |
| Courses | GET/POST `/api/Courses`; GET/PUT `/{id}`; PATCH `/{id}/deactivate` | A (GET id: A,T) |
| Classes | GET/POST `/api/Classes`; GET/PUT `/{id}`; PATCH `/{id}/deactivate`; GET `/{id}/students`, `/{id}/subjects` | A (roster + GET id: A,T) |
| Subjects | GET/POST `/api/Subjects`; GET/PUT `/{id}`; PATCH `/{id}/deactivate` | A |
| Enrollments | GET/POST `/api/Enrollments`; DELETE `/{id}` | A |
| Assignments | GET/POST `/api/TeacherAssignments`; DELETE `/{id}` | A |
| My academics | GET `/api/my/academics` (S), `/api/my/teaching` (T) | S / T |
| Attendance | GET `/api/attendance/class/{classId}?date=YYYY-MM-DD`; PUT `/api/attendance/class/{classId}` with date and student marks (A, assigned T); GET `/api/attendance/mine?from=&to=` (S) | class access is checked against teacher assignments; Students see only their own records |
| Fees | POST/GET `/api/fees`; GET `/my` (S); GET/DELETE `/{id}` | A, S |
| Payments | POST `/api/payments/create-order`, `verify`; GET `history`, `/{id}` | S, A |
| Documents | GET `/api/Document`; POST `upload`; GET `/{id}/view`, `/{id}/download`; DELETE `/{id}` (A,S) | all; teachers are limited to students in currently assigned classes |
| Chat | POST `/api/Chat/ask` { Message, ConversationId } | all |

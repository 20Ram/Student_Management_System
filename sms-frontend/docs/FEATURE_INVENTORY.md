# Student Management System feature inventory

Inspected against the backend controllers, EF Core model and migrations, frontend route/API modules, and current tests on 2026-11-30. The source code is authoritative; this inventory describes the implementation currently in this checkout.

| Area | Current state | Gaps / required backend work |
| --- | --- | --- |
| Registration, OTP, login, sessions | Student/Teacher registration, hashed expiring OTP, email verification, OTP login, JWT role routing, account deactivation revocation. | Live SMTP delivery and browser journey need configured local/staging services. |
| Admin people and audit | User, student, teacher management, role changes, deactivation and audit listing. | Audit query now bounds requested limit; broader filtered audit/report UX remains useful. |
| Academic structure | Courses, classes, subjects, current/history enrollments, teacher-subject assignment; teacher roster access. | No timetable API/model. |
| Attendance | Persisted class/date/student attendance, duplicate key, Admin and assigned Teacher write checks, Student personal percentage/history. | Date uses client local calendar day; migrations and MySQL behavior require configured DB verification. |
| Fees and payments | Fee CRUD/ownership/balance, payment history, Razorpay order reuse, signature + provider-side captured status checks, webhook finalization. | End-to-end checkout/webhook requires Razorpay test credentials; concurrency requires MySQL. |
| Documents | Upload, list, authorized view/download/delete; physical files stored under uploads and static middleware is not enabled. | Hosting must keep the uploads directory private outside this API's web root. |
| Chat | Persisted conversations, role-scoped application data, explicit provider/configuration errors. | Requires Gemini configuration and external network access. |
| Teacher/Student profiles and dashboards | Real profile, academic, fee, document and teacher-class data endpoints/pages. | Existing legacy dashboard summaries are limited compared with a full reporting suite. |
| Exams and results | Not implemented. Existing `Student.Marks` is a single legacy scalar. | Needs Exam, grading rule, subject-level mark/result entities and publish state; preserve `Student.Marks` and migrate/backfill only with an explicit mapping policy (the scalar has no subject/exam identity). |
| Announcements and unread state | Not implemented. | Needs targeted announcements and per-user persisted read/seen records, APIs and navigation indicator. |
| Reports / CSV export | No consolidated report endpoints or CSV export. | Needs authorized filtered enrollment, attendance, result and outstanding-fee queries plus CSV response. |

## Existing API-to-screen connections

- `/api/auth/*`: register, verify OTP, login OTP, verify login.
- `/api/Admin/*`, `/api/Students`, `/api/Teacher`, `/api/Document`, `/api/Fees`, `/api/Payments`: admin CRUD, profile, fee/payment and protected file flows.
- `/api/Courses`, `/api/Classes`, `/api/Subjects`, `/api/Enrollments`, `/api/TeacherAssignments`, `/api/my/*`: academic management and role-specific academic data.
- `/api/attendance/*`: class/day recording and student attendance summary.
- `/api/Chat/ask`: authenticated chat with persisted conversation.

## Verification boundaries

`TESTING.md` records the last complete local verification, including a historical isolated MySQL migration/smoke run. In the current managed execution environment, backend build/tests can run, but npm/node is blocked by profile path permissions, and no configured isolated MySQL, SMTP, Razorpay, Gemini, or visible browser session is available. Do not treat unavailable journeys as passed.

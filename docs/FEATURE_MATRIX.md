# Student Management System feature matrix

This is the implementation baseline for the Classter-comparable scope. The repository code and tests are authoritative; public product documentation is used only to identify capability areas.

| Reference capability | Current status | Evidence / next acceptance test |
| --- | --- | --- |
| Authentication, OTP, JWT, role access | Implemented and regression-tested | Registration, OTP expiry/single-use, disabled-account rejection, and role boundaries |
| Registration catalog and placement | Implemented for Student/Teacher | Active courses, eligible classes, class subjects, capacity and configured departments are server-controlled. One eligible class is automatic; multiple requires explicit class; no eligible class becomes admin placement pending |
| Teacher approval | Implemented | Verified self-registered teachers remain blocked from teacher-only endpoints until Admin approval; department does not create assignments |
| Unified student record | Partial | User/Student mirror name/email; profile endpoint exists. Add guardian/contact and a single authorized profile aggregate |
| Admissions | Missing | Submit application with required documents; review; approve/reject; convert exactly once to an enrolled student |
| Academic structure | Implemented | Courses, classes, subjects, enrollments, teacher assignments and access checks |
| Teacher student access | Fixed | Teacher query applies assignment filter before search/count/pagination; cross-class student must not appear |
| Attendance | Partial / fixed timezone boundary | Class-day recording, correction and summaries exist; institution timezone is now shared by API and UI. Add enrollment validity dates and correction audit entries |
| Timetable/calendar | Missing | Conflict-safe term, room, teacher and class schedule CRUD; relevant schedule views |
| Exams, grades, report cards | Missing; legacy `Student.Marks` preserved | Add assessment identity, draft/publish workflow, grading rules, transcript/report-card tests; do not backfill historical marks |
| Fees, balances and Razorpay | Partial | Server-side balances and payment verification exist; add installment/discount/receipt/overdue views and concurrency integration coverage |
| Assignments/submissions | Missing | Ownership- and enrollment-protected assignment lifecycle with deadline and feedback tests |
| Announcements/notifications | Missing | Per-user read state, unread count, delivery-failure policy and role/class targeting |
| Parent/guardian portal | Missing | Verified guardian link and consent; linked-student-only attendance/results/timetable/notices/fees |
| Reports/CSV | Partial | Existing audit/dashboard summaries; add filtered enrollment/attendance/grade/fee exports with formula-injection tests |
| Documents/chat/audit | Implemented with authorization | Authorized file endpoints, persisted chat and audit logs; add broader failure/retry coverage |

## Business rules selected

- The configured institution timezone (`Institution:TimeZoneId`, default `Asia/Kolkata`) defines the meaning of “today” for attendance.
- Teachers may access only students currently enrolled in classes where they have an active subject assignment.
- Role-change notification email is best-effort and is sent only after the database commit; a delivery failure does not roll back the role update.
- Administrators cannot change their own role.
- `Student.Marks` remains a legacy aggregate with no invented exam or subject identity.

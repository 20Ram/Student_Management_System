# Implementation report — 2026-12-09

## Completed in this run

### Registration workflow

- Student registration uses the server-controlled active course catalog and does not accept public `Course` text or `Marks` input.
- Subjects remain class-specific and are displayed as information for the selected class; they are not treated as programs.
- Exactly one eligible class is selected automatically; multiple eligible classes require an explicit choice; no eligible class creates a verified-but-pending placement that an Admin can resolve from the Enrollments page.
- Capacity is rechecked during verification and Admin placement. A unique nullable current-enrollment key protects the one-current-enrollment-per-student invariant for MySQL, and legacy current rows are backfilled by the new migration.
- Teacher departments come from `Registration:Departments` server configuration. Self-registered teachers start unapproved and require Admin approval before teacher access. Department selection does not assign teaching responsibilities.
- OTP resend is available for unverified registrations. Repeated verification is idempotent and cannot create a second enrollment.

The migration is `20261210074951_AddRegistrationWorkflow`. Existing free-text student course values remain unchanged; new registrations also store the normalized `CourseId`. Existing classes with `NULL` capacity remain unlimited. Existing teacher department values are preserved; only new registration values are validated against the configured catalog.

### Runtime fixes completed after browser report

- Fixed the attendance page render exception caused by the stale `utcToday()` reference after the timezone helper was renamed to `institutionToday()`.
- Reworked `/api/my/academics` teacher-name loading into provider-safe queries so MySQL does not fail on the nested collection projection used by the old implementation.

- Recreated `CrudOperation.Tests` because the solution referenced a missing project.
- Added an institution timezone abstraction (`Institution:TimeZoneId`, default `Asia/Kolkata`) and used it for attendance “today” validation.
- Updated the attendance page to calculate its default calendar day in the configured institution timezone (`VITE_INSTITUTION_TIMEZONE`).
- Restricted teacher student pagination at the query source using active teacher assignments, before search, count, sorting, and pagination.
- Added server-side administrator self-role protection.
- Moved role-change email delivery until after `SaveChangesAsync`; delivery failures are logged without undoing a committed role change.
- Added regression tests for the timezone and teacher-pagination boundaries.

## Verification

See [TESTING.md](../TESTING.md) for exact commands and this run’s pass/fail counts. MySQL, external payment/email delivery, and browser journeys remain unrun and are explicitly not claimed as passed.

## Scope status

The feature-by-feature status is maintained in [FEATURE_MATRIX.md](FEATURE_MATRIX.md). Admissions, timetable, exams/results, assignment submissions, announcements, parent portal, and filtered reporting remain missing; they are not represented by frontend-only mocks.

## Risks and deployment notes

- Apply the new timezone configuration consistently across deployed API and frontend environments.
- A timezone change affects which date is accepted for attendance and should be coordinated with institution operations.
- Do not package `.env`, uploaded documents under `CrudOperation/wwwroot/uploads`, `bin/`, `obj/`, `dist/`, or Git metadata. Any credentials present in local `.env` files should be rotated if they were ever shared outside the trusted environment.

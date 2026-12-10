# Student management system verification

## Current verification run (2026-12-09)

This run restored the previously missing `CrudOperation.Tests` project with two focused regression tests:

- Backend build passed with `dotnet build WebConsole.sln -c Release --no-restore -p:UseAppHost=false`.
- Backend tests passed: **2 passed, 0 failed, 0 skipped**.
- Frontend `npm.cmd ci --ignore-scripts` passed with **0 vulnerabilities**; frontend tests passed: **36 passed**; production build passed.
- Vite retains the existing non-blocking warning for an 847 kB minified JavaScript chunk.
- Isolated MySQL migration/integration, Razorpay TEST-mode callback/webhook, SMTP delivery, and visible Chrome/Playwright journeys were not run and are not claimed as passed.

The older test inventory below describes pre-existing verification history, not this run.

## Run the checks

Prerequisites: .NET 10 SDK, Node.js 22.12 or a newer version supported by Vite/Vitest, and npm.

For local API setup, install MySQL 8+, create a dedicated database/user, copy `CrudOperation/.env.example` to `CrudOperation/.env`, and replace all placeholders. Copy `sms-frontend/.env.example` to `sms-frontend/.env`; its default API URL matches the backend's Development launch profile at `http://localhost:5000`. Never commit either `.env` file. Run the API with `dotnet run` from `CrudOperation` and Vite with `npm run dev` from `sms-frontend`. From the repository root, apply migrations with:

```powershell
dotnet ef database update --project CrudOperation\CrudOperation.csproj --startup-project CrudOperation\CrudOperation.csproj
```

The design-time context factory reads `ConnectionStrings__DefaultConnection` from the process environment or the backend `.env`. The full migration chain was applied to an isolated local schema; the pre-existing configured `StudentDB` was not modified.

To run the optional relational attendance test, set `SMS_MYSQL_TEST_CONNECTION` to a dedicated test database connection string and run:

```powershell
dotnet test CrudOperation.Tests\CrudOperation.Tests.csproj --no-restore --filter FullyQualifiedName~MySqlAttendanceTests
```

The test applies migrations, checks a real attendance insert and duplicate-key rejection, and rolls its data back inside a transaction. Never point it at a production or shared application database.

From this directory, run `./test-all.ps1` in PowerShell. The script restores packages, runs backend tests, installs locked frontend dependencies, runs frontend tests, builds the production frontend, and checks npm advisories. It stops at a failed check. The local NuGet cache avoids a damaged machine-wide cache encountered during setup.

For faster repeat runs:

```powershell
dotnet test WebConsole.sln --no-restore --logger trx
cd sms-frontend
npm test
npm run build
```

Backend TRX results are written under [CrudOperation.Tests/TestResults](CrudOperation.Tests/TestResults). Frontend tests are under [sms-frontend/src/test](sms-frontend/src/test).

## Automated scenarios

| Area | Covered behavior |
| --- | --- |
| Authentication | Email normalization, registration profiles, prohibited roles, verified/active account requirements, login tokens, OTP format, expiry, single use, resend invalidation, attempt limits, hashed storage |
| HTTP pipeline | Anonymous access, role denial, valid JWT access, revocation after deactivation, automatic request validation, Swagger generation, protection against direct static document access |
| Administration | Role/profile consistency, teacher record IDs, deactivation, duplicate pending registrations, invalid profile ages, empty dashboards |
| Academics | Course creation/update/deactivation, normalized codes, duplicate detection, class semester limits, subject lifecycle, enrollment transfers/history, teacher assignment and access |
| Profiles | Students cannot change marks or course, personal updates, student record IDs, pagination bounds and null sorting |
| Documents | Upload/read/list/delete, uppercase extensions, DOCX support, ownership, teacher deletion denial, empty/oversized/unsupported files, missing documents |
| Attendance | Class/day recording and correction, no duplicate record on correction, assignment-scoped teacher writes, student-specific percentage and records |
| Fees/payments | Server-calculated balances, rounding, ownership, paid/partial states, deletion restrictions, pending-order reuse, invalid gateway responses, signature rejection, unrelated webhook events |
| Chat | Fee lookup uses the authenticated user ID, conversation persistence, ownership isolation, message limits |
| Frontend | Form validation boundaries, file limits/types, JWT expiry parsing, storage cleanup, API error mapping, formatting, role navigation, protected routes |

## Test boundaries

The backend uses an isolated EF Core InMemory database. HTTP tests run the real application pipeline and JWT authentication, with fake email delivery. Payment and chat tests use fake HTTP responses. Tests do not access production data, send email, charge money, or call Gemini.

Passing this suite is not a claim of exhaustive coverage. These checks still require a configured staging environment:

- MySQL migrations, relational constraints and query translation.
- The complete migration chain was applied to an isolated local schema (`sms_test_e0a0fc07_20261130`). An actual MySQL smoke test inserted attendance and confirmed the unique student/class/date constraint rejects a duplicate. The existing configured `StudentDB` was not modified.
- Captured-payment finalization, MySQL row locks, concurrent requests, duplicate webhook delivery and reconciliation. The finalization method uses MySQL-specific SQL and is not executed by the InMemory tests.
- Actual SMTP delivery and Razorpay test-mode checkout/webhook delivery.
- Actual Gemini responses, browser journeys across every page, mobile/accessibility checks and load testing.
- The attendance UI currently uses a class/day workflow; no timetable, exams/results, announcements/unread state, or filtered CSV reports exist yet. See [the feature inventory](sms-frontend/docs/FEATURE_INVENTORY.md).

The supplied diagram includes course purchases and lesson playback. Those are not implemented in the existing student-management application and were not added without a confirmed scope. Existing course management describes academic courses, and payments settle student fees.

## Operational notes

- Existing outstanding OTPs created before hashed storage was introduced must be resent. OTPs expire after five minutes.
- Uploaded documents are served through authorized API endpoints. If hosting through another web server, do not expose the uploads folder directly.
- `User.Roll` remains the existing API/database property for compatibility.
- Student profile updates accept personal fields. Marks and course changes belong to staff workflows.
- Production still requires database, JWT, CORS, email, Razorpay and Gemini configuration. Test settings are isolated and must not be used for deployment.

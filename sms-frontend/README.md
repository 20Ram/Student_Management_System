# Student Management System: React frontend

React 18 + Vite + Tailwind CSS + Redux Toolkit + React Router + Axios + React Hook Form + Lucide + Recharts, written in plain JavaScript (JSX). It integrates with the ASP.NET Core `CrudOperation` API; attendance API and UI additions are documented in `docs/API_CONTRACT.md`.

> **Status:** 36 frontend tests and the production build pass. A visible browser smoke test covered registration validation at a 360px viewport and an API-backed login error. Full authenticated journeys across all roles still require test accounts and SMTP configuration; see `../TESTING.md`.

## Run it

```bash
npm ci
cp .env.example .env        # then edit VITE_API_BASE_URL
npm run dev                 # http://localhost:5173
npm run build               # production bundle in dist/
```

Start the API in a separate terminal with `dotnet run` from `CrudOperation`; its Development profile listens on `http://localhost:5000`, matching the frontend default. Production requires HTTPS and should set `VITE_API_BASE_URL` to the deployed HTTPS API origin.

The backend needs `GEMINI_API_KEY` as an **environment variable** for the chatbot, working SMTP settings for OTP emails, and MySQL. None of those secrets belong in this project.

## Sign-in model

There are no passwords. `Login` emails a 6-digit OTP, `verify-Login` returns `{ token, name, userId, email, roll }`. Registration also uses an OTP. "Resend" re-calls the step that sent the code (the API has no resend route). Tokens last 1 hour and cannot be refreshed; the app signs you out at expiry and on any 401.

**Token storage:** the API returns the JWT in JSON, so it can't be HttpOnly. It is kept in `sessionStorage` (cleared when the tab closes; readable by any script on this origin). OTPs and passwords are never stored. Frontend route guards are a convenience; the API enforces roles.

## Structure

```
src/api         axios instance + one module per controller (academicApi covers courses/classes/subjects/enrollments/assignments/my)
src/app         store, async-thunk helper
src/features    Redux slices (auth, admin, academic, students, teachers, fees, payments, documents, chatbot, notifications)
src/components  common UI, layout, forms, tables (responsive DataTable), modals, chat
src/layouts     AppShell (drawer sidebar / header / breadcrumbs) and AuthLayout
src/pages       auth, admin, teacher, student, shared, errors
src/routes      route guards + route table
docs/           API_CONTRACT.md, BACKEND_GAPS.md
```

## What each role gets

* **Admin**: dashboard (people, course/class/subject counts, recent activity), users and roles, students, teachers, **courses, classes (with roster and subjects), subjects, enrollments, teacher assignments, class attendance**, fees and payments, documents, **audit logs**, assistant.
* **Teacher**: dashboard, **My classes** (subjects taught, class roster read-only), class attendance for assigned classes, students (all, or **My students**), documents, profile, assistant.
* **Student**: home, **My academics** (class and subjects), personal attendance history and percentage, fees and online payment, documents, profile, assistant.

## Responsive behaviour

* Below `md` every table becomes a stack of cards (first column = title, other columns = label/value, actions at the bottom) with a sort dropdown where sorting exists; from `md` up it is a normal table.
* The sidebar is a slide-in drawer below `lg` and collapsible above it; breadcrumbs appear from `sm`.
* Card header filters stack full-width on phones; modals are bottom sheets on phones; the layout uses `dvh` so mobile browser bars don't clip it.

## Known limits

See `docs/FEATURE_INVENTORY.md` for implemented and missing modules. Attendance APIs and role-specific pages are available; timetable, exams/results, announcements with persisted read state, and filtered reports/CSV export are not implemented yet.

## Troubleshooting

* **"Can't reach the server"**: API not running, wrong `VITE_API_BASE_URL`, https redirect/certificate (open the API URL once and trust the dev cert), or CORS (the API allows `http://localhost:5173` via `Cors:AllowedOrigins`).
* **401 then back to login**: token expired (1 hour) or signing key changed.
* **403 on an action**: your role isn't allowed by the controller attribute.
* **Chat 500 "not configured"**: set `GEMINI_API_KEY` for the API process. **502**: the Gemini call failed.
* **Payments**: needs `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` on the API.

## Manual test checklist (not yet run)

1. Register, verify OTP, sign in (all three roles). 2. Admin: create course -> class -> subject; enroll a student; assign a teacher; open the class page; remove both. 3. Teacher: My classes -> open class; Students -> My students. 4. Student: My academics before and after enrollment. 5. Fees: assign, pay with a Razorpay test card, check history. 6. Documents: upload/view/download/delete per role. 7. Audit logs show the actions above. 8. Chat keeps context across messages; Clear starts fresh. 9. Resize to 360px, 768px, 1280px: tables become cards, drawer works, no horizontal page scroll. 10. Stop the API and check the error states.

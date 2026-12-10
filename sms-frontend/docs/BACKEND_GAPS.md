# Backend integration status

Previously documented gaps now fixed:

- `GET /api/Admin/teacher-records` supplies teacher record IDs for assignments.
- Document URLs use `/api/Document/{id}/view` and `/download`.
- DOCX and uppercase extensions are accepted; storage consistently uses `uploads/documents`.
- Invalid uploads return 400; missing documents return 404.
- Student profiles include `studentId`, which the document page loads automatically.
- Teacher updates check assigned-student access.
- Disabled accounts cannot authenticate; tokens are checked against current account state.
- Students cannot change their marks or academic course through profile updates.

Existing contracts retained:

- Payment status uses `GET /api/payments/{id}`. There is no sync endpoint; verification/webhooks confirm payments.
- User deletion uses the existing `Delete-User{id}` route.
- Email changes require signing in again.
- Classes/subjects lists are admin-only; teachers use teaching assignments and class details.

See [the verification guide](../../TESTING.md) for automated coverage and required staging checks.

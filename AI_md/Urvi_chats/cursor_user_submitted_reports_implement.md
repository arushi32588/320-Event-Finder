# User-submitted reports implementation
_Exported on 12/7/2026 at 15:20:35 EST from Grok Build (3.32.23)_

---

**User**

Implement backend support for user-submitted reports. Allow admins to fetch pending reports, view the reported event/user and report reason, and mark reports as resolved/dismissed. Add focused tests for report submission, admin-only report access, invalid report IDs, duplicate/invalid reports, and resolving/dismissing reports.

check the repo and see what updates have  been made. check all open prs as well. based on that, implement the following tasks in the current branch backend-user-reports. make sure you do not write any tests or documentation.  give a summary of what you've implemented and what needs support from other teams. if you have questions clarify instead of assuming things. do not touch anything you're unsure about without asking.

https://github.com/arushi32588/320-Event-Finder

list everything you implement once done. make sure to ask questions about any implementation details if you're not sure about something, do NOT assume anything. make sure you do not touch anything else without asking.




---

**Grok Build**

**Report design decisions**

> **What can a report target?**
> - An event OR a user (exactly one per report)
> - Events only ✔

> **Report reason format?**
> - Free text, required, max 1000 chars (matches rejection reason limit)
> - Fixed category (spam, inappropriate, misinformation, other) plus optional details ✔

> **What counts as a duplicate report?**
> - Same reporter + same target while an earlier one is still pending -> 409 ✔
> - Same reporter + same target ever -> 409

> **Endpoints? (note: the frontend already calls GET /api/admin/reports for stats cards, so I'd avoid clashing with it)**
> - POST /api/reports; GET /api/admin/reports/pending-style list at GET /api/admin/user-reports?status=pending; POST /api/admin/user-reports/:id/resolve and /dismiss
> - POST /api/reports; GET /api/admin/reports?status=pending (replaces stats shape); POST /api/admin/reports/:id/resolve and /dismiss
>
> Answer: yes pick the endpoints that dont clash with frontend. our endpoints should integrate with the frontend seamlessly

> **Block users from reporting themselves / their own events?**
> - Yes, return 400 ✔
> - No

> **Implementation style: follow the existing pattern (new Supabase migration with a reports table + admin-only SQL functions, like verification requests)?**
> - Yes, migration with SQL functions ✔
> - Plain table queries from TS using is_admin check in requireAdmin

Now the lib and routes.

Backend support for event reports is implemented on `backend-user-reports`. I haven't run the SQL migration against a database, and I didn't run the rest of the backend suite.

**Added**
- **Migration** `supabase/migrations/20261130_event_reports.sql`:
  - `report_status` enum (`pending`, `resolved`, `dismissed`) and an `event_reports` table with row-level security on.
  - A unique index allowing only one pending report per reporter and event.
  - `submit_event_report`: needs login, returns 404 for an unknown event, 400 for your own event, and 409 for a duplicate pending report.
  - `list_event_reports` (admin-only, optional status filter) and `review_event_report` (admin-only, locks the row, 404 for an unknown report, 409 if already reviewed).
- **`backend/src/lib/reports.ts`**: input validation, row mapping, and the three handlers. Categories are `spam`, `inappropriate`, `misinformation` and `other`, with optional details up to 1000 characters.
- **Routes:**
  - `POST /api/reports` with `{ eventId, category, details? }` returns 201 `{ report }`.
  - `GET /api/admin/user-reports?status=pending|resolved|dismissed|all` returns `{ reports }`. Each report has the event (id and title), the reporter (id, name, email), the category, the details and the status.
  - `POST /api/admin/user-reports/:id/resolve` and `POST /api/admin/user-reports/:id/dismiss` return `{ report }`.


**Things to know**
- You picked events only, so "reported user" is covered only as the reporter. Reporting a user directly isn't supported.
- The frontend doesn't call `/api/admin/user-reports` yet. Wiring it up would be a separate change.
- I didn't commit anything.


There are 7 open PRs:

| PR | Branch | Author |
|---|---|---|
| #41 Profile + auth cleanup | `backend-profile-auth-cleanup` | aryamangoenka |
| #40 Registration/payment link + QR | `backend-registration-link` | aryamangoenka |
| #39 Admin users backend | `admin-users-backend` | EmptyOffice |
| #35 Event chat to Supabase | `chat-supabase-store` | EmptyOffice |
| #34 Chat and gallery schema | `chat-schema-and-image-paths` | EmptyOffice |
| #32 Event import/deletion | `backend-event-import-deletion` | Urvi-Gupta06 |
| #30 Event chat messages | `backend-event-chat-messages` | Urvi-Gupta06 |

- **Migration clash:** #39 and #40 each add a `20261130_*` migration. Mine is `20261130_event_reports.sql`. The names are different, so they don't collide. None of the migrations redefine `is_admin()` or the `events` columns I rely on.
- **Admin routes:** #39 adds `/api/admin/users`, which doesn't overlap with `/api/admin/user-reports`.

Nothing needs changing in my implementation.

---
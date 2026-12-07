# Sprint 4: Admin Dashboard backend and GitHub issues
_Exported on 12/7/2026 from Claude Code (Claude desktop app, Code tab). Tool calls and their output are left out; secrets, emails, private links and local paths are redacted._

---

**User**

sprint 4 task
[screenshot]

---

**Claude**

Your Sprint 4 task is the **backend for Profile, Organization Verification Request and Admin Dashboard**, shared with Urvi and Edelson and due **11/4**. Edelson already added some login-related endpoints, so I'll check what exists before saying what's left.

## Sprint 4: what your backend task needs

Your row covers the backend for 3 new pages: **Profile**, **Organization Verification Request** and **Admin Dashboard**. It's due **11/4**, shared with Urvi and Edelson.

**Already in place** (from your and Edelson's earlier PRs):
- Login checking: `requireUser` confirms who's making a request.
- `/api/auth/me` returns your name, email, date of birth and role (attendee, organizer or admin).
- The database already has `organizer_profiles` and `organizer_verification_requests` tables.

**What's left to build:**

| Page | Endpoints | What they do |
|---|---|---|
| **Profile** | `GET /api/me/profile` | User info **plus organizer status**: none, pending, approved or rejected. `/api/auth/me` doesn't return that yet. |
| **Verification Request** | `POST /api/organizer/verification-request`, `GET` to check its status | Submit the application. Block a second request while one is still pending, and block it entirely if already approved. |
| **Admin Dashboard** | `GET /api/admin/verification-requests?status=pending`, `POST …/:id/approve` and `…/:id/reject` | **Admins only** (anyone else gets "forbidden"). Approving marks the request and profile approved and makes the user an organizer. Rejecting marks both rejected. |

Plus tests for all of it, as before.

## Three things to agree with Kaustubha and Rudra first (their row is the database side)
1. **What the application form collects.** The request table only stores a `document_url`. The form will probably need fields like organization name, description, contact email and website, plus a rejection reason.
2. **Timestamps.** No table records when a row was created, so the admin page can't sort requests by date yet.
3. **Real admin-only protection (the big one).** Row-level security is turned off on every table. That means anyone with the app's public key could call Supabase directly and approve their own request, skipping our admin check entirely. The database needs rules so that only admins can approve. Ideally approval also runs as one database function, so it can't half-finish.

## Suggested split
- **Edelson:** Profile. He built the related `/me` code.
- **Urvi:** Verification Request.
- **You:** Admin Dashboard. It's the most involved part, and you know the test setup.

Want me to start on the Admin Dashboard endpoints and tests on a new branch? Or I can draft a message to Kaustubha and Rudra about the three database questions first. I won't commit or push anything without asking.

---

**User**

should we create issues for all 3 tasks so things are properly assigned in the backend

---

**Claude**

Yes, I'd do it. The repo has no issues yet, so this would be the first time anyone's work is tracked there. Issues give each task one clear owner, let each PR close its issue with "Closes #N", and show Arushi progress without anyone checking the tracker doc.

I'd make **4 issues**: the 3 backend tasks plus one for the database work they depend on. That database issue makes the dependency visible, and the other three can link to it.

| # | Title | Assignee | Contents |
|---|---|---|---|
| A | **Database: fields, timestamps and admin-only rules for organizer verification** | @Rudra1729, @kaustubha-voh | Add the application-form fields and a rejection reason. Add `created_at` timestamps. Turn on row-level security so only admins can approve, ideally with an all-or-nothing approve/reject database function. **Blocks B–D.** |
| B | **Backend: Profile endpoint** | @EmptyOffice (Edelson) | `GET /api/me/profile` returns user info plus organizer status (none, pending, approved or rejected). Tests. |
| C | **Backend: Organization Verification Request endpoints** | @Urvi-Gupta06 | `POST` and `GET /api/organizer/verification-request`. Validation, and no duplicate requests while one is pending or after approval. Tests. |
| D | **Backend: Admin Dashboard endpoints** | @aryamangoenka (you) | `GET /api/admin/verification-requests?status=pending`, plus approve and reject. Admins only (403 for anyone else). Approving makes the user an organizer. Tests. |

Each issue would get the `enhancement` label, the 11/4 due date, and a short checklist of the endpoints and tests above.

**One caution:** this assigns the split I suggested, not one the team agreed on. Post it in your group chat before or alongside the issues so Urvi and Edelson aren't surprised. Issues are easy to reassign either way.

Should I create these 4 issues on the repo as drafted?

---

**User**

create issues only for backend people, do we need to add rudra or kaustubh for that?

---

**Claude**

No need to assign Rudra or Kaustubha. Their database work is a separate tracker row. I'll name them in a short "Depends on" note in each issue, without an @mention, so they aren't notified or assigned. Creating the 3 backend issues now:

No, you don't need to add Rudra or Kaustubha. Their database work is tracked in its own row, so I didn't assign or @mention them. Each issue just has a "Depends on" note naming them, so whoever picks it up knows to coordinate field names with them first.

I created the 3 backend issues, each labeled `enhancement`, due **11/4**, with a checklist of endpoints, edge cases, tests and README updates:

| Issue | Assignee |
|---|---|
| [arushi32588/320-Event-Finder#13](https://github.com/arushi32588/320-Event-Finder/issues/13) Backend: Profile endpoint | Edelson (@EmptyOffice) |
| [arushi32588/320-Event-Finder#14](https://github.com/arushi32588/320-Event-Finder/issues/14) Backend: Organization Verification Request endpoints | Urvi (@Urvi-Gupta06) |
| [arushi32588/320-Event-Finder#15](https://github.com/arushi32588/320-Event-Finder/issues/15) Backend: Admin Dashboard endpoints | You |

GitHub has already notified Edelson and Urvi that they were assigned, so post a quick note in your group chat explaining the split. When each PR is opened, put "Closes #13", "#14" or "#15" in its description so the issue closes automatically on merge.

---

**User**

complete my part of the issue

---

**Claude**

Starting on #15. It's been a few days, so I'll pull the latest code first and see what the team has merged, especially any database changes the admin endpoints depend on.

All the code is written. Running the unit tests and type-check:

All 13 database checks pass on real Postgres, including the rollback case. Now the README, then a production build and real requests against the running server.

The build compiles all 3 routes. The curl loop failed only because of a mistake in my shell script, so I'll redo those requests. I'll also add the new migration to the README's database section.

Your part of [issue #15](https://github.com/arushi32588/320-Event-Finder/issues/15) is built and tested on the branch `backend-admin-dashboard`, covering everything on its checklist. **Nothing is committed or pushed yet.**

## What I built

| Endpoint | What it does |
|---|---|
| `GET /api/admin/verification-requests` | Lists pending requests, oldest first, with organization and applicant details. `?status=approved`, `rejected` or `all` also work. |
| `POST …/:id/approve` | Marks the request and organizer profile approved and makes the user an organizer. |
| `POST …/:id/reject` | Marks both rejected, with an optional `{ reason }`. |

- **Who gets refused:** not logged in gets 401 and non-admins get 403. An unknown id gets 404, and a request that was already reviewed gets 409.
- **Migration** (`supabase/migrations/20261103_admin_verification_review.sql`): adds the columns for Mariia's form fields and for timestamps, plus the admin-only database functions. Approving or rejecting is one all-or-nothing step, and the database checks for an admin too.
- **Docs:** the README now covers the new endpoints and how to make someone an admin.

## How I tested it
- **Unit tests:** all 170 pass, 63 of them new. Type-checking is clean.
- **Database checks:** 13 checks passed running the migration on a real Postgres engine, with Supabase's login stubbed. They include non-admins being blocked, and a failure partway through undoing everything.
- **Build and server:** the production build compiles the new routes, and the running server returns 401 without a login.
- **Not tested on a real Supabase project:** the repo has no keys. Please try one real approve after the migration is run.

## Problems to raise
1. **Security hole, still open:** row-level security is still off. My endpoints and functions check for admins, but anyone with the public key could skip them and edit tables directly, even setting their own `users.role` to `admin`. This is on Rudra and Kaustubha's side, and turning it on affects other people's endpoints, so I left it out. It should be fixed before real users arrive.
2. **Urvi needs to match the column names:** her request endpoint (#14) has to save to `description`, `address`, `website` and `contact_email` on `organizer_verification_requests`, or the dashboard will show blanks.
3. **Overlap with the database team:** they may be adding the same columns. `IF NOT EXISTS` prevents a crash, but they should review the migration.
4. **PR #12 (Next.js patch) still isn't merged:** on `main`, the production build stays blocked until it is. My build passed because my local install already has the patched version.

Should I commit this and open a PR that closes #15?

---

**User**

commit and open a PR

---

**Claude**

The PR is open: [arushi32588/320-Event-Finder#18](https://github.com/arushi32588/320-Event-Finder/pull/18). It's one commit (`feb1bb9`), has no merge conflicts right now, and will close issue #15 when merged. The repo has no automated checks, so nothing ran on GitHub; the tests only ran locally.

The PR description tags Rudra, Kaustubha and Urvi, so GitHub will notify them. It covers the same open items I listed earlier, including the row-level security gap.

**What you still need to do (due 11/4):**
1. **Ask Arushi to merge #18 and #12.** #12 is the Next.js security patch, and the production build on `main` stays blocked until it merges.
2. **Ask Rudra or Kaustubha to review and run the migration in Supabase,** then try one real approve as an admin. That's the one thing I couldn't test.
3. **Tell Urvi the column names** her request endpoint needs to save to: `description`, `address`, `website` and `contact_email`.
4. **Update your tracker row** and link the PR.

Edelson's PR #17 also edits the README's endpoint table, so whichever of the two merges second may need a small conflict fix.

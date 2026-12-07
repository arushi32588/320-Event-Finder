# Sprint 8: Organization Profile backend
_Exported on 12/7/2026 from Claude Code (Claude desktop app, Code tab). Tool calls and their output are left out; secrets, emails, private links and local paths are redacted._

---

**User**

is all the work till sprint 8 done? from my side

---

**User**

is this done?
[screenshot]

---

**Claude**

Checking whether this exists on `main`: first the frontend page, since the task says to start from it, then any backend for it.

No, it isn't done, and nobody has started it. It's due today (12/7).

**What's on GitHub:**
- **No backend for it:** no organization profile endpoint on `main`, and no branch or PR for one.
- **No frontend for it either:** the task says to build against "the corresponding built frontend", but there's no Organization Profile page on `main` and no open PR or branch for one. The only organizer screens are the "Become an Organizer" form (`/organizer/verify`) and a verified badge on the normal Profile page. If Mariia or Adam have built the page, it isn't pushed yet.

**What already exists and can be reused:**
- `GET /api/me/profile` returns the organizer's verification status and organization name.
- `GET /api/me/events` returns the events a user submitted, with their review status.
- The `organizer_profiles` and verification-request tables hold the organization's description, website, address and contact email.

**What's missing:** one endpoint, something like `GET /api/organizer/profile`. For a verified organizer it would return:
- organization info and verification status
- upcoming hosted events and past hosted events
- submitted events, including pending and rejected ones

Everyone else would get a 403. It also needs the tests the row lists: organizer access, non-organizer access, missing organization data, and correct event retrieval. It's a small task, about the size of the profile cleanup.

**Your earlier PRs:** #40 (registration link + QR) and #41 (profile/auth cleanup) are still open with no reviews. Both still merge cleanly into `main`, even after #32 and #42 merged.

Should I build the organization profile endpoint now? Ask Mariia or Adam if they have the page locally. If they do, I'll match its field names; if not, I'll write the response shape in the PR so they can build the page against it.

---

**User**

do this sprint 8 work of mine

---

**Claude**

I'll build it on a new branch from the latest `main`, reusing the existing verification and event code. First, what's already there:

Those two errors come from leftover build files for the other branch, not from this code. Clearing them:

Types check. Now the tests the tracker row lists: organizer access, non-organizer access, missing organization data, and correct event retrieval.

All 21 pass. Mutation checks: weakening each rule should make a test fail.

Every weakened rule was caught. Next I'll confirm on a real Postgres that the database's access rules let an organizer run these queries, and only for their own data:

I built the Sprint 8 Organization Profile backend on a new branch, `backend-organization-profile`. It's not committed or pushed yet.

**What's new:** `GET /api/organizer/profile`, for a logged-in verified organizer.
- **Organization info:** name, description, address, website, contact email, verification status, and the date they were approved.
- **Upcoming hosted events:** soonest first. An event counts as upcoming until it ends, so one happening right now is still listed.
- **Past hosted events:** most recent first.
- **Submitted events:** everything they submitted, with pending, approved or rejected status.

Hosted events also include ones the organizer submitted before being verified. Those were saved without a link to their organization, so they'd otherwise be missing.

**Who can see it:**
- Verified organizers get the data above.
- Anyone else gets a 403 that says why: never applied, still pending, or rejected. That lets the page show the right message.
- Logged-out users get a 401.
- If an organizer was approved without a verification request (set up by hand), the detail fields come back empty instead of failing.

**Testing:**
- 21 new tests cover the four the tracker asks for: organizer access, non-organizer access, missing organization data, and correct event retrieval.
- Backend is at 320 passing, frontend at 218, and the type check is clean.
- I broke the code five ways on purpose, for example letting pending applicants through or listing unpublished events, and the tests caught each one.
- On a local Postgres, the existing access rules already let an organizer read exactly their own data, so this doesn't need a database migration.

**One thing to flag:** the task says to build against the frontend, but no Organization Profile page exists on GitHub yet. I documented the response format in `backend/README.md` so Mariia or Adam can build the page against it. If they already have one locally with different field names, I'll match theirs.

This is due today. Should I commit it and open the PR?

---

**User**

commit and open the PR

---

**Claude**

`main` has two new commits since I branched. Checking what they are before committing:

They're only AI chat-log files, with no code and no Organization Profile page. I'll commit, rebase onto the latest `main` so the PR is current, push, and open the PR:

I committed and pushed the branch and opened the PR: **[#47 Backend: Organization Profile](https://github.com/arushi32588/320-Event-Finder/pull/47)**.

- **Current with `main`:** I rebased it onto the latest `main` first. The two new commits there were only AI chat-log files, so nothing conflicted.
- **Checks:** right before committing, backend tests (320), frontend tests (218), the type check and the frontend build all passed. No GitHub checks have reported on #47 yet; the GitGuardian scan usually appears within a minute.
- **For the frontend team:** the PR description has the response format, and I tagged Mariia and Adam so they can build the page against it, or tell you if their page uses different field names.

All three of your PRs are open and waiting for someone to review and merge them:

| PR | Sprint | Checks |
|---|---|---|
| [#40 Registration/payment link + QR](https://github.com/arushi32588/320-Event-Finder/pull/40) | 7 | passed |
| [#41 Profile + auth cleanup](https://github.com/arushi32588/320-Event-Finder/pull/41) | 6 | passed |
| [#47 Organization Profile](https://github.com/arushi32588/320-Event-Finder/pull/47) | 8 | pending |

The only thing left on your end is the Sprint 5 importer. It's saved locally in the git stash "sprint5 ics importer" and still waiting on a decision with Urvi. Mariia's Imported Events tab still calls two URLs (`/api/admin/imported-events` and `/api/admin/import`) that no merged code provides.

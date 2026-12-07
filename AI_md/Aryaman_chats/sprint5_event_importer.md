# Sprint 5: external event importer
_Exported on 12/7/2026 from Claude Code (Claude desktop app, Code tab). Tool calls and their output are left out; secrets, emails, private links and local paths are redacted._

---

**User**

sprint 5 tasks for me
[screenshot]

---

**Claude**

Your Sprint 5 row is the **backend for messaging, event images, and an external event importer**, shared with Urvi and Edelson and due **11/16**. The task name still says "Profile, Organization Verification Request & Admin Dashboard", which looks like a copy-paste leftover from Sprint 4. The description is what counts.

I'll check what the repo already has for each of the three.

---

**User**

check the work for this sprint now

---

**Claude**

Nobody has pushed any Sprint 5 work yet, for your row or anyone else's. Due dates are 11/15 for the presentation and 11/16 for the code, about a week out.

**Repo status (just fetched):**
- `main` hasn't changed since 11/4. The last commits are the README and UI redesign PRs (#24, #25).
- No new branches or open PRs, nobody has forked the repo, and there are no Sprint 5 issues. The only open issue is #13 (Profile endpoint), and it's stale because PR #17 already merged that work.
- I couldn't check the live Supabase database for schema changes the DB team might have made in the dashboard. That listing only works with the secret key, and our app only has the publishable one. What's in git shows nothing new.

**Your three backend pieces, against what already exists:**

| Task | Already there | Still to build |
|---|---|---|
| **Event chat messages** (create + fetch) | `conversations` and `messages` tables from the original schema. Row-level security is on but no access rules are written yet, so the app can't read or write them. | Access rules (who can read and post in a chat), a `created_at` timestamp on messages so chats can be ordered, and `GET`/`POST /api/events/[id]/messages` |
| **Event images** (upload to Supabase Storage, link to event) | `events.image_url` column, and submitted events already accept an image URL | A Storage bucket plus its upload rules, an upload endpoint (file type and size checks, only the event's owner or an admin can upload), and saving the stored file's address in `image_url` |
| **External event importer** (one approved source, no duplicates) | The `source` column already allows `'scraped'` | Columns for the source's own event ID and link, plus a uniqueness rule on them (that's what blocks duplicates). Then an admin-only import endpoint that converts the source's data into our Event format. |

**What's blocking:** most of the "still to build" column belongs to Kaustubha and Rudra on the Database row (message tables, image paths, external source info). The frontend team (Mariia, Adam) also needs the endpoint shapes before they can build chat, upload and import screens. Agree the schema with the DB team early, or the backend will be stuck until close to the deadline.

**Unresolved:**
- Which external source counts as "approved" for the importer. That needs a team decision (or Arushi's) before anyone writes the importer.
- Your tracker row still has the Sprint 4 task name. Someone should rename it to match its description: messaging, images and the importer.

I can, on your go-ahead:
1. Write a draft migration with the schema above and post it in Slack or open it as a PR, so the DB team can review it instead of starting from scratch.
2. Open GitHub issues for the three backend tasks, assigned to you, Urvi and Edelson. Last sprint's split was one task each.
3. Start building the messaging and image-upload endpoints on a branch.
4. Close the stale issue #13.

---

**User**

check sprint 5 status

---

**Claude**

Since last check, a lot has landed. Let me look at what each piece actually contains.

Two schema PRs disagree with each other. Before writing that up, I'll check what the frontend calls and what's actually in the live database.

The Supabase host doesn't resolve at all (NXDOMAIN), which usually means the free-tier project got paused. Now I'll run the test suites on main and on the two open backend PRs.

Sprint 5 isn't done yet. The due date was 11/16, and two of the three backend tasks are in open PRs. The third, the external event importer, hasn't been started by anyone. All tests pass on `main` and on both open PRs.

| Row | Who | Status |
|---|---|---|
| Database schema | Kaustubha | **Merged** ([#29](https://github.com/arushi32588/320-Event-Finder/pull/29)), with problems (see below) |
| Frontend: chat + photo upload | Adam | **Merged** ([#27](https://github.com/arushi32588/320-Event-Finder/pull/27)), still on mock data |
| Frontend: import UI | Mariia | **Merged** ([#26](https://github.com/arushi32588/320-Event-Finder/pull/26)), still on sample data |
| Backend: event chat | Urvi | **Open, not reviewed** ([#30](https://github.com/arushi32588/320-Event-Finder/pull/30)). Messages are only kept in server memory, so they're lost when the server restarts. |
| Backend: event images | Edelson | **Open, not reviewed** ([#28](https://github.com/arushi32588/320-Event-Finder/pull/28)). Includes cover photo, a gallery of up to 6, the Storage bucket and its upload rules. |
| Backend: external importer | (nobody) | **Not started.** Mariia's tab already calls `GET /api/admin/imported-events` and `POST /api/admin/import`. |

Urvi and Edelson took the first two backend tasks, so the importer is the piece left for you.

**Problems to sort out before merging:**

1. **The live database is unreachable.** `[project-ref].supabase.co` doesn't resolve (NXDOMAIN). That usually means the free-tier project was paused for inactivity, and the whole app is down until it's back. Check the Supabase dashboard and click **Restore project**.
2. **#29 and #28 clash.** #29 adds an `event_images` table with an `image_path` column. #28's migration creates the same table again, with `image_url` and `created_at`. Setting up a database from the repo will fail on #28's migration, and #28's code expects `image_url`. One of them has to change.
3. **#29 edited `schema.sql` instead of adding a migration.** Our existing database only picks up changes from files in `supabase/migrations/`, so it never got these updates. They exist only in a fresh setup.
4. **#29's chat tables don't fit #30's group chat.** #29 makes every conversation one attendee with one organizer for one event. Urvi built one group chat per event, which is why #30 keeps messages in memory. Adam's UI has both group and private chats. The team needs to pick one design and adjust the schema to match.
5. **Duplicate imports aren't blocked.** #29 added `external_source_name` and `external_source_url` to events, but nothing makes the URL unique, so the same event could be imported twice.

On your go-ahead, I can:
1. Build the importer on a branch: an admin-only `POST /api/admin/import` and `GET /api/admin/imported-events` matching Mariia's UI, one source, de-duplicated by source URL, saved as pending events. You or Arushi need to tell me which source is approved.
2. Write one migration that fixes problems 2–5: rename the table column, add the message storage #30 needs, and add the uniqueness rule on source URL. That would let Urvi switch #30 from memory to the database.
3. Review #28 and #30 in detail and leave comments on them.

---

**User**

build the importer

---

**Claude**

I've got what I need. I'm building the importer on a new branch: an iCalendar (.ics) feed parser, the two admin endpoints Mariia's tab calls, a migration for duplicate protection, and tests.

Now the iCalendar reader.

Code type-checks. Now the tests, with a sample feed covering the edge cases (time zones, all-day events, folded lines, cancelled/past events, duplicates, nested reminders).

All 53 pass on the first run. To make sure the tests can actually catch bugs, I'll break the code on purpose and check they fail:

One gap: the test didn't notice when a duplicate in the same feed replaced the first copy. Tightening it:

All migrations apply cleanly. My test stub is just missing Supabase's `auth.role()` function. Adding it:

Duplicate protection and access rules work on a fresh setup. The live database never got #29's changes, so I'll also check the migration against the schema as it was before #29:

The migration works on both the old and new schema. Last step: docs and the env example.

I've built the importer on a new branch, `backend-event-importer`. Nothing is committed or pushed yet. All automated tests pass, but I couldn't try it end to end in the running app because the Supabase project is still unreachable (probably paused).

**How it works:** you set one outside calendar feed in `backend/.env.local`. It's an iCalendar (`.ics`) link, the format most event calendars publish:
```
IMPORT_SOURCE_NAME=Town Events
IMPORT_SOURCE_URL=https://example.org/events.ics
```
When an admin clicks "Import now", upcoming events from the feed are saved as pending, with source `scraped`. Admins publish or hide them with the existing approve/reject buttons. Mariia's Imported Events tab calls exactly these two endpoints and expects these response shapes, so it works without frontend changes and stops showing sample data once this is deployed.

**What's included:**
- **`POST /api/admin/import`** and **`GET /api/admin/imported-events`**, admins only.
- **Duplicate protection:** each event is saved once per source. Running the import again skips events it already has, including ones an admin has since approved or rejected.
- **What gets imported:** past, cancelled and untitled events are skipped. Time zones and all-day events are converted correctly.
- **Errors:** if the feed is down, too large or not a calendar, nothing is saved and the admin sees a clear error. If no source is set up, the endpoint says so.
- **Migration `20261118_event_importer.sql`:** it adds what the importer needs to events, plus a small admin-only table that records each run so the tab can show "Last import". It also adds #29's source columns to the live database, which never got them because #29 only edited `schema.sql`.

**Testing:**
- 59 new tests. Backend is at 272 passing, frontend at 151, and the type check is clean.
- I broke the code on purpose four ways to make sure the tests catch real bugs. One break slipped through at first, so I tightened that test.
- I ran every migration on a local copy of Postgres, against both the current schema and the pre-#29 one. Running the same import twice saved nothing new, an approved event stayed approved, and a non-admin couldn't import or see import runs.

**Limitations (also in the README):**
- The feed has no price, so imported events show as **Free** until edited.
- A repeating event is imported once, at its first date. A series that has already started gets skipped.

**Before this can be demoed:**
1. Restore the Supabase project in its dashboard.
2. Run the new migration in the SQL editor.
3. Pick the approved source and put its `.ics` link in `.env.local`. I can't choose it for you.

Say the word and I'll commit and open the PR.

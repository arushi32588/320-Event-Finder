# View Organization page bug fix
_Exported on 12/15/2026 from Claude Code (Claude desktop app, Code tab). Tool calls and their output are left out, and so are the step-by-step status notes Claude posted while working. Claude's replies are shortened in places. Secrets, emails, private links and local paths are redacted._

---

**User**

Could you investigate a bug where the View Organization page button always just goes to this one random page for "Amherst Jazz Collective"
Not for the actual organizations page

---

**Claude**

I found the cause. The button itself is fine. The page it opens shows hard-coded placeholder data because the backend endpoint it asks for doesn't exist.

**What happens**

1. `Profile.jsx` (line 186) links to `/organizers/${user.id}`, which is the right route.
2. `OrganizationProfile.jsx` (line 38) then fetches `GET /api/organizers/:id`.
3. The backend has no such route. `backend/src/app/api/` has an `organizer/` folder but no `organizers/` folder, so the request returns 404.
4. On a 404, the page deliberately shows `sampleOrganization` (`OrganizationProfile.jsx`, lines 44-46). That's the hard-coded "Amherst Jazz Collective" in `sampleOrganization.js`. The comment there even says the fallback should be removed once the endpoint exists.

So every organization page shows the same placeholder, whichever ID is in the URL.

**What the backend does have**

`GET /api/organizer/profile`. It needs a login and returns only **your own** organization. It doesn't line up with the page in three ways:
- **Response shape:** it returns `{ organization: { name, … }, upcomingEvents, pastEvents, submittedEvents }`, but the page expects `{ organizer: { organizationName, … }, events }`.
- **Visibility:** it's private to the logged-in organizer, but the page is meant to be public, viewable by ID.
- **ID:** the button links with the user's account ID, while `organization.id` in the response is a different number (the organizer profile's own ID).

**Two ways to fix it**

- **A. Add the missing public endpoint (recommended).** Build `GET /api/organizers/:id` on the backend, reusing the logic in `organization-profile.ts` but returning only public data (no `submittedEvents`). Then remove the sample fallback. The page then works for any organization, and other features can link to it too, for example from an event's details.
- **B. Use the existing private endpoint for your own page only.** Have the page call `/api/organizer/profile`, translate its response to what the page expects, and remove the fallback. It's quicker, but you could only ever see your own organization.

Should I go with A, adding a public `GET /api/organizers/:id` endpoint, or B, using the existing private endpoint for your own page only?

---

**User**

A: public endpoint

---

**Claude**

The View Organization Page button now opens your real organization page instead of the "Amherst Jazz Collective" placeholder. All tests pass: 496 backend (including 14 new ones for the endpoint) and 267 frontend. I haven't checked it in the running app, because the new database function only exists once you run the migration below in Supabase.

**Run this before testing it live:** open the Supabase **SQL Editor** and run `supabase/migrations/20261213_public_organizer_profile.sql`, the same way the README describes for the other migrations. Until you do, the organization page will show an error.

**What changed**

- **New public endpoint `GET /api/organizers/:id`** (`backend/src/app/api/organizers/[id]/route.ts`, `backend/src/lib/public-organizer.ts`). It needs no login and returns the organization's details plus its published events, in the shape the page already used. An organization that is pending, rejected or doesn't exist gets a 404, so applicants who weren't approved don't get a public page.
- **New migration.** An organization's description, website, email and address are stored on its verification request, which only the owner and admins can read. The migration adds a database function that exposes just those public fields from the latest approved request. It never exposes the proof document, the rejection reasons or any pending application.
- **Button link fixed** (`Profile.jsx`, line 185). It used your account ID; it now uses your organizer profile ID, which `/api/me/profile` now returns as `organizerProfileId`.
- **Placeholder removed.** I deleted `src/data/sampleOrganization.js` and the fallback that showed it on any 404. A missing organization now shows "Organization not found" instead of someone else's page.

The unrelated untracked `backend/AGENTS.md` is still there; I didn't touch it.

Want me to commit these changes?

---

**User**

can you run the migration for me

---

**Claude**

I ran the migration on your Supabase project (the one `backend/.env` points to), and the database function behaves correctly.

- **Before applying:** I checked that every column the function uses exists in the live tables, and that no function with that name was already there.
- **Applied:** I ran it as a migration named `public_organizer_profile`, with the same SQL as `supabase/migrations/20261213_public_organizer_profile.sql`, and it succeeded.
- **As a logged-out visitor:** all 4 approved organizations come back from the function, each with its details filled in.
- **Privacy:** the 1 organization that isn't approved returns nothing, so its information isn't exposed. I checked only counts, so I didn't read any organization's actual data.

I haven't clicked through the actual site, so the full path from the button to the page in the browser is still untested. Logging in as an approved organizer and clicking **View Organization Page** should now show your own organization.

The code changes are still uncommitted. Want me to commit them?

---

**User**

commit it to a new branch off main

---

**Claude**

I committed the fix as `cab7938` on a new branch, `fix/organization-page-link`, created from `main`.

The commit has 12 files: the backend endpoint, the database migration, the profile field, the button fix, the placeholder removal, and the tests. I left out the untracked `backend/AGENTS.md`, since it isn't part of this fix. Nothing has been pushed yet.

Want me to push the branch and open a pull request against `main`?

---

**Claude**

I pushed `fix/organization-page-link` and opened the pull request against `main` (PR #53), ready for review rather than as a draft. It has the single commit `cab7938`.

The description tells reviewers that anyone using their own Supabase project has to run the new migration, or the organization page will show an error. It also notes that the migration is already on the shared Supabase project, and that the change hasn't been tested end to end in the browser.

---

## Summary

- **Task:** investigate why the View Organization Page button always showed "Amherst Jazz Collective" instead of the real organization.
- **Cause:** the page called `GET /api/organizers/:id`, which didn't exist on the backend. The 404 triggered a hard-coded sample-data fallback. The button also linked with the user's account ID instead of the organizer profile ID.
- **Decision:** chose option A, a new public endpoint, over reusing the private `/api/organizer/profile` endpoint, so any organization's page can be viewed.
- **Fix:** new `GET /api/organizers/:id` endpoint, a migration adding a database function that exposes only approved organizations' public fields, an `organizerProfileId` field on `/api/me/profile`, the corrected button link, and removal of the sample fallback.
- **Database:** migration `20261213_public_organizer_profile.sql` applied to the shared Supabase project.
- **Commit:** `cab7938` on `fix/organization-page-link`, pushed, PR #53 opened against `main`.

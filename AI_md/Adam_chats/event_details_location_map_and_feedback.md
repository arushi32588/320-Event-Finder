# Event Details: location map and feedback
_Exported on 12/7/2026 from Claude Code (Claude desktop app, Code tab). Tool calls and their output are left out, and so are the step-by-step status notes Claude posted while working. Claude's replies are shortened in places. Secrets, emails, private links and local paths are redacted._

---

**User**

My task this week is to build the front end for the "event-location map on Event Details".
Event Details should display a simple location map and allow users to view/submit feedback.
And we should ensure it works with the backend.

---

**Claude**

I'm treating this as **bounded**: Event Details already exists and has a map placeholder. So I'll lay out a short design here and wait for your OK before writing any code, rather than writing a spec.

## What's already done
- **Feedback UI is built.** Mariia's `EventReviews` component (stars, comment list, a submit form for logged-in users) is on `origin/frontend-skeleton`, merged in PR #45. Your local `frontend-skeleton` is 3 commits behind it.
- **Feedback backend is built but not merged.** It's in PR #46 on `event-reviews-backend`: `GET` and `POST /api/events/:id/reviews`, a migration, and tests.
- **The two halves fit together.** The UI sends `{rating, comment}` and expects `{review}` back with a 201, and reads `{reviews}` on load. The backend does exactly that. Until the backend is merged, the UI shows sample reviews whenever the route returns a 404.
- **The map is still a placeholder.** The sidebar shows `Map coming soon`.
- **Events have no coordinates.** The only location data is a text field like "Campus Center Auditorium". There are no latitude/longitude columns.

## Proposed design
1. **Sync first.** Fast-forward your local `frontend-skeleton` to `origin/frontend-skeleton` so I build on top of Mariia's feedback work.
2. **New `EventMap` component** (`src/components/EventMap.jsx` + `.css`) to replace the placeholder:
   - A keyless Google Maps embed built from `event.location`. If the text doesn't already name a town, it adds ", Amherst, MA" so campus venues land in the right place.
   - An "Open in Google Maps" link under the map for directions.
   - If an event has no location, it shows "Location not provided" instead of a blank map.
   - No new npm packages, no API key and no backend changes.
3. **Feedback against the real backend.** Merge `event-reviews-backend` into a local test copy only, run the frontend and backend together, and check loading, submitting, a duplicate submit and the logged-out login prompt. I would not push that merge.
4. **Tests.** `EventMap.test.jsx` for the map address, the town being added, the empty-location case and the directions link, plus a case in `EventDetails.test.jsx` checking that the map replaces the placeholder.

**Trade-off:** the Google embed is the simplest option, but the map can only be as accurate as the address text. Exact pins would mean adding latitude/longitude columns to the backend and a way to look up coordinates. That's backend work, so I'd raise it with the team rather than do it this week.

**Decision:** I'll keep Mariia's sample-review fallback until PR #46 merges, since removing it now would break the feedback section on the current backend.

Does this design look right, so I can start building?

---

**User**

Yes, build it

---

**Claude**

Event Details now shows a location map in the sidebar where the "Map coming soon" placeholder was. All 261 frontend tests pass. Feedback can't work end to end with the real backend yet: the reviews migration hasn't been applied to the team's Supabase.

## The map
- **New component:** `EventMap.jsx` shows a "Location" card with the address, a Google Maps embed and an "Open in Google Maps" button. No API key, no new packages, no backend changes.
- **Area added:** if the location text doesn't name a town, state or ZIP, the search adds ", Amherst, MA".
- **No map:** an event with no location shows "Location not provided." Online events ("Online", "Zoom", …) show the text without a map.
- **Wiring:** `EventDetails.jsx` uses the new card, the old placeholder styles are gone, and the directions button uses the shared button style in `theme.css`.

## Feedback
- One small change to Mariia's `EventReviews.jsx`: when the backend rejects a field, the form now shows the backend's specific message (like "Comment must be 500 characters or fewer.") instead of the general "Please fix the highlighted fields."
- Her sample-review fallback stays in place until PR #46 merges.

## Testing
- **Unit tests:** new `EventMap.test.jsx`, plus two map tests in `EventDetails.test.jsx`. Three new feedback tests use the exact error responses PR #46's backend sends: already left feedback (409), too-long comment (400), and expired login, which correctly swaps the form for a "Log in" prompt.
- **PR #46 backend:** checked out in a scratch copy; its 309 tests pass.
- **In the browser:** ran the frontend against PR #46's backend and the team's Supabase. The map loads for real events, the pin lands on "Amherst Town Common", and the mobile layout fits.

## Two things to know
1. **Feedback is blocked on the database.** With PR #46's backend, loading feedback returns a 500 because its migration (`20261207_event_reviews.sql`) isn't applied to the shared Supabase. The page shows "Feedback could not be loaded right now." I didn't apply it myself, since it's a change to the team's database. Whoever merges PR #46 needs to run it; once they do, the sample fallback can come out.
2. **Some venues don't get a pin.** When Google can't match the text to a specific place, the map shows the general Amherst area with no pin. "Amherst Town Common", "Campus Center, UMass Amherst" and "Student Union, UMass Amherst" got real pins. "Campus Center Auditorium" and "Computer Science Building, Room 150" didn't. Fuller venue names from organizers would help; exact pins would need latitude/longitude columns on the backend.

Nothing is committed yet; the changes are on `frontend-skeleton`.

Should I commit this and open a PR?

---

**User**

Commit the working tree changes with a sensible message.

---

**Claude**

I committed everything on `frontend-skeleton` as `e41fe58`, "Add event location map to Event Details with tests". That's all nine changed files, and the working tree is clean. The commit message also covers the feedback form now showing the backend's field-specific errors, and the new tests. Nothing is pushed yet.

Should I push `frontend-skeleton` and open a PR?

---

**User**

Not now

---

**Claude**

Okay, I'll leave it: the commit is local on `frontend-skeleton` and nothing has been pushed.

Feedback still won't work end to end until the reviews migration in PR #46 is applied to the team's Supabase, so that's worth mentioning to whoever merges it.

---

**User**

Build a .md summary of this AI chat and put it in AI_md/Adam_chats

---

**Claude**

Saved this summary as `AI_md/Adam_chats/event_details_location_map_and_feedback.md`.

---

## Summary

- **Task:** frontend for the event-location map on Event Details, with viewing and submitting feedback, working against the backend.
- **Found:** the feedback UI (Mariia, PR #45) and backend (PR #46) already existed and matched each other. The map was a placeholder, and events only store location as text.
- **Built:** an `EventMap` card using a keyless Google Maps embed plus an "Open in Google Maps" link, with empty and online-event states. The feedback form now shows field-level backend errors.
- **Files:** `src/components/EventMap.jsx`, `EventMap.css`, `EventMap.test.jsx`; changes to `EventDetails.jsx`, `EventDetails.css`, `EventDetails.test.jsx`, `EventReviews.jsx`, `EventReviews.test.jsx`, `theme.css`.
- **Verified:** 261 frontend tests pass; PR #46's 309 backend tests pass; map checked in the browser with real events on desktop and mobile.
- **Commit:** `e41fe58` on `frontend-skeleton`, not pushed.
- **Open items:** apply PR #46's `20261207_event_reviews.sql` migration to the shared Supabase, then remove the sample-review fallback. Consider latitude/longitude on events for exact pins.

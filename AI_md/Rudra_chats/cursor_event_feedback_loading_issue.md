# Event feedback loading issue
_Exported on 14/12/2026 at 0:52:52 GMT-5 from Grok Build (3.34.14)_

---

**User**

Can u pls do one thing - pls can u tell me why I cannot - the feedback is not loading on the events. is it bc there is no feedback or is it just doesnt load on my end

---

**Grok Build**

I'll check how event feedback is loaded in the app and whether empty data vs a client-side load failure is more likely.

Next I’ll inspect the feedback component and the reviews API so we can tell empty data from a real load failure.

Checking whether the reviews backend is wired up and if we can tell whether the DB migration was applied.

Backend is up — I’ll hit a real event’s reviews endpoint next to see whether it’s empty data or a load error.

It’s **not** “no feedback yet,” and it’s **not just your machine**. The reviews API is failing for everyone against the shared DB.

I hit your local backend (Supabase is configured). For real events like `136`, `137`, `147`, etc., this:

`GET /api/events/:id/reviews`

returns **500** with:

`"Could not load feedback. Please try again."`

On Event Details, that maps to:

**“Feedback could not be loaded right now.”**

### What that means

| What you see | Meaning |
|---|---|
| **Feedback could not be loaded right now.** | API/DB error (what you’re hitting) |
| **No feedback yet…** | Load succeeded; list is empty |
| **Showing sample feedback…** | Route returned 404 (fallback) |
| Actual star reviews | Real reviews loaded |

### Why

The reviews backend is in the repo, but the Supabase migration `supabase/migrations/20261207_event_reviews.sql` (creates `event_reviews` + `list_event_reviews` / `add_event_review`) still doesn’t appear to be applied on the team DB. Without that, the RPC fails → 500 → the error message above.

So: **feedback isn’t empty; it can’t load because the DB side isn’t set up yet.** Someone with Supabase access needs to run that migration in the SQL editor (after earlier migrations, in filename order).

---

**User**

So I want u to make a branch and then plan this the wbesite is basically not showing the images of things those are being this ? When I create it shows things but then when i refresh or the event gets listed it is not shown to the user

---

**Grok Build**

I’ll look at how event images are saved and then shown after refresh or on the public listing, so the plan matches the actual break.

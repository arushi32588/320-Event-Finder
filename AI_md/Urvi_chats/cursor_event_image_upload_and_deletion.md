# Event image upload and deletion
_Exported on 12/7/2026 at 15:15:48 EST from Grok Build (3.32.23)_

---

**User**

Stabilize event image upload/storage and external event import. Also implement backend support for withdrawing/deleting an event before moderation is completed. Only allow deletion/withdrawal when the event is still in an allowed pre-approval state and only by the event creator/authorized organizer. Add tests for valid deletion, unauthorized deletion, already-approved events, invalid event IDs, duplicate imports, malformed external data, and image upload edge cases. 

implement these tasks in the current branch backend-event-import-deletion. make sure you do not write any tests or documentation.  give a summary of what you've implemented and what needs support from other teams. if you have questions clarify instead of assuming things. do not touch anything you're unsure about without asking.
---

**Grok Build**

**Need a few decisions before I build**

> **No external import exists yet (only a 'scraped' source enum and external_source_name/url columns). How should import work?**
> - Admin-only POST /api/admin/events/import taking a JSON array of events (Recommended) ✔
> - Backend fetches from a specific feed URL (I'll need the source/format)

> **How should duplicate imports be detected? The schema has no unique key for it.**
> - Same external_source_url (new migration adds a unique index) (Recommended) ✔
> - Same title + start time + location, no migration

> **No image upload exists (only image_url text and an unused event_images table). How should uploads work?**
> - POST multipart to /api/events/image, store in a Supabase Storage bucket 'event-images', return public URL (Recommended)
> - No file upload; just harden image URL validation
>
> Answer: its just not pushed yet i think. check pr #28 and let me know

> **Which events can be withdrawn, and by whom?**
> - Pending (and rejected) events, by creator only; admins excluded (Recommended) ✔
> - Pending only, by creator only

> **Imported events have no creator. Should they be deletable via this endpoint?**
> - No, creator-submitted events only (Recommended) ✔
> - Yes, by admins


**Image upload**
- [PR #28](https://github.com/arushi32588/320-Event-Finder/pull/28), "backend event image upload" by EmptyOffice, is still open and not merged. It adds `event-images.ts`, `event-gallery.ts`, the image routes, two migrations and its own tests.

**Withdrawal**
- `DELETE /api/me/events/:id` is in `event-submissions.ts` and `me/events/[id]/route.ts`.
- It succeeds only for the submitter, only for `user_submission` events, and only while the event is pending or rejected. All of those conditions are in the delete query itself, so an approval landing at the same moment can't be undone.
- It returns 400 for a bad id and 404 if the event doesn't exist or isn't yours. 404 for someone else's event means we don't reveal that it exists. It returns 409 if the event is approved.
- Imported events are not deletable here, and admins are excluded, as you chose.

**Import**
- `POST /api/admin/events/import` is admin only. It takes `{ events: [...] }`, up to 100 at a time, and returns `{ created, duplicates, invalid }`. Each skipped item lists its index.
- Events are validated with the existing submission rules, plus a required `sourceUrl` and an optional `sourceName`.
- Imports are saved as pending, so they still go through moderation. Say so if you'd rather they land approved.
- Duplicates are matched on `sourceUrl`, with the `#fragment` stripped. That covers repeats within a batch, links already in the database, and a race, which the unique index catches.
- One bad item doesn't stop the rest of the batch.


**Migration**
- I added `supabase/migrations/20261121_event_withdraw_and_import.sql`. It has a delete policy for a submitter's own unapproved events and a unique index on `external_source_url`.


**Needs support from other teams**
- **Database owner:** run the new migration. Without it, withdrawal is blocked because no user delete policy exists, and import has no unique index.
- **Frontend:** add a Withdraw button on a user's own pending or rejected events and handle the 409. Also build whatever admin tool sends the import payload.
- **Image upload owner (#28):** merge it, and decide whether withdrawing an event should also remove its stored images. My delete doesn't touch storage, and the existing `event_images` cascade would only remove the rows.
- **Whoever supplies the external data:** confirm the feed can provide a stable `sourceUrl` per event. Without one, the dedupe key doesn't work.

# Event Finder backend

Next.js (App Router) + TypeScript API. It is API-only: every route lives under
`src/app/api`, and data and accounts live in Supabase.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
cd backend
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev
```

The API runs at http://localhost:3000.

## Database setup

Run `../supabase/schema.sql`, then the files in `../supabase/migrations/` in
order, in the Supabase SQL editor. The migration adds the event fields the
pages display (description, end time, price, ages, accessibility,
transportation, image), `users.date_of_birth`, and a trigger that creates the
`public.users` row whenever someone signs up.
To make someone an admin, set their `users.role` to `admin`
in the Supabase table editor.

the migrations work whether or not the newer schema.sql changes were already
run. the two 20261122_event_chat files let conversations be group or direct
chats with one group chat per event. messages stay when their sender is deleted
and have to be 1 to 2000 characters. only chat members can read a chat and
members are the event organizer and anyone going. the app sends and lists
messages through the send_event_message and event_chat_messages and
last_event_chat_messages database functions. gallery photos are saved as
storage paths in event_images.image_path.

## Endpoints

| Method | Path                | Returns                                                     |
| ------ | ------------------- | ----------------------------------------------------------- |
| GET    | `/api/health`       | `{ status, timestamp, supabase }`                           |
| GET    | `/api/events`       | `{ events }` (approved events, soonest first)               |
| GET, DELETE | `/api/events/:id` | GET `{ event }`; DELETE unpublishes an approved event for its organizer or an admin |
| GET, POST | `/api/events/:id/reviews` | `{ reviews }`; POST `{ rating, comment? }` requires login |
| POST   | `/api/auth/signup`  | 201 `{ user, session, needsEmailConfirmation }`; 409 if taken |
| POST   | `/api/auth/login`   | `{ user, session }`; 401 for a wrong email or password      |
| POST   | `/api/auth/refresh` | `{ user, session }` from `{ refreshToken }`; 401 if expired  |
| GET    | `/api/me/profile`   | `{ profile }`; 401 if not logged in                          |
| PATCH  | `/api/me/profile`   | `{ profile }` after updating `{ name }`                      |
| GET    | `/api/me/rsvps`     | `{ events }` the user is going to                            |
| GET, PUT, DELETE | `/api/events/:id/rsvp` | `{ going }`; PUT RSVPs, DELETE cancels      |
| PUT, DELETE | `/api/me/events/:id/image` | `{ imageUrl }`; PUT uploads, DELETE removes the photo |
| GET    | `/api/events/:id/images` | `{ images }` (gallery photos, oldest first)         |
| POST   | `/api/me/events/:id/images` | 201 `{ image }`; 409 if the event has 6 photos   |
| DELETE | `/api/me/events/:id/images/:imageId` | 204 after removing the photo            |
| PUT, DELETE | `/api/me/events/:id/registration-link` | `{ registrationUrl }`; submitter only |
| GET    | `/api/events/:id/registration-qr` | SVG QR code of the registration link        |
| GET    | `/api/organizer/profile` | `{ organization, upcomingEvents, pastEvents, submittedEvents }`; verified organizers only (403 with `verificationStatus` otherwise) |
| GET    | `/api/admin/verification-requests` | `{ requests }`; admins only                  |
| POST   | `/api/admin/verification-requests/:id/approve` | `{ request }`; admins only       |
| POST   | `/api/admin/verification-requests/:id/reject`  | `{ request }`; admins only       |
| GET    | `/api/admin/events` | `{ events }` waiting for review; admins only                 |
| POST   | `/api/admin/events/:id/approve` | `{ event }`; admins only                         |
| POST   | `/api/admin/events/:id/reject`  | `{ event }`; admins only                         |
| GET    | `/api/admin/events/import` | `{ events }` imported events; admins only |
| POST   | `/api/admin/events/import` | Fetches upcoming UMass Amherst events and returns `{ created, duplicates, invalid, sourceName, scanned }`; admins only |
| POST   | `/api/reports` | Submit a report about an event: `{ eventId, category, details? }` (category: spam, inappropriate, misinformation, other); `201 { report }` |
| GET    | `/api/admin/user-reports` | `{ reports }` with event and reporter; `?status=pending` (default), `resolved`, `dismissed`, `all`; admins only |
| POST   | `/api/admin/user-reports/:id/resolve` | `{ report }`; admins only (409 if already reviewed) |
| POST   | `/api/admin/user-reports/:id/dismiss` | `{ report }`; admins only (409 if already reviewed) |
| GET    | `/api/admin/users`  | `{ users }` newest first; admins only               |
| GET    | `/api/me/conversations` | `{ conversations }` for events you organize or RSVPed going to |
| GET    | `/api/conversations/:id` | `{ conversation, messages }` oldest first; 404 if not a member |
| POST   | `/api/conversations/:id/messages` | `{ body }` (1–2000 chars) → 201 `{ message }` |
| POST   | `/api/events/:id/conversations` | `{ kind: "group" }` → `{ conversation }`; 403 if not going/organizer |

`/api/events` query parameters (Home page):

- `q`: text search over title and description (max 100 characters)
- `filter`: `today`, `week`, `free`, `accessible`. Repeat it or comma-separate
  it (`?filter=free&filter=week` or `?filter=free,week`); every filter given
  must match. "Today" is the current day in Amherst (America/New_York);
  "week" is the next 7 days.

Each event has the fields the frontend renders: `id`, `title`, `description`,
`location`, `latitude`, `longitude`, `startsAt`, `endsAt`, `organizer`, `verified`, `price` (`'Free'`
or e.g. `'$12.50'`), `ages`, `accessibility`, `transportation`, `imageUrl`.
`latitude` and `longitude` are both numbers or both null. A missing or invalid
pair is returned as null so Event Details can show the address without a map.
Run `../supabase/migrations/20261208_event_map_location.sql` before using the columns.

Signup body: `{ name, email, dateOfBirth, password, confirmPassword,
acceptedTerms }`. `dateOfBirth` is `MM / DD / YYYY` (as typed in the form) or
`YYYY-MM-DD`; passwords are 8-72 characters. Login body: `{ email, password }`.
Invalid input returns 400 `{ error, fields }`, with one message per field.

The profile has `id`, `email`, `name`, `dateOfBirth`, `role`,
`organizerStatus` (`none`, `pending`, `approved` or `rejected`) and
`organizationName`. Send the login token as `Authorization: Bearer <token>`.
If the user's `users` row is missing, the profile falls back to the name and
date of birth given at signup.

- Every logged-in endpoint returns 401 `{ error: 'Please log in to continue.' }`
  for a missing, malformed, expired or forged token, and 500 (not 401) if
  Supabase Auth itself is down, so the frontend doesn't log people out.
- `PATCH /api/me/profile` only accepts `name` (1-255 characters, no line
  breaks). Any other field, like `role` or `email`, is a 400 naming it. 404 if
  the user's `users` row is missing, instead of a 200 that saved nothing.
- `POST /api/auth/refresh` returns 401 only when the refresh token is refused.
  If Supabase Auth is unreachable it returns 503, and the frontend keeps the
  login so a later request can renew it.

### Organization verification request

Both endpoints need `Authorization: Bearer <access token>`; without a valid
login they return 401. They call the `submit_verification_request` and
`get_my_verification_request` database functions, so run
every file in `../supabase/migrations/` first.

`POST /api/organizer/verification-request` submits an application. Body:

| Field              | Required | Notes                                  |
| ------------------ | -------- | -------------------------------------- |
| `organizationName` | yes      | up to 255 characters                   |
| `description`      | yes      | up to 5000 characters                  |
| `address`          | no       | up to 255 characters                   |
| `website`          | no       | a web address, up to 2048; `https://` is added if missing |
| `contactEmail`     | yes      | a valid email, up to 255 characters    |
| `documentUrl`      | no       | a web address, up to 2048              |

It creates or updates the user's organizer profile (status `pending`) and adds
a pending request, all in one transaction.

- 201 `{ request }` on success.
- 400 `{ error, fields }` with one message per invalid field.
- 409 `{ error }` if the user already has a pending request or is already approved.
- 500 if the database fails.

`GET /api/organizer/verification-request` returns `{ request }` for the user's
latest request, or `{ request: null }` if they never applied. A request is
`{ id, organizationName, description, address, website, contactEmail,
documentUrl, status, rejectionReason, submittedAt, reviewedAt }`, where
`status` is `pending`, `approved` or `rejected`.

### Organization Profile

`GET /api/organizer/profile` is the verified organizer's view of their own
organization. It returns:

```json
{
  "organization": {
    "id": "12", "name": "Hack Club", "description": "...", "address": "...",
    "website": "https://...", "contactEmail": "...",
    "verificationStatus": "approved", "verifiedAt": "2026-11-03T15:00:00Z"
  },
  "upcomingEvents": [],
  "pastEvents": [],
  "submittedEvents": []
}
```

- `upcomingEvents` and `pastEvents` are the organization's published events
  (linked to its organizer profile, or submitted by this user before they were
  verified), in the same shape as `/api/events`. An event moves to past once it
  ends, or once it starts if it has no end time. Upcoming is soonest first,
  past is most recent first, and undated events stay at the end of upcoming.
- `submittedEvents` is everything the user submitted, with `status`
  (`pending`, `approved` or `rejected`), like `/api/me/events`.
- Organization details come from the approved verification request. If there
  isn't one (an organizer set up by hand), those fields are `null`.
- 401 if not logged in. 403 `{ error, verificationStatus }` for anyone who
  isn't a verified organizer, with `verificationStatus` `none` (never applied),
  `pending` or `rejected`, so the page can say which.

### Admin Dashboard

The admin endpoints (Admin Dashboard) need `Authorization: Bearer <token>` from
a user whose `users.role` is `admin`: 401 if not logged in, 403 otherwise.

- The list takes `?status=pending` (the default), `approved`, `rejected` or
  `all`, oldest first. Each request has `id`, `organizationName`, `description`,
  `address`, `website`, `contactEmail`, `documentUrl`, `status`,
  `rejectionReason`, `submittedAt`, `reviewedAt` and
  `applicant: { id, name, email }`.
- Approve marks the request and organizer profile approved and makes the user an
  organizer. Reject marks both rejected and takes an optional `{ reason }` body.
  Both return `{ request: { id, status, rejectionReason, reviewedAt } }`, with
  404 for an unknown id and 409 if the request was already reviewed. Each review
  runs as one database function, so it fully happens or doesn't happen at all.

### Withdrawing and importing events

`DELETE /api/me/events/:id` permanently deletes an event you submitted, including
an approved event. It returns `{ withdrawn: true }`, 400 for a bad id, and 404 if
it isn't yours or doesn't exist. Related records are removed by database
cascades.

`DELETE /api/events/:id` unpublishes an approved event without deleting it or
its reports, RSVPs, reviews, saves, or chats. Admins can unpublish any approved
event; organizers can unpublish only their own. Unpublished events disappear
from public listings and event pages but remain visible in admin reports.

`POST /api/admin/events/import` (admins only) fetches upcoming events from the
public UMass Amherst Localist API for the next 365 days. It paginates through
the public calendar, imports each upcoming event instance as a separate
pending event, and skips private, cancelled, past, and duplicate instances.
Event instances are deduplicated by their Localist event URL plus instance ID.
The source provides free status and ticket-cost text. An event is marked Free
only when Localist explicitly marks it free or its ticket-cost text says it is
free; missing or unparseable costs are reported as invalid rather than guessed.
API responses are limited to 5 MB per page and 25 pages per run; requests are
made sequentially with a 25-second timeout.
The response is `{ created, duplicates, invalid, sourceName, scanned }`.
`GET /api/admin/events/import` lists imported events and their source and
review status. This importer currently covers UMass Amherst; other Five
College sources are not yet integrated. These endpoints need
`../supabase/migrations/20261121_event_withdraw_and_import.sql`.
the users list takes ?role=attendee, organizer, admin or all and returns each
users id, name, email, role, organizerStatus and joinedAt, newest first. an
unknown role returns 400. it reads the join date through the list_admin_users
database function so run ../supabase/migrations/20261130_admin_users.sql first.

### Event feedback and reports

`GET /api/events/:id/reviews` lists feedback for a published event. A logged-in
user can `POST` `{ rating, comment? }` to the same path; each user can leave one
1–5-star review per event, with an optional comment up to 500 characters. Run
`../supabase/migrations/20261207_event_reviews.sql` to enable it.

Event reports are separate from feedback. Logged-in visitors submit a report
with `POST /api/reports`; admins review it through
`GET /api/admin/user-reports` and the `resolve` or `dismiss` endpoints. Run
`../supabase/migrations/20261130_event_reports.sql` for the report table and
database functions.

### Event photos

`PUT /api/me/events/:id/image` takes a multipart form with the photo in the
`image` field. It must be a JPEG, PNG or WebP image of 5 MB or less. The photo
goes into the `event-images` storage bucket and its link is saved as the
event's `imageUrl`, replacing and deleting any earlier photo. `DELETE` clears
it and returns `{ imageUrl: null }`. Both need `Authorization: Bearer <token>`:
400 for a bad file, 401 if not logged in, 403 if you didn't submit the event,
404 if it doesn't exist. Run `../supabase/migrations/20261115_event_images.sql`
first to create the bucket.

Besides the cover photo, an event can have up to 6 gallery photos. `POST
/api/me/events/:id/images` takes the same `image` upload and returns
`{ image: { id, url } }`, with 409 once the event has 6. `DELETE
/api/me/events/:id/images/:imageId` removes one. Both follow the same rules as
the cover photo. `GET /api/events/:id/images` lists them as `{ images }` for
anyone who can see the event. Run
`../supabase/migrations/20261116_event_image_gallery.sql` after the bucket
migration.

### Registration and payment links

Organizers can attach a link where people register or pay (Eventbrite, a
Google Form, a payment page). Event Finder only stores and shows the link, with
a QR code; it never handles payments. Run
`../supabase/migrations/20261130_event_registration_link.sql` first.

- Every event has `registrationUrl`: the organizer's link, or for an imported
  event its page at the original source, or `null`.
- `POST /api/me/events` takes an optional `registrationUrl`.
- `PUT /api/me/events/:id/registration-link` with `{ url }` sets or replaces it
  (a blank `url` removes it); `DELETE` removes it. Both return
  `{ registrationUrl }`: 401 if not logged in, 403 if you didn't submit the
  event, 404 if it doesn't exist.
- Links must be `http://` or `https://`, at most 2048 characters, and can't
  contain a username or password. Anything else is a 400 with
  `fields.registrationUrl`. The database rejects non-web links as well.
- `GET /api/events/:id/registration-qr` returns the QR code as an SVG
  (`image/svg+xml`), the same one the event page shows, for flyers or slides.
  404 if the event isn't published or has no link.

Without Supabase configured, the event endpoints serve the placeholder data in
`src/data/sample-events.ts` and the auth endpoints return 503.

### Event group chat

One group chat per approved event; the conversation id is the event id. Members
are the event's organizer and anyone whose RSVP is `going`. Login is required
(`401` without a bearer token). Non-members get `404` on read/send so chats
stay private; opening a chat without membership returns
`403` with `"RSVP to join the group chat."`.

| Method | Path | Notes |
| ------ | ---- | ----- |
| `GET` | `/api/me/conversations` | Chats for events you organize or RSVPed to, newest activity first |
| `GET` | `/api/conversations/:id` | `{ conversation, messages }` with messages oldest first |
| `POST` | `/api/conversations/:id/messages` | Body `{ body }`; empty or over 2000 chars → `400` with `fields.body` |
| `POST` | `/api/events/:id/conversations` | Body `{ kind: "group" }` only; other kinds → `400` |

Messages are stored via `send_event_message`, `event_chat_messages`, and
`last_event_chat_messages`. Run
`../supabase/migrations/20261201_event_group_chat.sql` after the RSVP and
organizer-profile migrations. Tests live in `tests/messages.test.ts`.

## Tests

```sh
npm test
```

Tests live in `tests/` and use Vitest. They replace the Supabase client with
a fake (`tests/helpers/fake-supabase.ts`), so they never touch a real database.

## Using it from the frontend

The Vite dev server proxies `/api/*` to port 3000, so with both servers
running the React app can call `fetch('/api/events')` directly.

## Structure

```text
src/
  app/api/health/route.ts       Health check
  app/api/events/route.ts       Event list + search
  app/api/events/[id]/route.ts  Single event
  app/api/auth/signup/route.ts  Create account
  app/api/auth/login/route.ts   Log in
  app/api/me/profile/route.ts   Profile page
  app/api/me/events/[id]/image/route.ts  Event photo upload and removal
  app/api/me/events/[id]/images/...      Gallery photo upload and removal
  app/api/events/[id]/images/route.ts    Gallery photo list
  app/api/me/events/[id]/registration-link/route.ts  Set or remove the registration link
  app/api/events/[id]/registration-qr/route.ts       Registration link QR code
  data/sample-events.ts         Placeholder events (used until Supabase is configured)
  app/api/admin/...             Admin Dashboard: list, approve, reject
  lib/events.ts                 Event type, filters, Supabase queries
  lib/auth.ts                   Signup/login validation and error handling
  lib/admin.ts                  Admin check, reviewing requests and events
  lib/rsvps.ts                  RSVPs
  lib/messages.ts               Event group chat
  lib/messages-store.ts         Chat RPCs (send / list / last message)
  lib/supabase.ts               Supabase clients (null until configured)
  lib/profile.ts                Profile info and organizer status
  lib/event-images.ts           Event photo checks and storage
  lib/registration-link.ts      Registration link checks and QR codes
  lib/event-gallery.ts          Gallery photos, up to 6 per event
tests/                          Vitest tests
```

## Event chat 

Group chat only: one chat per event, conversation id = event id. Members are
the event's organizer and anyone who RSVPed "going". Needs a login.

| Endpoint | Notes |
| --- | --- |
| `GET /api/me/conversations` | `{ conversations }` for events you organize or RSVPed to |
| `GET /api/conversations/:id` | `{ conversation, messages }`, oldest first; 404 if not a member |
| `POST /api/conversations/:id/messages` | `{ body }` (1-2000 chars) -> 201 `{ message }` |
| `POST /api/events/:id/conversations` | `{ kind: "group" }` -> `{ conversation }`; 403 if not going |

messages are saved in supabase through the send_event_message and
event_chat_messages and last_event_chat_messages database functions so run
../supabase/migrations/20261122_event_chat.sql and
20261122_event_chat_access.sql first. tests for the chat routes are in
tests/messaging.test.ts.

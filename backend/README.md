# Event Finder Backend

The backend is built using Next.js and TypeScript. It uses Supabase for the database, authentication, and image storage.

## 1. Getting Started

Follow the setup instructions in the [main README](../README.md) to install dependencies, configure Supabase, and run the application.

The backend runs at `http://localhost:3000`.

## 2. API Endpoints

### General

| Method | Endpoint      | Description          |
| ------ | ------------- | -------------------- |
| GET    | `/api/health` | Check backend status |

### Authentication and User Profile

| Method | Endpoint            | Description               |
| ------ | ------------------- | ------------------------- |
| POST   | `/api/auth/signup`  | Create an account         |
| POST   | `/api/auth/login`   | Log in                    |
| POST   | `/api/auth/refresh` | Refresh the login session |
| GET    | `/api/me/profile`   | Get user profile          |
| PATCH  | `/api/me/profile`   | Update user name          |

### Events

| Method | Endpoint             | Description              |
| ------ | -------------------- | ------------------------ |
| GET    | `/api/events`        | Get approved events      |
| GET    | `/api/events/:id`    | Get event details        |
| POST   | `/api/me/events`     | Submit an event          |
| GET    | `/api/me/events`     | Get submitted events     |
| DELETE | `/api/me/events/:id` | Delete a submitted event |
| DELETE | `/api/events/:id`    | Unpublish an event       |

The event listing supports the following search and filter options:

- `q`: Search by event title or description.
- `today`: Events happening today.
- `week`: Events happening in the next seven days.
- `free`: Free events.
- `accessible`: Accessible events.

Multiple filters can be used together.

Example:

```text
/api/events?q=music&filter=free,week
```

### RSVPs

| Method | Endpoint               | Description                      |
| ------ | ---------------------- | -------------------------------- |
| GET    | `/api/me/rsvps`        | Get events the user is attending |
| GET    | `/api/events/:id/rsvp` | Check RSVP status                |
| PUT    | `/api/events/:id/rsvp` | RSVP to an event                 |
| DELETE | `/api/events/:id/rsvp` | Cancel an RSVP                   |

### Event Images

| Method | Endpoint                             | Description            |
| ------ | ------------------------------------ | ---------------------- |
| PUT    | `/api/me/events/:id/image`           | Upload a cover image   |
| DELETE | `/api/me/events/:id/image`           | Remove a cover image   |
| GET    | `/api/events/:id/images`             | Get gallery images     |
| POST   | `/api/me/events/:id/images`          | Add a gallery image    |
| DELETE | `/api/me/events/:id/images/:imageId` | Remove a gallery image |

Images are stored using Supabase Storage.

- Supported formats: JPEG, PNG, and WebP.
- Maximum image size: 5 MB.
- Maximum gallery images: 6 per event.
- Only the user who submitted the event can manage its images.

### Registration Links

| Method | Endpoint                               | Description                       |
| ------ | -------------------------------------- | --------------------------------- |
| PUT    | `/api/me/events/:id/registration-link` | Add or update a registration link |
| DELETE | `/api/me/events/:id/registration-link` | Remove a registration link        |
| GET    | `/api/events/:id/registration-qr`      | Get the registration QR code      |

Organizers can add external registration or payment links to their events. Event Finder generates a QR code for these links but does not process payments.

### Organizer Verification

| Method | Endpoint                              | Description                         |
| ------ | ------------------------------------- | ----------------------------------- |
| POST   | `/api/organizer/verification-request` | Submit a verification request       |
| GET    | `/api/organizer/verification-request` | Check verification status           |
| GET    | `/api/organizer/profile`              | Get organization details and events |

Users can apply to become verified organizers by providing their organization details.

Required information:

- Organization name
- Description
- Contact email

Optional information:

- Address
- Website
- Supporting document URL

An admin can approve or reject the request. Only verified organizers can access the organization profile.

### Admin Dashboard

| Method | Endpoint                                       | Description                      |
| ------ | ---------------------------------------------- | -------------------------------- |
| GET    | `/api/admin/users`                             | Get all users                    |
| GET    | `/api/admin/events`                            | Get events waiting for approval  |
| POST   | `/api/admin/events/:id/approve`                | Approve an event                 |
| POST   | `/api/admin/events/:id/reject`                 | Reject an event                  |
| GET    | `/api/admin/verification-requests`             | Get verification requests        |
| POST   | `/api/admin/verification-requests/:id/approve` | Approve an organizer             |
| POST   | `/api/admin/verification-requests/:id/reject`  | Reject an organizer              |
| GET    | `/api/admin/events/import`                     | Get imported events              |
| POST   | `/api/admin/events/import`                     | Import events from UMass Amherst |

All admin endpoints require an admin account.

### Event Reviews and Reports

| Method | Endpoint                              | Description         |
| ------ | ------------------------------------- | ------------------- |
| GET    | `/api/events/:id/reviews`             | Get event reviews   |
| POST   | `/api/events/:id/reviews`             | Submit a review     |
| POST   | `/api/reports`                        | Report an event     |
| GET    | `/api/admin/user-reports`             | Get reported events |
| POST   | `/api/admin/user-reports/:id/resolve` | Resolve a report    |
| POST   | `/api/admin/user-reports/:id/dismiss` | Dismiss a report    |

Users can leave one review per event, with a rating between 1 and 5 and an optional comment of up to 500 characters.

Users can also report events for spam, inappropriate content, misinformation, or other reasons. Admins can review and resolve these reports.

### Event Group Chat

| Method | Endpoint                          | Description                  |
| ------ | --------------------------------- | ---------------------------- |
| GET    | `/api/me/conversations`           | Get the user's conversations |
| GET    | `/api/conversations/:id`          | Get conversation messages    |
| POST   | `/api/conversations/:id/messages` | Send a message               |
| POST   | `/api/events/:id/conversations`   | Open an event group chat     |

Each approved event has one group chat. Only the event organizer and users who have RSVPed as going can access it.

Messages must contain between 1 and 2000 characters.

## 4. Authentication and Security

The backend uses Supabase Authentication to manage user accounts and login sessions.

Endpoints that require login must include the access token in the request header:

```text
Authorization: Bearer <access-token>
```

The database uses Row Level Security (RLS) to control which data users can access or modify.

There are three user roles:

- **Attendee:** Browse events, RSVP, submit events, and leave reviews.
- **Organizer:** Access the verified organization profile and manage their events.
- **Admin:** Manage event approvals, organizer verification, and reports.

Common API status codes:

| Status | Meaning                                  |
| ------ | ---------------------------------------- |
| 200    | Request successful                       |
| 201    | Resource created                         |
| 204    | Request successful with no response body |
| 400    | Invalid input                            |
| 401    | User is not logged in                    |
| 403    | User does not have permission            |
| 404    | Resource not found                       |
| 409    | Request conflicts with existing data     |
| 500    | Server error                             |
| 503    | Service unavailable                      |

## 5. Event Importing

Admins can import upcoming events from the UMass Amherst public calendar using the Localist API.

The importer:

- Fetches upcoming events for the next 365 days.
- Skips past, private, and cancelled events.
- Checks for duplicate events.
- Skips events with invalid pricing information.
- Adds imported events to the approval queue.

Currently, only the UMass Amherst calendar is supported.

## 6. Event Removal

There are two ways to remove an event:

- **Withdraw:** Permanently deletes an event submitted by the user, along with its related data.
- **Unpublish:** Removes an event from public listings without deleting its related data.

Admins can unpublish any approved event. Organizers can only unpublish their own events.

## 7. Running Tests

From the backend folder, run:

```bash
npm test
```

To check for TypeScript errors:

```bash
npm run typecheck
```

The tests use Vitest and a fake Supabase client. A real database connection is not required.

All tests are located in the `tests/` folder.

## 8. Connecting to the Frontend

The React frontend uses Vite to forward API requests to the backend running on port 3000.

For example, the frontend can fetch events using:

```javascript
fetch('/api/events')
```

Both the frontend and backend must be running at the same time.

If Supabase is not configured, the backend returns sample events. Authentication and features that require saving data will not work.

## 9. Project Structure

```text
backend/
├── src/
│   ├── app/
│   │   └── api/             # API endpoints
│   ├── data/
│   │   └── sample-events.ts # Sample event data
│   └── lib/
│       ├── supabase.ts      # Database connection
│       ├── auth.ts          # Authentication
│       ├── events.ts        # Event management
│       ├── admin.ts         # Admin operations
│       ├── profile.ts       # User profiles
│       ├── rsvps.ts         # RSVP management
│       ├── messages.ts      # Group chat
│       ├── messages-store.ts
│       ├── event-images.ts  # Cover images
│       ├── event-gallery.ts # Gallery images
│       └── registration-link.ts
├── tests/                   # Backend tests
├── .env.example             # Environment template
└── package.json
```

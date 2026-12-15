# Event Finder

![Event Finder homepage, with a "Find your next good time" headline, filters, and a grid of upcoming event cards](docs/images/homepage.png)

Event Finder is a web app that helps users find local events. Users can browse events, filter events, create accounts, and submit new events. Admins can review and approve the events.

## Tech Stack

- Frontend: React
- Backend: Next.js
- Database and Authentication: Supabase

## Requirements

- **Node.js 20.19 or newer** (or 22.12 or newer). [node.js](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
  - Use node --version to check your version.
- **npm** (this usually comes with Node.js).
- A free **Supabase** account at [supabase.com](https://supabase.com), for the database and user accounts.

## 1. Installation

Clone the repository and open the project folder:

```bash
git clone https://github.com/arushi32588/320-Event-Finder.git
cd 320-Event-Finder
```

Install the frontend and then the backend dependecies:

```bash
npm install
```

```bash
npm --prefix backend install
```

## 2. Setting up the database

1. Go to the  [Supabase dashboard](https://supabase.com/dashboard)
2. Create a New Organisation and then, create a new project.
3. Open the **SQL Editor**
4. Copy the contents of [`supabase/setup.sql`](supabase/setup.sql), paste it in, and click **Run** once.
5. If Supabase asks whether to enable row-level security, turn it **on**.
6. Go to **Authentication → Sign In / Providers**, disable **Confirm email** off for local testing and then click **Save changes**.

NOTE: The `setup.sql` file contains everything needed to set up the database. You do not need to run the individual migration files.

## 3. Environment Setup

From your Supabase project settings, copy the Project URL and the publishable (anon) key.

Run the following command from the project folder:

```bash
cp backend/.env.example backend/.env.local
```

Open `backend/.env.local` and add your Supabase details:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-publishable-key
```

Make sure to use the publishable key and not the service role or secret key.

## 4. Running the Application

Open two terminals in the project folder. (320-Event-Finder)

**Terminal 1: Backend**

```bash
cd backend && npm run dev
```

The backend runs on -  http://localhost:3000. 

You can check the backend connection by opening -  http://localhost:3000/api/health

**Terminal 2: Frontend**

```bash
npm run dev
```

Open **http://localhost:5173** in your browser to use the application.

NOTE - Keep both the terminals open while using teh application.

## 5. Testing the Application

### Creating Accounts

Create two accounts using the sign-up page. One will be used as a regular user and the other as an admin.

### Creating an Admin

Open the Supabase SQL Editor and run:

```sql
UPDATE public.users
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';
```

Replace the email with the email address of your admin account. Log out and log back in to access the admin dashboard.

### Adding Events

The database is initially empty. To add events:

1. Log in as a regular user.
2. Go to Submit Event and fill in the event details.
3. Then, Log in using the admin account.
4. Go to Admin → Event Approvals and approve the event.

The approved event should now appear on the homepage.

## 6. Running Tests

Run the following commands from the main project folder. (from `320-Event-Finder`):

**Frontend tests**

```bash
npx vitest run
```

**Backend tests:**

```bash
npm --prefix backend test
```

**Backend type checking:**

```bash
npm --prefix backend run typecheck
```

These tests do not need a supabase connection.

### Database Tests (Optional)

Create a `supabase/.env` file containing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

```bash
npm --prefix supabase install
npm run test:schema
```

It is recommended to use a separate Supabase test project for these tests.

## 7. Troubleshooting

- Without Supabase Credentials, the application will display sample events but users cannot create an account or save any kind of data.
- If your Supabase project is paused, restore it from the Supabase dashboard.
- If the database setup fails, make sure and check whether `supabase/setup.sql` ran successfully.
- If port 3000 is already in use, start the backend with `npx next dev --port 3001` and the frontend with `API_PROXY_TARGET=http://localhost:3001 npm run dev`.

## 8. Current Limitations

- The app is built around Amherst / UMass events. Location is fixed in the UI, and there is no map-based search or other cities.
- The Organization page, Imported Events tab, and Reports tab currently display sample data.

## API Documentation

The backend API documentation can be found in `backend/README.md`.

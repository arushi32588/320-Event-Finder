# Event Finder

![Event Finder homepage, with a "Find your next good time" headline, filters, and a grid of upcoming event cards](docs/images/homepage.png)

Event Finder is a web app for finding local events. It has a React frontend (repository root), a Next.js API backend (`backend/`), and a Supabase database (`supabase/`). This guide gets it running on your computer so you can assess it.

## Requirements

- **Node.js 20.19 or newer** (or 22.12 or newer). Check with `node --version`.
- **npm** (comes with Node.js).
- A free **Supabase** account at [supabase.com](https://supabase.com), for the database and user accounts.

## 1. Install

```bash
git clone https://github.com/arushi32588/320-Event-Finder.git
```

```bash
cd 320-Event-Finder
```

Install the frontend, then the backend:

```bash
npm install
```

```bash
npm --prefix backend install
```

If `npm install` fails with an error mentioning `edgesOut` (a known npm 10.9 bug), run `npx -y npm@11 install` in that folder instead.

## 2. Set up the database

1. In the Supabase dashboard, click **New project** and wait for it to be ready.
2. Open **SQL Editor**. Paste the contents of [`supabase/setup.sql`](supabase/setup.sql) and click **Run** once. It includes `schema.sql` followed by every migration in filename order (oldest first). To rebuild this bundle after changing the schema or migrations, run `npm --prefix supabase run build:setup-sql`.
3. Go to **Authentication → Sign In / Providers**, switch **Confirm email** off, and click **Save changes**. Otherwise new accounts must confirm by email, and Supabase's built-in email only sends about 2 emails per hour.

## 3. Configure the backend

1. In the Supabase dashboard, copy:
   - the **Project URL**: **Project Settings → Data API**
   - the **publishable key** (starts with `sb_publishable_`): **Project Settings → API Keys**. On older dashboards both are under **Project Settings → API**, and the key is called `anon` `public`.
2. Create the backend's settings file:

   ```bash
   cp backend/.env.example backend/.env.local
   ```

3. Put the two values in `backend/.env.local`:

   ```text
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_ANON_KEY=sb_publishable_your-key
   ```

**Use only the publishable (anon) key.** Never use the secret or `service_role` key here, because it bypasses the database's access rules.

## 4. Run

The app needs **two terminals running at the same time**.

**Terminal 1: backend** (from `320-Event-Finder`):

```bash
cd backend && npm run dev
```

It runs on http://localhost:3000. Open http://localhost:3000/api/health to check: it should show `"supabase":"configured"`.

**Terminal 2: frontend** (from `320-Event-Finder`):

```bash
npm run dev
```

Open **http://localhost:5173** in your browser. The frontend forwards all `/api` requests to the backend.

If port 3000 is already in use, start the backend with `npx next dev --port 3001` (in `backend/`), and the frontend with `API_PROXY_TARGET=http://localhost:3001 npm run dev`.

## 5. Create accounts and content to assess

1. **Sign up** in the app (**Log in → Create account**). Create two accounts: one to use as a regular user, and one to make an admin.
2. **Make one account an admin**: in the Supabase **SQL Editor**, run this with that account's email, then log out and back in. An **Admin** link appears in the top bar.

   ```sql
   UPDATE public.users SET role = 'admin' WHERE email = 'admin-account@yourmail.com';
   ```

3. **Add events.** A new database has none. Either:
   - submit an event as the regular user (**Submit Event**), then approve it as the admin (**Admin → Event Approvals → Approve**), or
   - run this in the SQL Editor for three sample events:

   ```sql
   INSERT INTO public.events
     (title, description, location, start_time, end_time, price_cents, ages, accessibility, transportation, source, approval_status)
   VALUES
     ('Community Movie Night', 'Bring a blanket for a family-friendly film outdoors.', 'Town Common',
      now() + interval '3 days', now() + interval '3 days 2 hours', 0, 'All ages', 'Wheelchair accessible', 'Bus / Walk / Parking', 'admin', 'approved'),
     ('Jazz Evening', 'Local trio playing standards and originals.', 'The Drake',
      now() + interval '6 days', now() + interval '6 days 3 hours', 1500, '21+', NULL, 'Walk / Parking', 'admin', 'approved'),
     ('Winter Craft Workshop', 'Make ornaments and cards. All supplies included.', 'Public Library',
      now() + interval '10 days', now() + interval '10 days 2 hours', 1000, 'All ages', 'Wheelchair accessible', 'Bus / Walk', 'admin', 'approved');
   ```

## 6. Test

The frontend and backend tests use fake API and database clients, so they need no Supabase keys.

Frontend tests (from `320-Event-Finder`):

```bash
npx vitest run
```

Backend tests and type check:

```bash
npm --prefix backend test
```

```bash
npm --prefix backend run typecheck
```

**Optional database tests** run against a real Supabase project and create temporary users, so use a test project only. Create `supabase/.env` with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then run:

```bash
npm --prefix supabase install
```

```bash
npm run test:schema
```

## Good to know

- **Without Supabase keys**, the backend still runs with three built-in sample events, but sign-up, login and everything else that saves data is unavailable.
- **Free Supabase projects pause** after about a week of inactivity. If the backend suddenly can't connect, open the project in the dashboard and click **Restore project**.
- **Not yet connected:** the Organization page and the Admin **Imported Events** and **Reports** tabs show sample data, marked "Showing sample data…" on screen.
- Every API endpoint is documented in [`backend/README.md`](backend/README.md).

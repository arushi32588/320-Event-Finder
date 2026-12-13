# Event Finder

**Find your next good time.** Event Finder brings local concerts, markets, meetups and workshops into one place, so people stop hearing about events the day after they happen. Anyone can browse and filter what's on, and verified organizers build trust in what's listed.

![Event Finder homepage, with a "Find your next good time" headline, filters, and a grid of upcoming event cards](docs/images/homepage.png)

This guide is written for the people who use Event Finder. It walks you through every part of the app, one step at a time: finding events, making an account, saving and RSVPing, chatting, leaving feedback, posting your own events and becoming a verified organizer. If you want to run Event Finder on your own computer, jump to [Part 4](#part-4-running-event-finder-yourself).

## Contents

**Part 1: Using Event Finder**

1. [Finding your way around](#1-finding-your-way-around)
2. [Browsing and searching for events](#2-browsing-and-searching-for-events)
3. [Looking at an event](#3-looking-at-an-event)
4. [Creating an account](#4-creating-an-account)
5. [Logging in and out](#5-logging-in-and-out)
6. [Saving events for later](#6-saving-events-for-later)
7. [RSVPing to an event](#7-rsvping-to-an-event)
8. [Chatting with other attendees](#8-chatting-with-other-attendees)
9. [Leaving feedback on an event](#9-leaving-feedback-on-an-event)
10. [Your profile](#10-your-profile)
11. [Posting your own event](#11-posting-your-own-event)
12. [Managing events you posted](#12-managing-events-you-posted)

**Part 2: [For organizers](#part-2-for-organizers)**

13. [Becoming a verified organizer](#13-becoming-a-verified-organizer)
14. [Your organization page](#14-your-organization-page)

**Part 3: [For admins](#part-3-for-admins)**

15. [Reviewing organizers and events](#15-reviewing-organizers-and-events)

**[Questions people often ask](#questions-people-often-ask)**

**Part 4: [Running Event Finder yourself](#part-4-running-event-finder-yourself)** (for developers)

---

# Part 1: Using Event Finder

## 1. Finding your way around

Every page has the same bar across the top:

| Item | What it does |
| --- | --- |
| **Event Finder** logo | Takes you back to the Home page from anywhere |
| **Search events…** box | Type a word and press Enter to search all upcoming events |
| **Saved** | Events you've saved for later (needs an account) |
| **Profile** | Your details, saved events, RSVPs and events you posted (needs an account) |
| **Messages** | Group chats for events you're going to (shown once you're logged in) |
| **Submit Event** | Post your own event (shown once you're logged in) |
| **Admin** | Shown only to admins (see [Part 3](#part-3-for-admins)) |
| **Log in** / **Log out** | Shown on the right, depending on whether you're logged in |

If you're not logged in, **Saved** and **Profile** take you to the login page first, then bring you back to where you were.

You can use Event Finder on a phone, tablet or computer. On a narrow screen, the top bar wraps onto two lines.

## 2. Browsing and searching for events

The **Home** page lists upcoming events, soonest first. You don't need an account to browse.

**Each event card shows:**

- a date ticket (for example **FRI 5 DEC**)
- the event's name, date and time, place, and price
- a **Free!** sticker on free events
- a **✓ Verified** badge if the organizer has been verified by an admin (see [Part 2](#part-2-for-organizers))

Click a card to open the event's full details.

**To search:**

1. Click the **Search events…** box in the top bar.
2. Type a word, for example `jazz` or `market`.
3. Press **Enter**. Home shows only events whose name or description contains that word.
4. To see everything again, clear the box and press Enter, or click the **Event Finder** logo.

**To filter** (below the headline on Home):

| Button | Shows |
| --- | --- |
| **Today** | Events starting today |
| **This Week** | Events in the next 7 days |
| **Free** | Free events only |
| **More filters ▾ → Accessible** | Events that list accessibility information |

- Click a button to turn it on (it fills in); click it again to turn it off.
- You can turn on several at once. For example, **Free** and **This Week** together show free events this week.
- **Age**, **Category** and **Indoor/Outdoor** under **More filters** are greyed out because they're not available yet.
- If nothing matches, you'll see **"No events match these filters yet."** Turn a filter off to see more.

## 3. Looking at an event

Clicking an event card opens its page. Here's what you'll find:

- **The event's name, date and time, place and price.**
- **Organizer:** who's running it. **✓ Verified organizer** means an admin has checked that this organization is real.
- **Description:** what the event is and who it's for.
- **Ages, Accessibility and Transportation:** for example "All ages", "Wheelchair accessible", "Bus / Walk / Parking".
- **Save Event** and **RSVP** buttons (see [6](#6-saving-events-for-later) and [7](#7-rsvping-to-an-event)).
- **Group chat** button (see [8](#8-chatting-with-other-attendees)).
- **Location map.** Click **Open in Google Maps** for directions. If the organizer didn't give a place, you'll see "Location not provided."
- **Register / Tickets & payment** (only if the organizer added a link):
  - Click **Register** (or **Register & pay** for paid events) to open the organizer's registration or payment page in a new tab.
  - Or point your phone's camera at the **QR code** ("Scan to open on your phone") to open the same page on your phone.
  - Event Finder never takes payments or asks for card details. Payments happen on the organizer's own site.
- **Feedback:** ratings and comments from other people (see [9](#9-leaving-feedback-on-an-event)).

Click **← Back to events** to return to Home.

## 4. Creating an account

You need an account to save events, RSVP, chat, leave feedback and post events.

1. Click **Log in** at the top right.
2. On the login page, click **Create account**. (Or go straight to the `/signup` page.)
3. Fill in the form:

   | Field | What to enter | Rules |
   | --- | --- | --- |
   | **Full Name** | Your name, as others will see it | Required, up to 255 characters |
   | **Email** | Your email address | Required, must be a real-looking address |
   | **Date of Birth** | Your birthday | Required, typed as `MM / DD / YYYY`, for example `04 / 21 / 2004` |
   | **Password** | A password | 8 to 72 characters; spaces count |
   | **Confirm Password** | The same password again | Must match exactly |

4. Tick **"I agree to the Terms of Service and Privacy Policy"**.
5. Click **Create Account**.

**What happens next:**

- Usually you're logged in straight away and taken to the Home page.
- If you see **"Check your email"**, open the email Event Finder sent you and click the confirmation link, then come back and log in.

**If something's wrong**, the form tells you next to the field. Common messages:

| Message | What to do |
| --- | --- |
| "An account with this email already exists." | Log in instead, or use a different email |
| "Passwords do not match." | Retype the password in both boxes |
| "Password must be at least 8 characters." | Choose a longer password |
| "Enter your date of birth as MM / DD / YYYY." | Check the date is real, for example not 02 / 30 |
| "Enter a valid email address." | Check for typos. Some test domains, such as `@example.com`, aren't accepted |
| "Too many attempts. Please wait a minute and try again." | Wait a few minutes, then try again |

## 5. Logging in and out

**To log in:**

1. Click **Log in** at the top right.
2. Enter your **Email** and **Password**.
3. Tick **Remember me** if this is your own device. You'll stay logged in after closing the browser. If you leave it unticked, you're logged out when you close the tab.
4. Click **Log In**.

If you see **"Incorrect email or password."**, check for typos and that Caps Lock is off.

**To log out:** click **Log out** at the top right. Always log out on shared or public computers.

**Staying logged in:** Event Finder renews your login in the background while you use it. If you ever see **"Please log in to continue."**, your login has expired; just log in again.

## 6. Saving events for later

Saving an event is like bookmarking it. It doesn't tell anyone you're going.

1. Open an event.
2. Click **Save Event**. The button changes to **Saved**.
3. Find all your saved events on the **Saved** page (top bar), or under **Saved Events** on your **Profile**.
4. To unsave, click **Saved** again on the event page.

On Home, cards also have a **Save** button, so you can save without opening the event.

## 7. RSVPing to an event

An RSVP tells the organizer you plan to go, and lets you join the event's group chat.

1. Open an event.
2. Click **RSVP**. The button changes to **Going**.
3. Your upcoming RSVPs appear under **Going** on your **Profile**. Once an event has started, it moves to **Past / Attended**.
4. Changed your mind? Click **Going** again to cancel your RSVP.

## 8. Chatting with other attendees

Each event has one group chat for its organizer and everyone who RSVPed **Going**.

1. Open the event and click **RSVP** first. Until you do, the chat stays locked and shows "RSVP to join the group chat."
2. Click **Group chat**. The chat opens on the **Messages** page.
3. Type in the **Write a message…** box:
   - Press **Enter** to send.
   - Press **Shift+Enter** for a new line.
   - Or click **Send**.
4. Messages from the organizer are labeled **Organizer**.

The **Messages** page (top bar) lists all your event chats. Click one to open it, or **← All messages** to go back. If it says "No conversations yet", RSVP to an event first.

Messages are saved, so they're still there when you come back. Be kind: everyone going to the event can read them.

## 9. Leaving feedback on an event

1. Open the event and scroll to **Feedback**.
2. In **Leave feedback**, click the stars to choose **Your rating**, from 1 to 5.
3. Optionally, write a **Comment** of up to 500 characters.
4. Click **Submit feedback**. You'll see **"Thanks for your feedback!"**

You can leave **one** piece of feedback per event. Everyone can read feedback, including people who aren't logged in. If you're logged out, the section asks you to **Log in** to leave feedback.

## 10. Your profile

Click **Profile** in the top bar. You'll see:

| Section | What it shows |
| --- | --- |
| Your details | Your name and email, and your organizer status if you've applied |
| **Edit Profile** | Change your name: click it, type the new name, click **Save** (or **Cancel**) |
| **Saved Events** | Events you saved |
| **Going** | Upcoming events you RSVPed to |
| **Past / Attended** | Events you RSVPed to that have started |
| **Events You Submitted** | Events you posted, each marked **Pending review**, **Approved** or **Not approved** |
| Organizer area | **Become an Organizer**, your request status, or **View Organization Page** (see [Part 2](#part-2-for-organizers)) |

Your email can't be changed from the profile.

## 11. Posting your own event

Anyone with an account can post an event. An admin checks every event before it appears on the site.

1. Click **Submit Event** in the top bar.
2. Fill in the form. Only **Event Name** and **Starts** are required:

   | Field | What to enter | Rules |
   | --- | --- | --- |
   | **Event Name** | A clear title | Required, up to 255 characters |
   | **Starts** | Date and time it starts | Required, must be in the future |
   | **Ends** | Date and time it ends | Optional, must be after the start |
   | **Location** | Where it is, for example "Jones Library" | Optional, shown on a map |
   | **Description** | What it is and who it's for | Optional, up to 5000 characters |
   | **Price** | `Free`, or an amount like `12.50` | Optional (leave empty for free), up to $10,000 |
   | **Age Range** | For example `All ages` or `18+` | Optional |
   | **Accessibility** | For example `Wheelchair accessible` | Optional; makes it show under the Accessible filter |
   | **Transportation** | For example `Bus / Walk / Parking` | Optional |
   | **Organizer Name** | Who's running it, if not you | Optional |
   | **Registration / Payment Link** | Your Eventbrite, Google Form or payment page | Optional; must start with `http://` or `https://` |
   | **Cover photo** | Drop a photo in, or click **browse** | Optional; JPEG, PNG or WebP, up to 5 MB |

3. Click **Submit Event**.
4. You'll see **"Event submitted!"** and "An admin will review your event before it appears on the site."

**What happens next:**

- The event appears on your **Profile** under **Events You Submitted** as **Pending review**. It is **not** on Home yet.
- When an admin approves it, it changes to **Approved** and appears on Home for everyone.
- If an admin rejects it, it changes to **Not approved** and stays off the site.
- If you added a registration link, approved events show a **Register** button and QR code (see [3](#3-looking-at-an-event)).
- If you're a verified organizer, your events show the **✓ Verified** badge.

If you see "Your event was submitted, but the photo didn't upload", your event is fine; add the photo from your Profile (next section).

## 12. Managing events you posted

On your **Profile**, under **Events You Submitted**, each event has buttons:

**Change photo**

1. Click **Change photo** under the event.
2. Drop a new photo in, or click **browse**. It must be JPEG, PNG or WebP, up to 5 MB.
3. Use **Replace** to pick a different photo, or **Remove** to go back to the colorful generated poster.

Only you can change photos on events you posted.

**Withdraw** (only while the event is **Pending review**)

1. Click **Withdraw** under the event.
2. A box asks **"Withdraw this event?"** Withdrawing permanently deletes the event and its photos, and it can't be undone.
3. Click **Withdraw event** to confirm, or **Keep event** to cancel.

Once an event is approved, it can't be withdrawn this way, because people may already have saved or RSVPed to it.

---

# Part 2: For organizers

## 13. Becoming a verified organizer

A **✓ Verified** badge tells people your organization is real and has been checked by an admin. Any account can apply.

1. Go to your **Profile** and click **Become an Organizer**.
2. Fill in the application:

   | Field | What to enter | Required? |
   | --- | --- | --- |
   | **Organization Name** | Your group's official name | Yes |
   | **Organization Description** | What your group does and the events it runs | Yes |
   | **Contact Email** | An email people can reach the organization at; ideally on your organization's own domain | Yes |
   | **Organization Address** | Where you're based | No |
   | **Website or Social Media** | For example `instagram.com/yourorg` or `https://yourorg.org` | No |
   | **Supporting Proof** | A link to something that proves your organization is real (a registration certificate, an official letter, a student-organization listing), for example a Google Drive link | No, but it helps a lot |

   File upload isn't available yet ("File upload coming soon"), so paste a link instead.

3. Click **Submit Request**. You'll see **"Request sent!"**
4. Your Profile now shows **"Organizer request pending review"**.

**What happens next:**

- **Approved:** your Profile shows **✓ Verified organizer** and a **View Organization Page** button. Events you post from now on show the **✓ Verified** badge.
- **Not approved:** your Profile shows **"Organizer request not approved"**, often with a **Reason:** from the admin. Fix what it mentions, then click **Apply Again**.
- You can't send a second request while one is still pending, or after you're approved.

**Tips for getting approved** (these are the guidelines admins follow):

- Use your organization's real name, matching its website or proof.
- Make sure the proof link opens, is readable and is current.
- Use a contact email that works.
- Describe your group as it really is: a real group that runs local events.

## 14. Your organization page

Once you're verified, click **View Organization Page** on your Profile. It shows your organization's details (**About**, contact information and website), your **✓ Verified organizer** status, and your **Upcoming Events** and **Past Events**.

> This page currently shows sample data while it's being connected to the server. See [Known limitations](#known-limitations).

---

# Part 3: For admins

## 15. Reviewing organizers and events

Admins keep Event Finder trustworthy. If your account is an admin, an **Admin** link appears in the top bar. (Admin isn't a separate login: it's a normal account given the admin role. See [Step 8: Make yourself an admin](#step-8-make-yourself-an-admin).)

Click **Admin** to open the **Admin Dashboard**. The sidebar has these tabs:

| Tab | What you do there |
| --- | --- |
| **Overview** | See everything waiting for review in one place |
| **Organizer Requests** | Approve or reject organizer applications |
| **Event Approvals** | Approve or reject submitted events |
| **Users** | Look through every account, with a search box and a role filter |
| **Imported Events** | Events brought in from outside calendars (currently sample data) |
| **Reports** | A summary of how the site is doing (currently sample data) |

**To review an organizer request:**

1. Open **Organizer Requests**. Read the **Guidelines for reviewing organizer requests** at the top ("Approve when…" and "Reject when…").
2. Click **Review** on a request to see the organization's details, contact email, website and proof link. Open the proof link and check it.
3. Click **Approve** if it meets the guidelines. The applicant becomes an organizer immediately.
4. To reject, click **Review**, type a **Reason for rejecting** (optional, but always write one: the applicant sees it and can fix it), and click **Reject**.

**To review an event:**

1. Open **Event Approvals**. Read the **Guidelines for reviewing events**.
2. Check it has a clear title, a future date, a real location, and an accurate description, price, ages and accessibility details.
3. Click **Approve** to publish it on Home straight away, or open **Review** and click **Reject** for spam, duplicates, past dates, missing details, or unsafe or inappropriate content.

Each request or event can only be reviewed once, so two admins can't overwrite each other.

---

# Questions people often ask

**Do I need an account to look at events?**
No. Browsing, searching, filtering, opening events, reading feedback and using registration links all work without an account.

**Does Event Finder sell tickets or take payments?**
No. If an event has a **Register** or **Register & pay** button, it opens the organizer's own page. Never enter payment details anywhere that isn't the organizer's official page.

**I posted an event but it's not on Home.**
Every event is checked by an admin first. Check your Profile: **Pending review** means it's waiting, **Not approved** means it was rejected.

**What's the difference between Save and RSVP?**
**Save** is a private bookmark. **RSVP** means you plan to go, and it lets you into the event's group chat.

**Why is the Group chat button locked?**
You need to RSVP **Going** first.

**What does ✓ Verified mean?**
The organizer applied, and an admin checked their organization is real. Anyone can post events, but only verified organizers get the badge.

**Can I change my email?**
Not from the app yet. You can change your name on your Profile.

**I can't withdraw my event.**
Only events still **Pending review** can be withdrawn. Approved events stay up, because people may have saved or RSVPed to them.

**My photo won't upload.**
Photos must be JPEG, PNG or WebP and 5 MB or smaller. Try a smaller photo, or save it as JPEG.

**I keep getting "Please log in to continue."**
Your login expired. Log out, log in again, and tick **Remember me** on your own device.

---

# Part 4: Running Event Finder yourself

This part is for developers and teammates who want to run Event Finder on their own computer. It takes about 20–30 minutes the first time.

### How it's built

| Layer | Technology | Folder | Runs on |
| --- | --- | --- | --- |
| Frontend (what you see) | React 19, React Router 7, Vite 7 | repository root (`src/`) | http://localhost:5173 |
| Backend (the API) | Next.js 16 API routes, TypeScript | `backend/` | http://localhost:3000 |
| Database, accounts and file storage | Supabase (PostgreSQL, Auth, Storage, row-level security) | `supabase/` | Supabase's servers |
| Tests | Vitest, Testing Library, Node test runner | next to each part | your computer |

```text
Your browser  ->  Frontend (Vite, port 5173)  ->  Backend API (Next.js, port 3000)  ->  Supabase
                  forwards every /api/* request
```

You run **two programs at the same time**, each in its own terminal: the backend and the frontend.

> **Joining an existing team project?** If someone already set up the team's Supabase project, skip Steps 2–4. Ask them for the **Project URL** and **publishable key**, then start at Step 5.

## Step 0: Check what you need

Open a terminal (macOS: **Terminal**; Windows: **PowerShell**) and run each command:

```bash
node --version
```

You need `v20.19.0` or newer (or `v22.12.0` or newer). If not, install the **LTS** version from [nodejs.org](https://nodejs.org) and open a new terminal.

```bash
npm --version
```

Any version 10 or newer works.

```bash
git --version
```

If missing, install Git from [git-scm.com](https://git-scm.com/downloads). You also need a free account at [supabase.com](https://supabase.com).

## Step 1: Get the code

```bash
git clone https://github.com/arushi32588/320-Event-Finder.git
```

```bash
cd 320-Event-Finder
```

Run `ls` (or `dir` on Windows): you should see `README.md`, `backend`, `src`, `supabase` and `package.json`. **Every command below starts from this folder** unless it says otherwise.

## Step 2: Create a Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Enter a **Project name** (for example `event-finder`), click **Generate a password** for the database and save it somewhere safe, and pick the **Region** closest to you.
3. Click **Create new project** and wait 1–2 minutes until it's ready.

## Step 3: Set up the database

Run **`schema.sql` first, then every file in `supabase/migrations/` in filename order**. Each file builds on the ones before, so order matters and none can be skipped.

**To run one file:** in the dashboard, open **SQL Editor → New query**. Open the file on your computer, copy all of it, paste it in, and click **Run**. You should see **"Success. No rows returned"**. Clear the editor before the next file.

- [ ] 1. `supabase/schema.sql`
- [ ] 2. `supabase/migrations/20261025_event_fields_and_signup_trigger.sql`
- [ ] 3. `supabase/migrations/20261102_organizer_verification_access.sql`
- [ ] 4. `supabase/migrations/20261103_admin_verification_review.sql`
- [ ] 5. `supabase/migrations/20261103_auth_delete_cascade_guard.sql`
- [ ] 6. `supabase/migrations/20261103_organizer_verification_submit.sql`
- [ ] 7. `supabase/migrations/20261104_connect_app_flows.sql`
- [ ] 8. `supabase/migrations/20261115_event_images.sql` (creates the `event-images` photo storage)
- [ ] 9. `supabase/migrations/20261116_event_image_gallery.sql`
- [ ] 10. `supabase/migrations/20261121_event_withdraw_and_import.sql`
- [ ] 11. `supabase/migrations/20261122_event_chat.sql`
- [ ] 12. `supabase/migrations/20261122_event_chat_access.sql`
- [ ] 13. `supabase/migrations/20261130_admin_users.sql`
- [ ] 14. `supabase/migrations/20261130_event_registration_link.sql`
- [ ] 15. `supabase/migrations/20261130_event_reports.sql`
- [ ] 16. `supabase/migrations/20261201_event_group_chat.sql`
- [ ] 17. `supabase/migrations/20261201_sprint_schema_rls.sql`
- [ ] 18. `supabase/migrations/20261207_event_reviews.sql`
- [ ] 19. `supabase/migrations/20261208_event_map_location.sql`

**Check it worked:** **Table Editor** should list tables including `users`, `events`, `organizer_profiles`, `saved_events`, `rsvps`, `event_reviews` and `event_chat_messages`, and **Storage** should show an `event-images` bucket.

When new migrations are added later, run only the new files, in order. Never re-run `schema.sql` on a database with data in it.

## Step 4: Turn off email confirmation (for local development)

Supabase's built-in email service only sends about 2 emails per hour, so sign-ups quickly fail while confirmation is on.

1. In the dashboard: **Authentication → Sign In / Providers** (or **Providers → Email**).
2. Switch **Confirm email** off and click **Save changes**.
3. Refresh and check it's still off.

## Step 5: Connect the backend to Supabase

1. In the dashboard, copy two values:

   | Value | Where | Looks like |
   | --- | --- | --- |
   | **Project URL** | **Project Settings → Data API** | `https://abcdefghijklmnop.supabase.co` |
   | **Publishable key** | **Project Settings → API Keys** | starts with `sb_publishable_` |

   On older dashboards both are under **Project Settings → API**, and the key is the **`anon` `public`** key.

   > ⚠️ **Never use a secret or `service_role` key in the app.** It bypasses every access rule in the database.

2. Go into the backend folder and install it:

   ```bash
   cd backend
   ```

   ```bash
   npm install
   ```

3. Create your settings file (Windows PowerShell: `copy .env.example .env.local`):

   ```bash
   cp .env.example .env.local
   ```

4. Open `backend/.env.local` and paste your values after the `=` signs, with no spaces or quotes:

   ```text
   SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxxxxxxxxxx
   ```

   Git ignores this file, so it's never committed.

## Step 6: Start the backend

Still in `backend/`, and leave this terminal open:

```bash
npm run dev
```

Wait for `Local: http://localhost:3000`. Then open http://localhost:3000/api/health. You should see:

```json
{"status":"ok","timestamp":"...","supabase":"configured"}
```

If it says `"not configured"`, check `.env.local`, then stop the backend (**Ctrl+C**) and start it again. (Without keys, the backend still runs with three built-in sample events, but nothing involving accounts works.)

## Step 7: Start the frontend

Open a **second** terminal in the `320-Event-Finder` folder:

```bash
npm install
```

```bash
npm run dev
```

Open **http://localhost:5173**. You should see the Event Finder home page.

If port 3000 is taken, run the backend with `npx next dev --port 3001` (in `backend/`) and start the frontend with:

```bash
API_PROXY_TARGET=http://localhost:3001 npm run dev
```

(Windows PowerShell: `$env:API_PROXY_TARGET="http://localhost:3001"; npm run dev`)

## Step 8: Make yourself an admin

1. Create an account in the app ([section 4](#4-creating-an-account)). If sign-up doesn't work, create it in the dashboard instead: **Authentication → Users → Add user → Create new user**, and tick **Auto Confirm User**.
2. In the **SQL Editor**, run this with your email:

   ```sql
   UPDATE public.users SET role = 'admin' WHERE email = 'you@yourmail.com';
   ```

   It should say **1 row affected**. (Or: **Table Editor → `users`**, find your row, set `role` to `admin`.)
3. **Log out and log back in.** The **Admin** link appears in the top bar.

Tip: keep a second, regular account for trying things as a normal user.

## Step 9: Add some events

A new project has no events. Either post one through the app ([section 11](#11-posting-your-own-event)) and approve it as admin ([section 15](#15-reviewing-organizers-and-events)), or run this in the **SQL Editor** to add three published events dated a few days ahead:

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

Prices are in cents: `0` is Free, `1500` is $15.00.

## Running the tests

The frontend and backend tests use fake versions of the API and Supabase, so they need no keys and never touch your database.

| Tests | Folder | Command |
| --- | --- | --- |
| Frontend | `320-Event-Finder/` | `npx vitest run` (`npm test` also works but keeps watching; press `q` to quit) |
| Backend | `backend/` | `npm test` |
| Backend type check | `backend/` | `npm run typecheck` |

**Database tests** run against a real Supabase project and create temporary users, so they need the `service_role` key. Only use a development project. Create `supabase/.env` (ignored by Git) with:

```text
SUPABASE_URL=https://abcdefghijklmnop.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-or-secret-key
```

Then, from `320-Event-Finder/`:

```bash
npm --prefix supabase install
```

```bash
npm run test:schema
```

## Everyday commands

| What | Folder | Command |
| --- | --- | --- |
| Start the backend | `backend/` | `npm run dev` |
| Start the frontend | `320-Event-Finder/` | `npm run dev` |
| Build the frontend for production | `320-Event-Finder/` | `npm run build` |
| Build the backend for production | `backend/` | `npm run build` |
| Get the latest code | `320-Event-Finder/` | `git pull`, then `npm install` in both folders, then run any new migrations |
| Stop a running server | that terminal | **Ctrl+C** |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `/api/health` says `"supabase":"not configured"` | `.env.local` must be inside `backend/`, with `NAME=value` lines (no spaces, no quotes). Restart the backend. |
| Home is empty | No **approved** events yet. Do [Step 9](#step-9-add-some-events). |
| Every action fails, or "Can't reach the server" | The backend isn't running, or is on another port (set `API_PROXY_TARGET`, see Step 7). |
| Port already in use (`EADDRINUSE`) | Close the other program, or use another port (Step 7). Vite picks the next free port by itself and prints it. |
| Sign-up says "Check your email" or "Too many attempts" | Turn off Confirm email ([Step 4](#step-4-turn-off-email-confirmation-for-local-development)), or create users in the dashboard with **Auto Confirm User**. |
| "Enter a valid email address" for a normal-looking email | Supabase rejects some test domains such as `@example.com`. Use a real-looking address. |
| The Admin link doesn't appear | Check `role` is `admin` in **Table Editor → users**, then log out and back in. |
| SQL error `… already exists` | That file was already run. Check what exists and continue with the next file. |
| SQL error `… does not exist` | A file was skipped or run out of order. Run the missing earlier file first. |
| Photo uploads fail | Run migration 8 (`20261115_event_images.sql`) and check **Storage** shows `event-images`. Photos must be JPEG/PNG/WebP, ≤5 MB. |
| It worked before, now nothing loads, and the backend shows "could not resolve host" / `ENOTFOUND` | Free Supabase projects pause after about a week of no activity. Open the dashboard and click **Restore project**. |
| `npm install` fails with an error mentioning `edgesOut` | A bug in npm 10.9. Run `npx -y npm@11 install` in the same folder. |
| `npm run build` in `backend/` stops with a Next.js security message | The installed Next.js version has a published advisory. Running the build again continues; the real fix is upgrading Next.js in `backend/` (for example `npm install next@^16.4.6`) and re-running the tests. |
| `Unsupported engine` or syntax errors on start | Your Node.js is too old. See Step 0. |

## Pages

| Address | Page | Who can open it |
| --- | --- | --- |
| `/` | Home: upcoming events, search (`/?q=jazz`) and filters | Everyone |
| `/events/:id` | Event details | Everyone (Save, RSVP, feedback and chat need an account) |
| `/login`, `/signup` | Log in, create an account | Everyone |
| `/organizers/:id` | Organization page | Everyone |
| `/profile` | Your profile | Logged in |
| `/saved` | Saved events | Logged in |
| `/events/new` | Submit an event | Logged in |
| `/organizer/verify` | Apply to become a verified organizer | Logged in |
| `/messages`, `/messages/:conversationId` | Event group chats | Logged in |
| `/admin` | Admin Dashboard | Admins |

Every API endpoint is documented in the [backend README](backend/README.md).

## Project structure

```text
320-Event-Finder/
├── src/                     Frontend (React)
│   ├── App.jsx              The list of pages and their addresses
│   ├── components/          Layout, event posters, map, chat, feedback, admin tabs, dialogs
│   ├── pages/               One file per page, with its stylesheet and tests
│   ├── lib/                 API client (login and renewal), chat and photo helpers
│   ├── data/                Sample data used where a backend route isn't connected yet
│   └── test/                Test setup and a fake API for tests
├── backend/                 Backend (Next.js API)
│   ├── src/app/api/         One folder per API address
│   ├── src/lib/             Validation, access checks and Supabase queries
│   ├── tests/               Backend tests
│   ├── .env.example         Template for backend/.env.local
│   └── README.md            Every API endpoint in detail
├── supabase/
│   ├── schema.sql           Base tables (run first)
│   ├── migrations/          Later database changes, run in filename order
│   └── tests/               Database tests
├── docs/                    Design specs and images
├── AI_md/                   Team members' AI chat logs
├── vite.config.js           Frontend dev server, including the /api forwarding
└── package.json             Frontend dependencies and scripts
```

## Known limitations

- **Some screens still show sample data**, marked "Showing sample data…", because the page calls a server address that doesn't exist yet:
  - the **organization page** (`/organizers/:id` calls `GET /api/organizers/:id`; the server has `GET /api/organizer/profile` for the logged-in organizer instead),
  - **Admin → Imported Events** (calls `/api/admin/imported-events` and `/api/admin/import`),
  - **Admin → Reports** (calls `/api/admin/reports`; the server has `/api/admin/user-reports`).
- **No "report this event" button yet.** The server accepts reports (`POST /api/reports`), but no page sends them.
- **Extra event photos have no screen yet.** The server supports up to 6 gallery photos per event, but only the cover photo can be changed in the app.
- **Past events still appear on Home** under "Upcoming Events".
- **Age, Category and Indoor/Outdoor filters** aren't available yet.
- **Map pins** need coordinates set in the database (`events.latitude` / `events.longitude`); otherwise the map searches for the location text.
- **Chat is group-only:** one chat per event, no direct messages.
- **No Google sign-in or password reset.**
- **Not deployed yet.** It runs on your own computer.

## Security notes

- The app only uses the **publishable (anon) key**. The database's row-level security rules check every request as the logged-in user, so people can't approve their own events, read others' private data or give themselves admin rights.
- **Never** put a secret or `service_role` key in `backend/.env.local`, the frontend, a commit, a chat or a screenshot. If one leaks, rotate it in **Project Settings → API Keys**.
- `backend/.env.local` and `supabase/.env` are ignored by Git. Run `git status` before committing to make sure.

## Deployment notes

- The `/api` forwarding in `vite.config.js` only runs in development. In production, serve the frontend and backend from the same address, or forward `/api/*` to the backend.
- The host must serve `index.html` for unknown addresses, or refreshing a page like `/profile` gives a 404.
- Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables on the backend's host.
- Turn **Confirm email** back on and add a custom email provider (**Authentication → Emails → SMTP Settings**).
- Free Supabase projects pause after a week without activity.

---

## Team

Built by Team BlueBird: Adam Lubomirski, Arushi Agrawal (manager), Aryaman Goenka, Edelson Garcia, Kaustubha Vohra, Mariia Palamarchuk, Rudra Patel and Urvi Gupta.

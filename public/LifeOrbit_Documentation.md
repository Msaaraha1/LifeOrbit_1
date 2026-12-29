# LifeOrbit — Complete Project Documentation

**App Name:** LifeOrbit  
**Stack:** React 19 + TypeScript + Vite + Express 5 + PostgreSQL (Drizzle ORM) + Firebase Google Sign-In + Gemini API

---

## 1. Overview

**LifeOrbit** is a calm, beginner-friendly personal growth app for planning daily routines, tracking connected goals, and discovering skills and career paths.

You can use LifeOrbit immediately as a **guest** (saved in your browser's `localStorage`), or **Sign in with Google** to save and sync your data safely to your personal PostgreSQL account across devices.

---

## 2. What Happens When You Sign In (Step-by-Step)

1. **Google Account Picker Opens**: Clicking **Sign in** (top bar) or **Sign in with Google** (Profile / Settings modal) opens Google's account chooser popup (`prompt: 'select_account'`).
2. **If You Close or Cancel the Popup**: Nothing breaks and no error alert pops up—you stay in guest mode with your local data untouched. (If a browser blocks the popup or the domain isn't authorized in Firebase Auth, a friendly message appears in the top banner.)
3. **Account Verification on the Server**: After choosing your Google account, the frontend sends your Firebase ID token in the `Authorization: Bearer <token>` header to `/api/data`. The Express backend verifies the token with Firebase Admin (`requireAuth`).
4. **First-Time User Creation**: If this is your first sign-in, the server automatically creates a row for you in the `users` table using your Google email (and display name / photo if present), with default theme `'dark'`.
5. **Smart One-Time Local Import vs. Cloud Load**:
   - **If your cloud account is empty** and you already created tasks, goals, skills, or a custom profile while using guest mode, LifeOrbit automatically uploads those browser records (plus your selected Light/Dark theme) to your new cloud account once so you don't lose anything.
   - **If your cloud account already has saved data**, LifeOrbit loads your saved tasks, goals, skills, profile, photo, and theme preference from PostgreSQL—keeping each signed-in user's records completely isolated from other users.
6. **Automatic Cloud Sync While Signed In**:
   - Any changes to **tasks**, **goals**, **skills**, or **profile** automatically sync to PostgreSQL after a short debounce (~350ms).
   - Toggling **Light / Dark mode** updates the UI and `localStorage` instantly and saves `users.theme` to PostgreSQL immediately (no wait, so reloading won't snap back).
7. **When You Sign Out**: Your session ends cleanly, the app disconnects from cloud syncing, and your browser falls back to local guest mode without deleting your cloud data.
8. **If You Click "Reset All Data"**: While signed in, confirming reset calls `DELETE /api/data` to clear your cloud tasks, goals, skills, and reset your profile fields (keeping your theme preference), and clears your local browser copy.

---

## 3. Core Features & Views

### A. Overview (`components/Dashboard.tsx`)
- **4-Column KPI Summary Row**: Today's Tasks, Today's Goals, Skills Saved, and Active Days (honest streak status: `>= 3` → **On track**, `>= 1` → **Started**, `0` → **No streak yet**).
- **Today's Progress Ring**: Combined routine tasks + daily goals donut chart that closes seamlessly at both `0%` and `100%` and turns Emerald green at 100%.
- **Your Skill Strengths Chart**: Recharts bar chart displaying saved skill strengths (0–100%).
- **Today's Schedule & Goals**: Interactive checklist for the selected date; comma-separated task titles render as clean capitalized chips.
- **Shared Calendar (`CalendarWidget`)**: Defaults to Today, includes a quick **Today** jump button, `100%` (emerald), `50%+` (amber), and `<50%` (rose) dots, and syncs date clicks with Daily Routine and Goals.
- **First-Time Quick Guide**: When a user has no data yet, shows 3 simple starter steps plus a **Take a quick tour** link.

### B. Daily Routine (`components/DailyPlanner.tsx`)
- **Plain-English Schedule Builder**: Splits comma-, semicolon-, newline-, or `and`-separated items into separate time blocks with simple everyday meal/rest blocks (`Wake Up & Breakfast`, `Short Break`, `Lunch & Rest`, `Walk or Exercise`, `Dinner & Relax`, `Plan Tomorrow`, `Wind Down & Sleep`).
- **Duration Awareness**: Understands durations written in task titles (e.g., `30 min walk`).
- **1–12 AM/PM Add Task Picker**: Explicit hour (`1–12`), 5-minute step, and `AM`/`PM` dropdowns.
- **Live Time-Overlap Alerts**: Warns immediately when a new task overlaps an existing block and offers **Auto-fit free slot**, **Add & shift later tasks**, or **Add anyway**.
- **Repeat for Week**: Copies the selected day's routine across the next 6 days in one click.
- **Connected Daily Goals Strip**: Shows active daily goals for the selected date so they can be checked off right inside Daily Routine.

### C. Goals & Milestones (`components/GoalTracker.tsx`)
- Supports **Daily**, **Weekly**, and **Monthly** goals with optional durations (`days`, `weeks`, `months`), start/end dates, and daily targets.
- Shares `CalendarWidget` in combined mode (routine tasks + daily goals) and shows a live **Day Progress** card.
- Lists synchronized **Daily Routine** tasks for the selected date right below goals.

### D. Skills & Career (`components/SkillDiscovery.tsx`)
- **My Skills**: Write short plain-English notes about recent tasks and past projects to extract saved skills (0–100%), areas to improve, and helpful next steps.
- **In-Demand Skills**: Refreshable list of popular 2026 skills.
- **Career Ideas**: Unlocked once 3 or more skills are saved, showing match scores, key skills, and step-by-step growth ideas.

### E. Settings & Profile (`components/ProfilePage.tsx`)
- Update display name, current role/focus, best focus times & routine notes, and long-term goals.
- Upload a custom photo (auto-resized up to 256×256 JPEG), choose a preset avatar, or reset to initial.
- Quick stats matching Overview (`active days`, `skills saved`, `done today`), **Sign in / Sign out**, and two-step **Reset All Data**.

### F. Guided Welcome Tour (`components/WelcomeTour.tsx`)
- Auto-opens once for fresh users who haven't completed the tour and have no saved data (`lifeorbit_tour_completed`).
- Replayable anytime via the top-bar **Tour** button (and the overview starter card).
- Navigates smoothly across **Overview → Daily Routine → Goals & Milestones → Skills & Career → Settings & Profile**.
- Theme-aware frosted backdrop and pinned header/footer so `X`, `Skip`, `Back`, `Next`, and `Escape` always work on any screen size.

### G. Light & Dark Theme System (`index.css`, `index.html`, `App.tsx`)
- Warm Smoked Obsidian **Dark Mode** and Warm Parchment **Light Mode** driven by CSS variables imported through Vite (`index.tsx` → `./index.css`).
- Applied synchronously to both `<html>` and `<body>` (`class` + `data-theme` + `color-scheme`) including native `<select>`, `<option>`, `<input>`, modals (`.modal-backdrop`), calendars, tour dialog, and Recharts colors.
- Persists to `localStorage` (`lifeorbit_theme`) and syncs immediately to `users.theme` in PostgreSQL when signed in.

---

## 4. Architecture & Project Structure

```text
.
├── App.tsx                     # Root state, theme sync, Firebase hydration, cloud sync & tour
├── index.html                  # HTML metadata, theme bootstrap & Tailwind config
├── index.tsx                   # React root entry point (imports ./index.css)
├── index.css                   # Dark/light CSS variables, scrollbars & modal backdrop
├── server.ts                   # Express 5 server, API routes, Gemini handlers & Vite middleware
├── types.ts                    # Shared TypeScript interfaces
├── components/
│   ├── Layout.tsx              # Sidebar, header, Tour/Theme/Sign-In controls, mobile nav & modal
│   ├── Dashboard.tsx           # Overview KPIs, progress ring, skills chart, checklist & calendar
│   ├── DailyPlanner.tsx        # Schedule builder, 1–12 AM/PM picker, overlap alerts & Repeat week
│   ├── GoalTracker.tsx         # Daily/weekly/monthly goals synced with Daily Routine & calendar
│   ├── CalendarWidget.tsx      # Shared month calendar with Today button & completion dots
│   ├── SkillDiscovery.tsx      # My Skills, In-Demand Skills & Career Ideas
│   ├── ProfilePage.tsx         # Profile editor, photo upload, stats, account & reset controls
│   └── WelcomeTour.tsx         # 5-step interactive guided tour
├── services/
│   └── geminiService.ts        # Frontend API client for /api/schedule and /api/skills/*
└── src/
    ├── db/
    │   ├── schema.ts           # Drizzle PostgreSQL schema (users, tasks, goals, skills)
    │   ├── index.ts            # PostgreSQL pool & Drizzle instance
    │   ├── lifeorbit.ts        # Account-scoped database read/write/reset helpers
    │   └── drizzle.config.ts   # Drizzle Kit configuration
    ├── lib/
    │   ├── firebase.ts         # Browser Firebase Auth client & authFetch helper
    │   └── firebase-admin.ts   # Server-side Firebase Admin token verification
    └── middleware/
        └── auth.ts             # requireAuth Express middleware
```

---

## 5. Database Schema (PostgreSQL / Drizzle ORM)

Every table isolates records by `user_id` with `ON DELETE CASCADE` and unique indexes to prevent duplicates.

| Table | Key Columns | Purpose |
| --- | --- | --- |
| `users` | `id`, `uid` (unique), `email`, `name`, `role`, `bio`, `long_term_goals`, `avatar`, `theme`, `created_at`, `updated_at` | User account, profile, photo, and saved Light/Dark theme |
| `tasks` | `id`, `user_id`, `client_id`, `date`, `time`, `title`, `category`, `completed`, `notes`, `is_routine`, `created_at` | Daily routine tasks (`(user_id, client_id)` unique) |
| `goals` | `id`, `user_id`, `client_id`, `title`, `type`, `target_date`, `start_date`, `end_date`, `duration_value`, `duration_unit`, `daily_target`, `completed`, `completed_dates`, `created_at` | Daily, weekly, and monthly goals (`(user_id, client_id)` unique) |
| `skills` | `id`, `user_id`, `name`, `category`, `proficiency`, `reasoning`, `created_at` | Saved skills extracted from reflections (`(user_id, name)` unique) |

---

## 6. API Endpoints

### Public & AI Routes (Gemini API runs server-side with automatic retry & fallback)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health check |
| `POST` | `/api/schedule` | Build a plain-English daily schedule with breaks, meals, and start/end times |
| `POST` | `/api/skills/analyze` | Extract skills from recent activity notes and past work |
| `POST` | `/api/skills/weaknesses` | Identify areas to improve and helpful learning resources |
| `POST` | `/api/skills/recommendations` | Fetch popular in-demand skills for 2026 |
| `POST` | `/api/skills/career` | Suggest matching career ideas from saved skills and profile goals |
| `POST` | `/api/skills/learning-plan` | Generate a structured learning plan |

### Authenticated Data Routes (`Authorization: Bearer <Firebase ID Token>` required)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/data` | Load (or create) the signed-in user's profile, theme, tasks, goals, and skills |
| `PUT` | `/api/profile` | Update profile fields, photo, and/or `theme` (`'light'` or `'dark'`) |
| `PUT` | `/api/tasks` | Replace the signed-in user's synced tasks |
| `PUT` | `/api/goals` | Replace the signed-in user's synced goals |
| `PUT` | `/api/skills` | Replace the signed-in user's synced skills |
| `DELETE` | `/api/data` | Clear tasks, goals, skills, and reset profile fields for the signed-in user |

---

## 7. Local Storage Keys (Guest Mode & Fast Cache)

- `lifeorbit_theme` — Selected theme (`'light'` or `'dark'`)
- `lifeorbit_tasks` — Routine tasks list
- `lifeorbit_goals` — Daily, weekly, and monthly goals list
- `lifeorbit_skills` — Saved skills list
- `lifeorbit_profile` — Profile name, role, notes, goals, and resized avatar
- `lifeorbit_tour_completed` — Prevents the Welcome Tour from auto-opening after completion/skip

---

## 8. Environment Variables & Deployment

Define these environment variables in your host (see `.env.example`; never commit secret values):
- `GEMINI_API_KEY`
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (optional, for migrations)

**Scripts (`package.json`):**
- `npm run dev` — Starts Express + Vite dev server on port 3000 (`tsx server.ts`)
- `npm run build` — Builds frontend (`dist/`) and bundles server (`dist/server.cjs`)
- `npm start` — Runs the production build (`node dist/server.cjs`)

**Publishing Notes:**
- Development and production use separate PostgreSQL databases so test data stays separate from live users.
- If you attach a custom domain, add it to Firebase Authentication **Authorized domains** so Google Sign-In works seamlessly there.

---

## 9. Responsive Design & Input Polish

- **Desktop (≥ 1024px)**: Expanded sidebar with labels, 4-column Overview KPI row, side-by-side analytics and shared calendar panels.
- **Tablet (768px – 1023px)**: Compact icon+label sidebar with adaptive 2-column grids.
- **Mobile (< 768px)**: Sticky top bar, single-column cards, fixed bottom navigation bar, and scrollable modal/tour body with pinned close/skip/next controls.
- All input and textarea placeholders use short, clear 2–5 word examples (such as `"Wake up, workout, lunch"`, `"Daily goal title"`, and `"Add a short note..."`).

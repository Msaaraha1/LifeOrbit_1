# LifeOrbit

LifeOrbit is a simple, calm daily routine, goal, and skill-planning web app built for everyday use. It helps anyone plan a realistic day with clear start and end times, track daily/weekly/monthly goals on a shared calendar, and turn everyday notes into useful skill insights and career ideas.

---

## How It Works (5 Simple Steps)

1. **Take the Quick Tour** — First-time visitors get a short 5-step guided tour (replay anytime from the **Tour** button in the top bar).
2. **Plan Your Day** — Open **Daily Routine**, type what you want to do in plain English (for example, `study math, 30 min walk, read a book`), and generate a balanced day with meals, breaks, and start/end times.
3. **Adjust Without Overlaps** — Add extra tasks using simple **1–12 AM/PM** pickers. If a new task overlaps an existing block, LifeOrbit alerts you and lets you **auto-fit a free slot**, **add and shift later tasks**, or **add anyway**.
4. **Track Connected Goals** — Add daily, weekly, or monthly goals in **Goals & Milestones**. Both your routine tasks and goals appear together on the shared calendar and on **Overview**, so checking off an item updates your progress ring everywhere.
5. **Grow Your Skills** — Open **Skills & Career**, write a short note about what you did recently, and get saved skills, areas to improve, popular 2026 skills, and matching career ideas once you have 3 or more skills.

---

## What Happens When You Sign In

1. **Google popup opens**: Click **Sign in** (top bar) or **Sign in with Google** (Profile) to choose your Google account. Closing or canceling keeps you in guest mode with no error.
2. **Server verifies your token**: Your Firebase ID token is verified on the backend (`Authorization: Bearer <token>`) before loading or saving any account data.
3. **First-time setup & smart import**: New accounts are created automatically in PostgreSQL (`users` table). If your cloud account is empty and you already added guest items or picked a theme in your browser, LifeOrbit imports them once automatically.
4. **Personal account isolation & sync**: Returning users load their own saved tasks, goals, skills, profile, photo, and theme preference. Edits sync automatically to PostgreSQL (~350ms debounce), and **Light / Dark mode** saves immediately to `users.theme`.
5. **Sign out & reset**: Signing out returns you to guest mode without deleting cloud data. Confirming **Reset All Data** while signed in clears your saved tasks, goals, skills, and resets profile fields.

---

## Key Features

- **Overview Dashboard**: Compact 4-card summary (Today's Tasks, Today's Goals, Skills Saved, Active Days), a combined progress ring that turns emerald green at 100%, a skill-strengths bar chart, an interactive today checklist, and a shared calendar.
- **Daily Routine Planner**:
  - Plain-English schedule builder that splits comma-, semicolon-, newline-, or `and`-separated items into separate blocks with breaks and meal times.
  - Understands task durations written in titles (such as `30 min walk`).
  - Explicit **1–12 hour / 5-minute / AM–PM** start and end time pickers.
  - Live time-overlap alert with **Auto-fit free slot**, **Add & shift later tasks**, and **Add anyway** options.
  - **Repeat for week** button to copy a day's routine across the next 6 days.
- **Connected Goals & Calendar**:
  - Shared `CalendarWidget` across **Overview**, **Daily Routine**, and **Goals & Milestones** with a quick **Today** jump button.
  - Day progress view combining routine tasks and active daily goals.
- **Skills & Career**:
  - **My Skills**: Turn short daily notes into saved skills, growth areas, and next steps.
  - **In-Demand Skills**: Refreshable list of popular skills for 2026.
  - **Career Ideas**: Personalized role suggestions unlocked once 3 skills are saved.
- **Settings & Profile**:
  - Custom display name, role, best focus times, long-term goals, profile photo upload (auto-resized), or preset avatars.
  - Optional **Sign in with Google** to save and sync your data across devices (when signed out, data is saved safely in your browser).
  - Light and dark warm-neutral theme toggle with Honey Amber primary accents and Emerald completion indicators.
- **Guided Tour**: Interactive walkthrough across every main screen, with keyboard support (`ArrowLeft`, `ArrowRight`, `Escape`).

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS (with CSS variable themes), Recharts, Lucide React
- **Backend**: Node.js, Express 5 (`server.ts`)
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Firebase Auth (Google Sign-In) with Firebase Admin token verification on the server
- **AI Features**: `@google/genai` (Gemini API) called exclusively from server routes with built-in retry and fallback schedules/lists

---

## Project Structure

```text
.
├── App.tsx                     # Root app shell, state, auth hydration, sync, and tour control
├── index.html                  # HTML entry point & theme configuration
├── index.css                   # Warm dark/light theme color tokens & global styles
├── server.ts                   # Express server, API routes, Gemini handlers & Vite middleware
├── types.ts                    # Shared TypeScript interfaces
├── components/
│   ├── Layout.tsx              # Responsive sidebar, top bar, theme toggle, Tour & Sign-In controls
│   ├── Dashboard.tsx           # Overview KPIs, progress ring, skills chart, checklist & calendar
│   ├── DailyPlanner.tsx        # Daily routine builder, 1–12 AM/PM picker & overlap handling
│   ├── GoalTracker.tsx         # Daily/weekly/monthly goals synced with the calendar
│   ├── CalendarWidget.tsx      # Shared month calendar with task/goal indicators & Today button
│   ├── SkillDiscovery.tsx      # My Skills, In-Demand Skills & Career Ideas
│   ├── ProfilePage.tsx         # Profile info, photo upload, account & reset controls
│   └── WelcomeTour.tsx         # 5-step interactive onboarding tour
├── services/
│   └── geminiService.ts        # Frontend API client for schedule, skill & career endpoints
└── src/
    ├── db/
    │   ├── schema.ts           # Drizzle PostgreSQL schema (users, tasks, goals, skills)
    │   ├── index.ts            # Database connection pool
    │   ├── lifeorbit.ts        # Database read/write helpers
    │   └── drizzle.config.ts   # Drizzle Kit configuration
    ├── lib/
    │   ├── firebase.ts         # Browser Firebase Auth client & authenticated fetch helper
    │   └── firebase-admin.ts   # Server-side Firebase token verifier
    └── middleware/
        └── auth.ts             # Express requireAuth middleware
```

---

## Environment Variables

Configure these environment variables before running the app (see `.env.example` — never commit real secret values):

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-side key for generating schedules, skill insights, and career ideas |
| `SQL_HOST` | PostgreSQL database host |
| `SQL_USER` | PostgreSQL application user |
| `SQL_PASSWORD` | PostgreSQL application password |
| `SQL_DB_NAME` | PostgreSQL database name |
| `SQL_ADMIN_USER` | Optional admin user for schema migrations |
| `SQL_ADMIN_PASSWORD` | Optional admin password for schema migrations |

---

## Database Schema (PostgreSQL / Drizzle ORM)

All user-owned records cascade on user deletion and use unique composite indexes to prevent duplicates.

| Table | Key Columns | Description |
| --- | --- | --- |
| `users` | `id`, `uid` (unique), `email`, `name`, `role`, `bio`, `long_term_goals`, `avatar`, `theme` | Account profile and theme preference |
| `tasks` | `id`, `user_id`, `client_id`, `date`, `time`, `title`, `category`, `completed`, `notes`, `is_routine` | Daily routine tasks (`(user_id, client_id)` unique) |
| `goals` | `id`, `user_id`, `client_id`, `title`, `type`, `target_date`, `start_date`, `end_date`, `duration_value`, `duration_unit`, `daily_target`, `completed`, `completed_dates` | Daily, weekly, and monthly goals (`(user_id, client_id)` unique) |
| `skills` | `id`, `user_id`, `name`, `category`, `proficiency`, `reasoning` | Saved skills extracted from reflections (`(user_id, name)` unique) |

---

## API Routes

### Public & AI Routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/schedule` | Build a plain-English daily schedule with breaks and time ranges |
| `POST` | `/api/skills/analyze` | Extract skills from recent activity notes and past experience |
| `POST` | `/api/skills/weaknesses` | Identify areas to improve and helpful learning steps |
| `POST` | `/api/skills/recommendations` | Fetch popular in-demand skills for 2026 |
| `POST` | `/api/skills/career` | Suggest matching career ideas from saved skills and profile goals |
| `POST` | `/api/skills/learning-plan` | Generate a structured learning plan |

### Authenticated Data Routes (require `Authorization: Bearer <Firebase ID Token>`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/data` | Load profile, theme, tasks, goals, and skills for the signed-in user |
| `PUT` | `/api/profile` | Save profile details, photo, and theme preference |
| `PUT` | `/api/tasks` | Sync routine tasks |
| `PUT` | `/api/goals` | Sync goals and completed dates |
| `PUT` | `/api/skills` | Sync saved skills |
| `DELETE` | `/api/data` | Reset all saved account data |

---

## Running Locally & Publishing

### Scripts

- `npm run dev` — Start the Express + Vite development server on port 3000 (`tsx server.ts`)
- `npm run build` — Build the React frontend (`dist/`) and bundle the server (`dist/server.cjs`)
- `npm start` — Run the production server (`node dist/server.cjs`)

### Notes for Publishing

- **Separate databases**: Development and production environments use separate databases, so test data created during development does not clutter live user accounts.
- **Google Sign-In domains**: If you connect a custom domain later, add that domain to your Firebase Authentication **Authorized domains** list so Google Sign-In works smoothly there.
- **Offline/Guest usage**: Anyone can try LifeOrbit immediately without signing in; browser storage keeps their progress until they choose to sign in with Google and sync.

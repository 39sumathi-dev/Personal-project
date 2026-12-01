# Personal OS — Personal Productivity Command Centre

A private, single-user, 100% frontend personal productivity operating system built with React, TypeScript, Vite, Tailwind CSS, Zustand, Recharts, date-fns, and Framer Motion.

All application data is persisted locally in your browser via `localStorage` with schema versioning, validation, JSON backup export/import, and CSV task export — requiring **no backend, no database server, no authentication, and no environment variables**.

## Modules Included

1. **Dashboard** — Daily summary KPIs, Today's Big 3 priorities, chronological schedule, upcoming 7-day tasks, weekly task & focus charts, habit consistency, and quick actions.
2. **My Tasks** — List, Kanban (drag-and-drop), Priority, Category, and Due Date views; multi-criteria filters, sorting, recurring tasks, subtasks, checklists, notes, local file references, duplicate/archive/delete.
3. **My Day** — Daily planning workspace with **Start My Day** (workload check & Big 3 lock-in), drag-and-drop **Time-Blocked Schedule**, daily scratchpad, and **End My Day** structured reflection.
4. **Calendar** — Month, Week, Day, and Agenda views with drag-and-drop rescheduling and recurring task projections.
5. **Projects** — Multi-project tracking with progress bars, upcoming deadlines, project notes, and associated tasks.
6. **Focus Mode** — Timestamp-accurate Pomodoro, short/long break, and custom countdown timer (accurate across inactive tabs), task time attribution, and session history.
7. **Procrastination Tracker** — Objective tracking of overdue and postponed tasks, delay duration, reschedule reasons, and one-click **Start Now** focus launch.
8. **Habit Tracker** — Daily, weekday, and custom-day habits with streaks, neutral day-skipping, weekly grid, and monthly calendar.
9. **Analytics** — Real-data Recharts visualizations with 7d / 30d / 90d / All-time filters across tasks, productivity trends, focus sessions, and procrastination patterns.
10. **Daily Journal** — Markdown-supported daily reflections, mood tracking, highlights, challenges, lessons learned, and full-text search.
11. **Archive & Settings** — Restore/delete archived items, Dark/Light/System themes, accent colors, density control, custom categories, JSON backup/restore, CSV export, and optional sample dataset.

## Keyboard Shortcuts

- `Ctrl + K` (or `Cmd + K`) — Open Global Search & Command Palette
- `N` — Open Quick Add Task modal
- `D` — Navigate to Dashboard
- `T` — Navigate to My Tasks
- `Escape` — Close open modals or panels

## Local Development

```bash
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

## Deploying to Vercel

This project includes `vercel.json` configured with SPA fallback rewrites (`/(.*) -> /index.html`) for React Router.

1. Push this repository to GitHub, GitLab, or Bitbucket (or run `npx vercel` from the project directory).
2. Import the project into **Vercel**:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Environment Variables**: None required.
3. Deploy. Browser `localStorage` data will persist automatically per deployed origin, and you can back up or transfer data anytime via **Settings → Export All Data (JSON)**.

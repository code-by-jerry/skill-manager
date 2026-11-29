# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase G3 complete — Persistent timer, weekly Time sheet & Day planner)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (shared projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Vitest `5.1.2`, Firebase Auth + Cloud Firestore (`firebase`), `@firebase/rules-unit-testing` + `firebase-tools` (`14.27.0`), `vite-plugin-pwa`.
- Data: **Study** and **Money** live under `users/{uid}/...` (full users only); **Projects** live in top-level `projects/{id}` (+ subcollections `tasks`, `activity`, `timeEntries`); collaborator allowlist lives in `approvedUsers/{email}` and collaborator UI state in `users/{uid}/state/*`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run test`, `npm run test:rules`, `npm run build`, `npm run lint`; rules render: `npm run rules:render`.

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A–F** | Audit, Firebase Auth + allowlist, Firestore migration (Study/Money/Projects), Vercel + PWA, Money depth (Loans/Recurring/Time), Projects depth + Robustness, Vitest + mobile/dark pass + AI stub | ✅ Done |
| **Phase G1a** | Shared Projects top-level data layer (`projects/{id}`), transaction task numbering (`KEY-N`), Settings migration + verified old-copy cleanup, `firestore.rules` + `scripts/render-rules.mjs`, owner-only Money/Milestone links | ✅ Done |
| **Phase G1b** | Team panel (invite/capacity/role management), `approvedUsers` gate, AuthProvider allowlist expansion, projects-only route/provider isolation, automated Firestore Emulator rules tests (`npm run test:rules`) | ✅ Done |
| **Phase G2** | Task fields (`code`, `assigneeEmail`, `estimateMinutes`, `tags`), batched activity log + Activity tab comments, `/projects/tasks` (My Tasks), Board/List enrichment + assignee filter | ✅ Done |
| **Phase G3** | Time tracking (`users/{uid}/state/timer`, persistent shell bar, manual entry, weekly `/projects/time`, task time summary) & Day planner (`/projects/planner`) | ✅ Done |
| **Phase G4** | Inbox (`/projects/inbox`), Workload (`/projects/workload`), Reports (`/projects/reports`), Home dashboard additions (`PHASE_G_PLAN.md`) | ⏳ Next |

## What was completed in Phase G3

- **Pure time, timesheet & planner helpers (`src/lib/projects/time-utils.ts`, `src/lib/projects/time-utils.test.ts`, `src/data/projects/types.ts`)**:
  - Added `RunningTimerState`, `PlannerDayState`, `PlannerSettingsState`, `parseTimeDurationInput` (`1..1440` minutes), `computeTimerElapsed` (rounded up, min `1m`, `>12h` warning flag, `24h` Firestore cap), `formatStopwatch`, `getWeekDatesMonToSun`, `shiftWeekAnchor`, `buildWeeklyTimesheet`, `summarizeTaskTime`, and `summarizePlannerCapacity`.
- **Persistent Timer & Shell Bar (`src/data/projects/repository.ts`, `src/store/ProjectsProvider.tsx`, `src/components/projects/TimerBar.tsx`, `src/components/layout/AppShell.tsx`)**:
  - Synced active timers in `users/{uid}/state/timer` (`isApproved()` allows both full owners and invited collaborators across reloads/devices).
  - Stopping a timer writes one `timeEntries` doc, one `'time'` `activity` entry, and clears `users/{uid}/state/timer` in a single `writeBatch`.
  - Starting another timer prompts to stop & save the current one; sessions exceeding 12 hours prompt for confirmation before saving.
  - Added Start/Stop timer actions on `TaskCard`, Board list rows, `MyTasksPage`, and `TaskComposer`.
- **Manual Entries, Weekly Timesheet & Task Time Summary (`src/pages/projects/TimePage.tsx`, `src/components/projects/TimeEntryDialog.tsx`, `src/components/projects/TaskTimeSummary.tsx`)**:
  - Built `/projects/time` with Monday–Sunday weekly timesheet grid, week stepper, Project filter, Manager **My time / Team** toggle, manual entry modal, and entry edit/delete controls.
  - Member time queries always include `where('userEmail', '==', myEmail)` per Firestore rules; managers query `[weekStart, weekEnd]` directly.
  - Added task time logged vs estimate summary + over-estimate warning inside `TaskComposer`.
- **Day Planner (`src/pages/projects/PlannerPage.tsx`, `src/lib/modules.ts`, `src/App.tsx`)**:
  - Built `/projects/planner` storing daily plans in `users/{uid}/state/planner-YYYY-MM-DD` and daily capacity (default `6h`) in `users/{uid}/state/planner-settings`.
  - Added task picker (**Mine**, **Due today**, **Overdue**, **All open** + search), drag + menu (`Move up` / `Move down`) reordering, capacity bar, inline done toggle, and one-tap **Move unfinished to tomorrow**.

## Known issues / decisions to keep

1. `firestore.rules` keeps placeholder emails (`you@example.com`, `partner@example.com`); run `npm run rules:render` and publish `firestore.rules.publish` in Firebase Console when deploying updates.
2. `firebase-tools` is pinned to `^14.27.0` (OpenJDK 17 compatible).
3. Member `timeEntries` queries filter by `userEmail` alone and apply date/task filtering client-side so no composite Firestore index setup is required.

## Next

Say **"next"** when ready to proceed with **PHASE G4** (`PHASE_G_PLAN.md` section 7): client-derived Inbox (`/projects/inbox`), Manager Workload (`/projects/workload`), Time Reports (`/projects/reports`), and Home dashboard additions.

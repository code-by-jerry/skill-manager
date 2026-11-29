# Loop — Project Status

_Last updated: 2026-11-29 (Phase A complete)_

Loop is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`.
- Data: browser `localStorage` only (`loop-study-v1`, `loop-money-v1`, `loop-projects-v1`, `loop-theme`). No Firebase backend or auth yet.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ⬜ Next |
| **Phase C** | Swap the three repositories to Firestore; migrate local data | ⬜ Not started |
| **Phase D** | Deploy to Vercel; PWA basics | ⬜ Not started |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ⬜ Not started |
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Not started |

## What was completed through Phase A

- **Pre-existing build (Phases 1–3, audited in [`STATE_AUDIT.md`](STATE_AUDIT.md)):**
  - Study persists under `loop-study-v1` with derived skills/goals (`deriveSkill()`, `summarizeGoal()`), Skill/Milestone/Goal CRUD, hostname source auto-detect, `freeResource` flag, Bookmarks, Archive, Activity, and Settings screens.
  - Cross-module links: `projectId` on money entries, Transactions project filter, Project card/board spend panels, `milestoneId` on tasks, "Create task from milestone", `Learning` badge, milestone completion prompt, and combined Home dashboard at `/` (with Study dashboard at `/study`).
- **Phase A, Step A2 (completed 2026-11-29):**
  - Fixed cold-load `?newTask=<milestoneId>` race in `src/pages/projects/ProjectBoardPage.tsx` by waiting for Study's loading state to finish before stripping the URL parameter.
  - Updated `saveTask` and `moveTask` in `src/store/ProjectsProvider.tsx` to prompt `"Task done — tick the milestone too?"` only when transitioning into `'done'`, not when editing an already-`'done'` task.
  - Added the `Learning` badge to milestone-linked tasks in the "Next up" list on `src/pages/projects/ProjectsPage.tsx`.
  - Moved `activityEvents` and `dailyActivity` out of `src/data/mock.ts` into persisted `StudyState` (`loop-study-v1`) with `createEmptyStudyState()`, safe migration for existing `loop-study-v1` stores lacking those fields, and demo-only seed builders (`seedActivityEvents`, `seedDailyActivity` covering historical days prior to the event window).
  - Recorded `ActivityEvent` entries in `src/store/StudyStoreProvider.tsx` when items are completed, started, bookmarked, or studied (via Today's Focus), and derived `week`, `heatmap`, `streakDays`, `bestStreakDays`, and `todayMinutes` in `src/data/repository.ts` from the persisted events/state.
  - Added `stripUndefined()` in `src/data/clean.ts` and applied it before writes in all three repositories (`src/data/repository.ts`, `src/data/money/repository.ts`, `src/data/projects/repository.ts`).

## Known issues / decisions to keep

1. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
2. Cross-module data (`MoneyProvider` reading projects, `ProjectsProvider` reading money entries) loads on provider mount, so edits in one module reflect in the other after remounting (resolved with live Firestore listeners in Phase C).
3. `HomePage` "Upcoming EMIs" currently projects from the last `emi` money entry (`upcomingEmis()` in `aggregate.ts`); real loan schedule wiring lands in Phase E.
4. `Today` / month boundaries freeze at mount/load across Home, Study dashboard, and Money pages; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
5. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.
6. Deleting an item leaves its historical `ActivityEvent` records intact (displayed as "Removed item" on `/activity`).

## Exact next step

**PHASE B — Firebase setup and auth** (do not start until the owner says `"next"`):
1. **B1 (Owner prerequisites):** Create a Firebase project (free Spark plan), register a Web app, enable Google Auth, create Firestore (production mode), and supply `.env.local` values + `VITE_ALLOWED_EMAILS`.
2. **B2 (Implementation):** Install `firebase`, create `src/lib/firebase.ts` (persistent local cache + multi-tab manager), `.env.example`, `src/store/AuthProvider.tsx` (`useAuth`), `/login` page with allowlist enforcement, route guard, and sidebar/mobile avatar + Sign out action.
3. **B3 (Security rules):** Create `firestore.rules` restricting `users/{uid}/{document=**}` to allowlisted emails matching `request.auth.uid == uid`.

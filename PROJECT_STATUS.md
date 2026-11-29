# Loop — Project Status

_Last updated: 2026-11-29 (Phase C, Part 1 complete)_

Loop is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Firebase Auth + Cloud Firestore (`firebase`).
- Data: **Money** and **Projects** persist in Cloud Firestore under `users/{uid}/...` with `persistentLocalCache`; **Study** still lives in `localStorage` (`loop-study-v1`) until Phase C Part 2. Theme preference lives in `loop-theme`.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Part 1: Money & Projects Firestore repositories, listeners, optimistic mutations | ✅ Done |
| **Phase C** | Part 2: Study Firestore repository, Settings data tools & localStorage/JSON migration | ⬜ Next |
| **Phase D** | Deploy to Vercel; PWA basics | ⬜ Not started |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ⬜ Not started |
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Not started |

## What was completed in Phase C, Part 1

- **Money Firestore repository (`src/data/money/repository.ts`):**
  - Reads/writes `users/{uid}/moneyEntries/{id}` using `auth.currentUser.uid`, `stripUndefined()`, `'YYYY-MM-DD'` dates, and ISO `createdAt` strings.
  - Exposes `subscribe(onChange, onError, sinceDate)` (defaulting to the last 13 months via `defaultMoneyWindowStart()`), `add`, `update`, `remove`, and bounded `loadOlder(beforeDate)`. Removed simulated latency and auto-seeding.
- **Projects Firestore repository (`src/data/projects/repository.ts`):**
  - Reads/writes `users/{uid}/projects/{id}` and `users/{uid}/tasks/{id}` (with embedded `subtasks`).
  - Exposes `projects.{subscribe, add, update, remove}` and `tasks.{subscribe, add, update, remove}`; `projects.remove()` deletes the project and all its linked tasks via chunked `writeBatch` commits. Removed simulated latency and auto-seeding.
- **Single-listener providers & optimistic mutations:**
  - Mounted `MoneyProvider` and `ProjectsProvider` once inside `RequireAuth` in `src/App.tsx` (with pathname-guarded `N` shortcuts) so there is exactly one `onSnapshot` listener per collection (`moneyEntries`, `projects`, `tasks`), unsubscribed on unmount.
  - Replaced `useEffect` full-snapshot saves with immediate optimistic state updates, non-blocking Firestore writes, and per-item rollback + error toast (`notify(..., 'error')` in `ComposerProvider.tsx`) on failure.
  - Updated `HomeProvider.tsx` to read directly from `useMoney()` and `useProjects()` with zero independent Firestore calls, and updated `MoneyComposer.tsx` and `MoneyTransactionsPage.tsx` to read `projects` from `useProjects()`.
- **Reports & Settings:**
  - Wired `loadOlderEntries()` and a clear `"Loading older entries…"` state on `MoneyReportsPage.tsx` (with `24m` range and explicit `"Load older"` action).
  - Added a `"Cloud sync"` indicator card to `SettingsPage.tsx` displaying the signed-in email and live online/offline status.

## Known issues / decisions to keep

1. **Study stays on `localStorage` (`loop-study-v1`)** until Phase C Part 2; local browser data import (`loop-money-v1`, `loop-projects-v1`, `loop-study-v1`), demo-data loader, clear-all, and JSON export/import also land in Part 2.
2. `firestore.rules` in the repo contains the user's allowlisted emails — keep `.env.local` untracked and verify rules are published in Firebase Console.
3. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
4. `HomePage` "Upcoming EMIs" projects from the last `emi` money entry (`upcomingEmis()`); real loan schedule wiring lands in Phase E.
5. `Today` / month boundaries freeze at mount/load; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
6. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.

## Exact next step

**PHASE C, PART 2 — Study on Firestore & data migration** (do not start until the owner says `"next"`):
1. Swap `src/data/repository.ts` (`studyApi`) to Cloud Firestore under `users/{uid}/...` (`learningItems`, `skills`, `milestones`, `goals`, `focusTasks`, `activityEvents`, `meta/settings`, `meta/migration`), starting new accounts empty with zero auto-seeding.
2. Update `StudyStoreProvider.tsx` to use Firestore listeners/mutations with optimistic rollback instead of whole-state `localStorage` saves.
3. Add explicit **Load demo data**, **Clear all data**, **Import data from this browser** (`loop-money-v1`, `loop-projects-v1`, `loop-study-v1` -> Firestore idempotently with batched writes), and **Export / Import JSON backup** in `SettingsPage.tsx`.

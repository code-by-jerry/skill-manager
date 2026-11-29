# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase F, Part 1 complete)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Firebase Auth + Cloud Firestore (`firebase`), `vite-plugin-pwa`.
- Data: **Study**, **Money** (entries, loans, recurring rules), and **Projects** all persist in Cloud Firestore under `users/{uid}/...` with `persistentLocalCache`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Part 1 & Part 2: Money, Projects & Study on Firestore + Settings data tools | ✅ Done |
| **Phase D** | Deploy to Vercel; PWA manifest, app-shell SW, reload prompt, `/share` target | ✅ Done |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ✅ Done |
| **Phase F (Part 1)** | Projects depth + robustness (edit/archive/filters/quick-add, ErrorBoundary, lazy routes, focus trap, live midnight clock, 0 lint warnings) | ✅ Done |
| **Phase F (Part 2)** | Vitest unit tests (`aggregate`, `loans`, Study progress), 375px/768px & dark-mode pass, final cleanup | ⬜ Next |

## What was completed in Phase F, Part 1

- **Projects depth**:
  - Added project edit (`name`, `description`, `color`, `status`, `dueDate`), archive/restore (`archived` flag + `"Archived"` section on [`src/pages/projects/ProjectsPage.tsx`](src/pages/projects/ProjectsPage.tsx)), and delete confirmation displaying exact linked task counts (`deleteProject` batched write in `projectsApi`).
  - Added `ConfirmDialog` confirmation on task delete from both [`src/pages/projects/ProjectBoardPage.tsx`](src/pages/projects/ProjectBoardPage.tsx) (`TaskCard` and List row menu) and [`src/components/projects/TaskComposer.tsx`](src/components/projects/TaskComposer.tsx).
  - Added task search (title/notes) plus priority, status, and due filters (`Today`, `This week`, `Overdue`, `No date`) across Board and List views, per-column title quick-add (`Enter` to save), and touch-friendly card/list menus (disabling coarse-pointer HTML5 drag so menus handle moves cleanly).
- **Robustness**:
  - Added [`src/components/ui/error-boundary.tsx`](src/components/ui/error-boundary.tsx) wrapping the app root in [`src/App.tsx`](src/App.tsx) and resetting per route inside [`src/components/layout/AppShell.tsx`](src/components/layout/AppShell.tsx).
  - Converted all 21 route pages in [`src/App.tsx`](src/App.tsx) to `React.lazy` + `Suspense` skeletons (reducing main JS entry chunk from `1,307.14 kB` / `367.26 kB` gzip to `1,042.84 kB` / `313.77 kB` gzip).
  - Added [`src/lib/useDialogFocus.ts`](src/lib/useDialogFocus.ts) with `Tab`/`Shift+Tab` focus trap, body scroll lock, Escape handling, and focus restoration across all 10 dialogs and drawers.
  - Added [`src/store/ClockProvider.tsx`](src/store/ClockProvider.tsx) (`useClock()`) refreshing `today` at local midnight and on tab focus/visibility across Home, Study, Money, and Projects.
- **Small gaps & lint cleanup**:
  - Added `bookmarkNote` input in [`src/components/learning/ItemComposer.tsx`](src/components/learning/ItemComposer.tsx) and persisted it via `StudyStoreProvider.saveItem`.
  - Removed all 3 `eslint-disable-next-line` comments (`ItemComposer`, `MoneyComposer`, `TaskComposer`) via mount-keyed inner panels, and fixed all remaining warnings (`oxlint` now passes with **0 warnings and 0 errors**).

## Known issues / decisions to keep

1. `firestore.rules` in the repo contains the user's allowlisted emails — keep `.env.local` untracked and ensure published rules in Firebase Console match `firestore.rules`.
2. Main JS entry bundle remains ~`1,042.84 kB` (`313.77 kB` gzip) because Firebase SDK (`auth` + `firestore`), React, and providers load eagerly for auth/shell.
3. No automated unit tests yet — lands in Phase F Part 2.

## Exact next step

**PHASE F, PART 2 — Tests, mobile/dark pass, final cleanup** (do not start until the owner says `"next"`):
1. Install `vitest` and add unit tests (`npm run test`) for `src/lib/money/aggregate.ts`, Study skill/milestone progress & streak derivation, and `src/lib/money/loans.ts`.
2. Visual pass across routes at 375px and 768px widths and in dark mode; fix any layout/overflow issues.
3. Final `npm run build`, `npm run lint`, and `npm run test` verification and cleanup (including retiring/updating `ANTIGRAVITY_PLAN.md` if appropriate).

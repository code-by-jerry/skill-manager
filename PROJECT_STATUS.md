# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase F, Part 2 complete — all planned phases complete)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Vitest `5.1.2`, Firebase Auth + Cloud Firestore (`firebase`), `vite-plugin-pwa`.
- Data: **Study**, **Money** (entries, loans, recurring rules), and **Projects** all persist in Cloud Firestore under `users/{uid}/...` with `persistentLocalCache`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run test`, `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Part 1 & Part 2: Money, Projects & Study on Firestore + Settings data tools | ✅ Done |
| **Phase D** | Deploy to Vercel; PWA manifest, app-shell SW, reload prompt, `/share` target | ✅ Done |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ✅ Done |
| **Phase F (Part 1)** | Projects depth + robustness (edit/archive/filters/quick-add, ErrorBoundary, lazy routes, focus trap, live midnight clock, 0 lint warnings) | ✅ Done |
| **Phase F (Part 2)** | Vitest unit tests, code-level mobile & dark-mode pass (`MOBILE_DARK_CHECKLIST.md`), AI stub, final doc & rules cleanup | ✅ Done |

## What was completed in Phase F, Part 2

- **Unit tests (Vitest, 19 tests across 4 files, verified in both `TZ=Asia/Kolkata` and `TZ=UTC`)**:
  - Added `"test"` (`vitest run`) and `"test:watch"` (`vitest`) scripts to [`package.json`](package.json).
  - [`src/lib/money/aggregate.test.ts`](src/lib/money/aggregate.test.ts): `totalsFor`, `compareEntriesWithinDay`, `groupByDate`, `spendBreakdown`, `nonSpendOutBreakdown`, `methodSplit`, `incomeBreakdown`, `peopleLedger`, `monthlyTrend`, `categoryMatrix`, `dailySeries`, `inRange`, `entriesOn`, and `upcomingEmis`.
  - [`src/lib/money/loans.test.ts`](src/lib/money/loans.test.ts): `clampedMonthDate` (Feb 28/29/Apr 30), `nextLoanDueDate`, `remainingLoanAmount`, `loanProgressPercent`, `loanDaysAway`, `canMarkLoanEmiPaid` double-mark guard, and `isRecurringDue`.
  - [`src/lib/skills.test.ts`](src/lib/skills.test.ts): `deriveSkill` (60/40 weight + fallbacks), `summarizeGoal`, `skillWeeks`, and `buildDashboard` (empty account zero streaks/charts vs active streaks/week/heatmap).
  - [`src/data/backup.test.ts`](src/data/backup.test.ts): pure JSON backup and `localStorage` snapshot validation (`parseJsonBackup`, `validateStudySnapshot`, `validateMoneySnapshot`, `validateProjectsSnapshot`) + untouched demo detection and idempotent IDs.
  - Note: Made `buildDashboard` and `skillWeeks` accept an optional `referenceDate` (wired to `useClock().todayDate` in `StudyStoreProvider` and `SkillDetailPage`) so Study charts/streaks also refresh at midnight/focus cleanly.
- **Mobile & dark-mode pass**:
  - Wrapped narrow-phone tables (`MoneyReportsPage` 5-col trend table, `MoneyWeeklyPage` week days table) in `overflow-x-auto`, tightened `MoneyMonthlyPage` calendar padding at 375px and wired its Today cell highlight to `useClock().today`.
  - Disabled HTML5 drag on coarse-pointer touch screens in `LearningBoard`, made the unbookmarked Bookmark icon visible (`opacity-100 sm:opacity-0`) with `size-9 sm:size-7` tap targets in `LearningCard`, and added `useDialogFocus` + viewport `max-h` scrolling to Settings modals (`DataToolsSection`) and centered project/skill/milestone dialogs.
  - Documented every route in [`MOBILE_DARK_CHECKLIST.md`](MOBILE_DARK_CHECKLIST.md).
- **Final cleanup & AI extension stub**:
  - Added [`src/lib/ai/client.ts`](src/lib/ai/client.ts) (`suggest`, `rewrite`, `chat` throwing `"Not enabled."`) and `VITE_AI_ENABLED=false` in [`.env.example`](.env.example).
  - Updated [`README.md`](README.md), [`AGENTS.md`](AGENTS.md), [`ANTIGRAVITY_PLAN.md`](ANTIGRAVITY_PLAN.md), [`src/lib/money/export.ts`](src/lib/money/export.ts), and [`src/data/mock.ts`](src/data/mock.ts) for consistent **Daily Jam** naming, completed Phase A–F tracking, and Future work notes.
  - Replaced real emails in committed [`firestore.rules`](firestore.rules) with placeholders (`you@example.com`, `partner@example.com`); published Firebase Console rules remain unaffected.

## Known issues / decisions to keep

1. `firestore.rules` in git now uses placeholder emails — keep your real allow-listed emails in Firebase Console and `.env.local` (untracked).
2. Live mobile/dark visual checks on physical phones and production Vercel + OAuth verification remain on [`MOBILE_DARK_CHECKLIST.md`](MOBILE_DARK_CHECKLIST.md) and [`README.md`](README.md).
3. Main JS entry chunk (~`1.04 MB` / `313 kB` gzip) includes the Firebase SDK eagerly; splitting Firebase out is tracked under Future work in [`ANTIGRAVITY_PLAN.md`](ANTIGRAVITY_PLAN.md).

## Next

All planned phases (**A–F**) are complete. See [`ANTIGRAVITY_PLAN.md`](ANTIGRAVITY_PLAN.md) section 10 (**Future work**) for optional next enhancements, and walk through [`MOBILE_DARK_CHECKLIST.md`](MOBILE_DARK_CHECKLIST.md) + the post-deploy checklist in [`README.md`](README.md) on your phone and Vercel deployment.

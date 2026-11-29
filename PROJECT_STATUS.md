# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase E complete)_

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
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Next |

## What was completed in Phase E

- Added **Loans & EMIs**:
  - `Loan` and `LoanDraft` types in [`src/data/money/types.ts`](src/data/money/types.ts) plus pure schedule/clamping helpers in [`src/lib/money/loans.ts`](src/lib/money/loans.ts).
  - [`src/data/money/loansRepository.ts`](src/data/money/loansRepository.ts) storing loans at `users/{uid}/loans/{id}` with bounded query (`orderBy('createdAt', 'desc')`, `limit(200)`) and atomic `writeBatch` operations (`markEmiPaid` and `removeEntryWithLoanRollback`).
  - Wired `loans` into [`src/store/MoneyProvider.tsx`](src/store/MoneyProvider.tsx) (optimistic mutations + rollback/toast; deleting a linked `emi` entry decrements `paidEmis` and reopens closed loans when needed).
  - Built [`src/pages/money/MoneyLoansPage.tsx`](src/pages/money/MoneyLoansPage.tsx) and [`src/components/money/LoanDialog.tsx`](src/components/money/LoanDialog.tsx) at `/money/loans` with active/closed sections, progress bars, remaining balance, next due date, `"Mark EMI paid"` (double-mark guarded per due/current month), and delete confirmation.
  - Updated `upcomingEmis()` in [`src/lib/money/aggregate.ts`](src/lib/money/aggregate.ts) and wired [`src/pages/HomePage.tsx`](src/pages/HomePage.tsx) `"Upcoming EMIs"` card directly to real active loans (next 7 days + overdue).
- Added **Recurring entries**:
  - `RecurringEntry` and `RecurringDraft` types + [`src/data/money/recurringRepository.ts`](src/data/money/recurringRepository.ts) at `users/{uid}/recurring/{id}` with chunked `writeBatch` generation.
  - Built [`src/pages/money/MoneyRecurringPage.tsx`](src/pages/money/MoneyRecurringPage.tsx) and [`src/components/money/RecurringDialog.tsx`](src/components/money/RecurringDialog.tsx) at `/money/recurring`, added `"Due now"` confirmation banner on [`src/pages/money/MoneyOverviewPage.tsx`](src/pages/money/MoneyOverviewPage.tsx), and added recurring due count badge on [`src/pages/HomePage.tsx`](src/pages/HomePage.tsx). Nothing generates silently.
- Added optional `time` (`HH:mm`) on `MoneyEntry`, input in [`src/components/money/MoneyComposer.tsx`](src/components/money/MoneyComposer.tsx), time display in [`src/components/money/MoneyEntryRow.tsx`](src/components/money/MoneyEntryRow.tsx), and chronological `compareEntriesWithinDay` sorting (untimed entries last) in Transactions (`groupByDate`) and [`src/pages/money/MoneyDailyPage.tsx`](src/pages/money/MoneyDailyPage.tsx).
- Separated `nonSpendOutBreakdown` (`"Cash out (not spending)"`) from real spending in `"Where it went"` on Overview and Weekly, and added a net-cash vs savings-rate explanation on Overview.
- Updated [`src/data/backup.ts`](src/data/backup.ts) and [`src/data/money/mock.ts`](src/data/money/mock.ts) so JSON export/import, Clear all my data, and demo data (`2` demo loans) include `loans` and `recurring`.

## Known issues / decisions to keep

1. `firestore.rules` in the repo contains the user's allowlisted emails — keep `.env.local` untracked and ensure published rules in Firebase Console match `firestore.rules`.
2. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
3. Firestore index note: `loans` and `recurring` queries filter/order single-collection `orderBy('createdAt', 'desc')` (single-field automatic index in Firestore); existing `moneyEntries` queries use single-field `date` index.
4. `Today` / month boundaries freeze at mount/load; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
5. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.

## Exact next step

**PHASE F — Projects depth & quality pass** (do not start until the owner says `"next"`):
1. Due-date views (`Today`, `This week`, `Overdue`) and quick-add task input on `ProjectBoardPage`, plus drag/drop + menu reordering reliability.
2. App-level React `ErrorBoundary`, `vitest` setup, and unit tests for `aggregate.ts`, `loans.ts`, and Study progress/streak logic.
3. Full responsive pass (375px / 768px / desktop, light & dark modes) and final cleanup.

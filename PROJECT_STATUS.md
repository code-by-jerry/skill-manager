# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase C complete)_

Daily Jam (formerly Loop) is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Firebase Auth + Cloud Firestore (`firebase`).
- Data: **Study**, **Money**, and **Projects** all persist in Cloud Firestore under `users/{uid}/...` with `persistentLocalCache`. Only theme preference (`loop-theme`) remains in `localStorage` (plus a read-only browser import tool for the legacy `loop-*-v1` keys).
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Part 1: Money & Projects Firestore repositories, listeners, optimistic mutations | ✅ Done |
| **Phase C** | Part 2: Study Firestore repository, Settings data tools & localStorage/JSON migration | ✅ Done |
| **Phase D** | Deploy to Vercel; PWA basics | ⬜ Next |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ⬜ Not started |
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Not started |

## What was completed in Phase C, Part 2

- **Study Firestore repository (`src/data/repository.ts`):**
  - Replaced `localStorage` with Firestore collections under `users/{uid}/`: `learningItems`, `skills`, `milestones`, `goals`, `focusTasks`, `activityEvents`, and `meta/settings` (using entity `id` as document ID, `stripUndefined()`, and chunked `writeBatch` commits for `items.remove` and `skills.remove`).
  - `buildDashboard()` derives week chart, heatmap, and streaks strictly from persisted `activityEvents` (no `dailyActivity` dependency).
- **StudyStoreProvider & ToastProvider (`src/store/StudyStoreProvider.tsx`, `src/store/ToastProvider.tsx`):**
  - Replaced `localStorage` save effects with 7 `onSnapshot` listeners (unsubscribed on unmount) and optimistic per-item mutations with rollback + error toast (`ToastProvider`) on failure.
  - Derived `UserProfile` (`name`, `firstName`, `initials`, `email`) from the signed-in Firebase user and moved editable `role` into `UserSettings` (`meta/settings`).
  - Removed all auto-seeding so new accounts start completely empty across every Study, Money, Projects, and Home view.
- **Settings Data tools (`src/data/backup.ts`, `src/components/settings/DataToolsSection.tsx`, `src/pages/SettingsPage.tsx`):**
  - **Load demo data** (tags seeded docs with `demo: true`, checks for existing data and requires extra confirmation if non-empty) and **Remove demo data** (queries `where('demo', '==', true)` across collections and deletes via chunked `writeBatch`).
  - **Import data from this browser** (reads `loop-study-v1`, `loop-money-v1`, `loop-projects-v1`, validates shapes, flags untouched demo data, lets you select modules, uses original IDs for idempotency with progress indicator, preserves `localStorage`, and writes `meta/migration`).
  - **Export all data (JSON)** and **Import from JSON backup** (validated, confirmed overwrite using original document IDs).
  - **Clear all my data** behind typed `DELETE` confirmation using chunked `writeBatch` commits.

## Known issues / decisions to keep

1. `firestore.rules` in the repo contains the user's allowlisted emails — keep `.env.local` untracked and ensure published rules in Firebase Console match `firestore.rules`.
2. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
3. `HomePage` "Upcoming EMIs" projects from the last `emi` money entry (`upcomingEmis()`); real loan schedule wiring lands in Phase E.
4. `Today` / month boundaries freeze at mount/load; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
5. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.

## Exact next step

**PHASE D — Deploy (Vercel) and PWA** (do not start until the owner says `"next"`):
1. Add `vercel.json` SPA rewrite (`/(.*) -> /index.html`).
2. Deploy to Vercel with all `VITE_*` env variables configured, and add the Vercel domain to Firebase Console → Authentication → Settings → **Authorized domains**.
3. Add PWA `manifest.webmanifest` (icons, `display: standalone`, tokens-based theme/background colors), service worker / offline app-shell caching, and optional `/share` target.
4. Finalize `README.md` with deployment instructions.

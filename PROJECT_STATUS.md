# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase D complete)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Firebase Auth + Cloud Firestore (`firebase`), `vite-plugin-pwa`.
- Data: **Study**, **Money**, and **Projects** all persist in Cloud Firestore under `users/{uid}/...` with `persistentLocalCache`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Part 1 & Part 2: Money, Projects & Study on Firestore + Settings data tools | ✅ Done |
| **Phase D** | Deploy to Vercel; PWA manifest, app-shell SW, reload prompt, `/share` target | ✅ Done |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ⬜ Next |
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Not started |

## What was completed in Phase D

- Added [`vercel.json`](vercel.json) SPA rewrite to `/index.html` while keeping `assets/`, `icons/`, `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `registerSW.js`, and `favicon.svg` directly servable.
- Added `vite-plugin-pwa` in [`vite.config.ts`](vite.config.ts) with `registerType: 'prompt'`, `devOptions.enabled: false`, app-shell precaching only (no Firestore or Firebase Auth caching), `Daily Jam` web manifest (`standalone`, `#f6f6f2` colors, 192×192, 512×512, and 512×512 maskable icons in [`public/icons/`](public/icons/)), and `share_target` pointing to `/share`.
- Added `apple-touch-icon` and mobile-web-app meta tags in [`index.html`](index.html), plus [`src/vite-env.d.ts`](src/vite-env.d.ts).
- Added [`src/components/pwa/PwaUpdatePrompt.tsx`](src/components/pwa/PwaUpdatePrompt.tsx) displaying a non-blocking `"New version available — Reload"` toast when a new service worker is waiting.
- Added [`src/pages/SharePage.tsx`](src/pages/SharePage.tsx) at `/share` inside `RequireAuth`, preserving shared query params across login redirects and opening `ItemComposer` prefilled with the shared URL/title and source auto-detection.
- Created [`DEPLOY.md`](DEPLOY.md) and updated [`README.md`](README.md).

## Known issues / decisions to keep

1. `firestore.rules` in the repo contains the user's allowlisted emails — keep `.env.local` untracked and ensure published rules in Firebase Console match `firestore.rules`.
2. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
3. `HomePage` "Upcoming EMIs" projects from the last `emi` money entry (`upcomingEmis()`); real loan schedule wiring lands in Phase E.
4. `Today` / month boundaries freeze at mount/load; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
5. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.

## Exact next step

**PHASE E — Money depth** (do not start until the owner says `"next"`):
1. `Loan` entity + Firestore repository (`users/{uid}/loans/{id}`) and `/money/loans` screen (`x of y EMIs paid`, remaining amount, next due date, progress bar).
2. `"Mark EMI paid"` action creating a linked `emi` money entry (`loanId`) and incrementing/auto-closing the loan; wire Home `"Upcoming EMIs"` card to real loan data.
3. Monthly recurring entries (`recurring` collection) with a `"Due now"` banner that generates entries on confirm.
4. Optional `time` (`HH:mm`) field on money entries, chronological sorting in Daily and Transactions, and Money copy clarifications (`"cash out vs spending"`, `"net cash vs savings rate"`).

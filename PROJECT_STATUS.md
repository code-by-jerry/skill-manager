# Loop — Project Status

_Last updated: 2026-11-29 (Phase B complete)_

Loop is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Firebase Auth + Firestore SDK (`firebase`).
- Data: currently still browser `localStorage` (`loop-study-v1`, `loop-money-v1`, `loop-projects-v1`, `loop-theme`) behind repository interfaces; Firebase Auth gate is live.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker (`ANTIGRAVITY_PLAN.md`)

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A** | Audit actual state (`A1`); fix Phase 3 edge cases & make Study activity real (`A2`) | ✅ Done |
| **Phase B** | Firebase project wiring, Google login, allowlist, Firestore rules | ✅ Done |
| **Phase C** | Swap the three repositories to Firestore; migrate local data | ⬜ Next |
| **Phase D** | Deploy to Vercel; PWA basics | ⬜ Not started |
| **Phase E** | Money depth (loans/EMI, recurring, time field, copy fixes) | ⬜ Not started |
| **Phase F** | Projects depth + quality pass (tests, error boundary, mobile) | ⬜ Not started |

## What was completed in Phase B

- Installed `firebase` and created [`src/lib/firebase.ts`](src/lib/firebase.ts) initializing Firebase App, Auth, and Firestore with `persistentLocalCache` + `persistentMultipleTabManager()` (and HMR-safe `getApps()` handling).
- Added runtime env validation (`missingFirebaseEnvKeys`) and [`src/components/auth/FirebaseConfigError.tsx`](src/components/auth/FirebaseConfigError.tsx) to show a clear screen naming any missing `VITE_FIREBASE_*` variable.
- Added [`.env.example`](.env.example) (all variable names, empty values) and verified `.env.local` is ignored in [`.gitignore`](.gitignore).
- Implemented [`src/store/auth-context.ts`](src/store/auth-context.ts) and [`src/store/AuthProvider.tsx`](src/store/AuthProvider.tsx) (`useAuth()`, `signInWithPopup`, `signOut`, case-insensitive `VITE_ALLOWED_EMAILS` allowlist, and clear handling for `auth/popup-blocked`, `auth/popup-closed-by-user`, `auth/unauthorized-domain`, and disallowed accounts).
- Built Google-only [`src/pages/LoginPage.tsx`](src/pages/LoginPage.tsx) and wrapped the app shell in `RequireAuth` inside [`src/App.tsx`](src/App.tsx) so signed-out users redirect to `/login` and return to their original route after login.
- Added [`src/components/layout/UserAvatar.tsx`](src/components/layout/UserAvatar.tsx) and wired the signed-in user's name/avatar and Sign out action into [`src/components/layout/Sidebar.tsx`](src/components/layout/Sidebar.tsx) and [`src/components/layout/MobileHeader.tsx`](src/components/layout/MobileHeader.tsx).
- Created [`firestore.rules`](firestore.rules) (`allowedEmail()` with `email_verified == true` + email allowlist + `request.auth.uid == uid`, deny everything else) and documented rules deployment and Vercel authorized domains in [`README.md`](README.md).
- Repositories and data layer were left untouched (`localStorage` continues to back all modules after sign-in).

## Known issues / decisions to keep

1. **Manual owner action before Phase C:** Replace placeholder emails in `firestore.rules` and publish them in **Firebase Console → Firestore Database → Rules**.
2. All module data still lives in browser `localStorage` until Phase C swaps the repositories to Firestore.
3. `bookmarkNote` renders on `/bookmarks`, but `ItemComposer` has no input field for it yet.
4. Cross-module data (`MoneyProvider` reading projects, `ProjectsProvider` reading money entries) loads on provider mount until live Firestore listeners land in Phase C.
5. `HomePage` "Upcoming EMIs" projects from the last `emi` money entry (`upcomingEmis()`); real loan schedule wiring lands in Phase E.
6. `Today` / month boundaries freeze at mount/load; no error boundary, no route-level `React.lazy` splitting, no focus trap in dialogs, and no unit tests yet (Phase F).
7. Three existing `eslint-disable-next-line react-hooks/exhaustive-deps` comments remain untouched in `ItemComposer.tsx`, `MoneyComposer.tsx`, and `TaskComposer.tsx`.

## Exact next step

**PHASE C — Firestore repositories and data migration** (do not start until the owner says `"next"`):
1. Map all collections under `users/{uid}/...` (`moneyEntries`, `projects`, `tasks`, `learningItems`, `skills`, `milestones`, `goals`, `focusTasks`, `activityEvents`, `meta/settings`, `meta/migration`).
2. Swap `studyApi`, `moneyApi`, and `projectsApi` to Firestore while preserving repository signatures (bounded queries, batched writes, `onSnapshot` where appropriate, `stripUndefined`).
3. Keep new accounts empty (no auto-seeding), add explicit "Load demo data" / "Clear all data" / one-time localStorage import (`loop-money-v1`, `loop-projects-v1`, `loop-study-v1`) / JSON export & import in Settings.

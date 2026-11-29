# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase G1b complete — Team management, invites, access control & Firestore rules tests)_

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
| **Phase G2** | Task detail (`code`, assignee, tags, estimate, comments/activity), My Tasks, board assignee filter (`PHASE_G_PLAN.md`) | ⏳ Next |
| **Phase G3–G4** | Time tracking, Day planner, Inbox, Workload, Reports (`PHASE_G_PLAN.md`) | ⏳ Pending |

## What was completed in Phase G1b

- **Auth & Projects-Only Isolation (`src/lib/auth/allowlist.ts`, `src/store/AuthProvider.tsx`, `src/App.tsx`, `src/components/layout/`, `src/pages/SettingsPage.tsx`)**:
  - Updated `AuthProvider` to expose `isFullUser`, allowing `VITE_ALLOWED_EMAILS` accounts as full users and checking `approvedUsers/{email}` for invited collaborators (signing out uninvited accounts with `"Your account has not been invited to any project."`).
  - Excluded `StudyStoreProvider`, `ComposerProvider`, `MoneyProvider`, and `MoneyComposer` for non-full collaborators via `useOptionalStudy()`, `useOptionalMoney()`, and `useToast()`.
  - Hid the module switcher in `Sidebar` and redirected projects-only users away from `/`, `/study`, `/learning`, `/skills*`, `/bookmarks`, `/archive`, `/activity`, `/share`, and `/money*` to `/projects`; scoped `SettingsPage` for collaborators to Appearance, read-only Profile, Cloud sync, and an access notice.
- **Team Panel & Role Permissions UI (`src/components/projects/ProjectTeamDialog.tsx`, `src/lib/projects/shared.ts`, `src/data/projects/repository.ts`, `src/store/ProjectsProvider.tsx`, `src/pages/projects/`, `src/components/projects/TaskCard.tsx`, `src/components/projects/TaskComposer.tsx`)**:
  - Added `ProjectTeamDialog` accessible from project cards (`Manage team` / `View team`) and the Board header (`Team (N)`), with copyable project link (`"Ask them to sign in with this exact Google account."`), email/duplicate/25-person validation, display name & weekly capacity editing, and safe `approvedUsers/{email}` writes before updating project `team`/`managers`/`participants` together.
  - Enforced owner-only Manager management and full-user-only Manager eligibility in the UI (`VITE_ALLOWED_EMAILS`), kept the owner locked, separated `"My projects"` and `"Shared with me"` on `/projects` with role badges (`Owner`/`Manager`/`Member`), hid edit/archive/delete controls by role, gated task delete by manager/creator, and handled `permission-denied` cleanly.
- **Automated Firestore Security Rules Tests (`tests/rules/firestore.rules.test.ts`, `firebase.json`, `scripts/render-rules.mjs`)**:
  - Added `firebase.json` (Firestore Emulator config on `127.0.0.1:8080`), extracted `renderRulesFromTemplate` in `scripts/render-rules.mjs` so rules tests execute directly against rendered `firestore.rules` with zero duplication, and added `npm run test:rules` (pinned `firebase-tools@14.27.0` for Java 17 compatibility).
  - Verified full coverage of owner/manager/member/stranger permissions, `approvedUsers` isolation, `users/{uid}/state/*` privacy, manager subset & full-user invariants, task immutability & wrong-number checks, G1a migration order, `participants` & `timeEntries` query constraints, and 50+ chunked child deletion.
- **Docs & Unit Tests (`README.md`, `src/lib/projects/shared.test.ts`, `src/lib/auth/allowlist.test.ts`)**:
  - Updated `README.md` to replace `allowedEmail()` references with `npm run rules:render` (`firestore.rules.publish`), shared projects/team docs, and the 3-account post-deploy verification checklist.

## Known issues / decisions to keep

1. `firestore.rules` in git keeps placeholder emails (`you@example.com`, `partner@example.com`); run `npm run rules:render` and publish `firestore.rules.publish` in Firebase Console before testing with real Google accounts.
2. `firebase-tools` is pinned to `^14.27.0` (instead of v15+) because the workstation runs OpenJDK 17 (`firebase-tools@15` requires JDK 21+).
3. Removing an invited user from a project removes them from `participants` immediately (revoking access to that project); their `approvedUsers/{email}` entry is retained unless cleared by a full user so other project invites aren't broken.

## Next

Say **"next"** when ready to proceed with **PHASE G2** (`PHASE_G_PLAN.md` section 7): task `code`, `assigneeEmail`, `estimateMinutes`, `tags`, transactional activity log + comments, and `/projects/tasks` (My Tasks).

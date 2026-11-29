# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase G1a complete — Shared Projects data layer, migration & rules)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Vitest `5.1.2`, Firebase Auth + Cloud Firestore (`firebase`), `vite-plugin-pwa`.
- Data: **Study** and **Money** live under `users/{uid}/...`; **Projects** live in top-level `projects/{id}` (+ subcollections `tasks`, `activity`, `timeEntries`) with `persistentLocalCache`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run test`, `npm run build`, `npm run lint`; rules render: `npm run rules:render`.

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A–F** | Audit, Firebase Auth + allowlist, Firestore migration (Study/Money/Projects), Vercel + PWA, Money depth (Loans/Recurring/Time), Projects depth + Robustness, Vitest + mobile/dark pass + AI stub | ✅ Done |
| **Phase G1a** | Shared Projects top-level data layer (`projects/{id}`), transaction task numbering (`KEY-N`), Settings migration + verified old-copy cleanup, `firestore.rules` + `scripts/render-rules.mjs`, owner-only Money/Milestone links | ✅ Done |
| **Phase G1b** | Team panel (invite/capacity/role management), `approvedUsers` gate, AuthProvider allowlist expansion, team access-control tests | ⏳ Next |
| **Phase G2+** | Task detail (`code`, assignee, tags, estimate, comments/activity), My Tasks & Team workload, Project time tracking (`PHASE_G_PLAN.md`) | ⏳ Pending |

## What was completed in Phase G1a

- **Shared Projects data layer (`src/data/projects/`, `src/lib/projects/shared.ts`)**:
  - Updated `Project` (`key`, `nextTaskNumber`, `ownerUid`, `ownerEmail`, `team`, `managers`, `participants`, `updatedAt`) and `ProjectTask` (`code`, `number`, `estimateMinutes`, `tags`, `assigneeEmail`, `createdByEmail`, `updatedAt`), plus `TaskActivity` and `ProjectTimeEntry` types.
  - Replaced `users/{uid}/projects|tasks` repository calls with top-level `projects/{id}` queries (`where('participants', 'array-contains', email)`) and per-project `tasks` subcollection listeners.
  - Added Firestore `runTransaction` task creation allocating sequential `number` / `code` (`KEY-N`) and writing an atomic `created` entry to `projects/{id}/activity`. Offline new-task creation fails cleanly without inventing duplicate codes.
  - Kept bulk deletes removing subcollection docs first (`<= 20` per batch) and deleting `projects/{id}` last.
- **Migration & Backup (`src/data/projects/migration.ts`, `src/data/backup.ts`, `src/components/settings/DataToolsSection.tsx`)**:
  - Added Settings → Data → **"Move my projects to shared projects"** with count preview, progress bar, idempotent project-first → tasks-in-batches → `nextTaskNumber` writes, `meta/migration.projectsMigrated` flag, and a separate confirmed **"Delete old copies"** button enabled only after verification matches counts.
  - Updated JSON export (`version: 2`), JSON import, browser import, demo data, and Clear All Data to use project-first shared writes/owned-only cleanup without disturbing collaborator projects.
- **Firestore rules & rendering (`firestore.rules`, `scripts/render-rules.mjs`, `package.json`, `.gitignore`)**:
  - Added top-level `projects/{id}` (`tasks`, `activity`, `timeEntries`), `users/{uid}/state/{docId}`, and `approvedUsers/{emailId}` rules per `PHASE_G_PLAN.md` section 4 while keeping `you@example.com` / `partner@example.com` placeholders in committed `firestore.rules`.
  - Added `npm run rules:render` (`scripts/render-rules.mjs`) reading `VITE_ALLOWED_EMAILS` from `.env.local` to output gitignored `firestore.rules.publish`.
- **Owner-only Money & Study integration**:
  - Restricted Money project picker (`MoneyComposer`), filter (`MoneyTransactionsPage`), project spend (`ProjectsPage`, `ProjectBoardPage`), and Study milestone links/badges (`TaskComposer`, `TaskCard`, `ProjectsPage`, `ProjectBoardPage`) to projects where `project.ownerUid === user.uid`.
- **Docs & Unit Tests**:
  - Updated [`AGENTS.md`](AGENTS.md) Data rules for top-level shared `projects/{id}`.
  - Added [`src/lib/projects/shared.test.ts`](src/lib/projects/shared.test.ts) testing email normalization, role array derivation, project key generation/collision handling, task code formatting, ownership checks, and idempotent migration planning.

## Known issues / decisions to keep

1. `firestore.rules` in git keeps placeholder emails (`you@example.com`, `partner@example.com`); run `npm run rules:render` and publish `firestore.rules.publish` in Firebase Console before using shared Projects in production.
2. Firebase CLI is not installed in the workspace, so rules syntax was verified against Firestore CEL reference docs and must be sanity-checked by publishing in Firebase Console / Rules Playground.
3. G1b team management UI and collaborator `approvedUsers` AuthProvider changes are intentionally deferred until `"next"`.

## Next

Say **"next"** when ready to proceed with **PHASE G1b** (`PHASE_G_PLAN.md` section 7): team panel on projects, collaborator `approvedUsers` sign-in flow, `AuthProvider` expansion, and team access-control tests.

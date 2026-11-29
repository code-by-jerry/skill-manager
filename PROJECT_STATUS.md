# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase G2 complete — Task depth, assignees, atomic activity log & My Tasks)_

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
| **Phase G2** | Task fields (`code`, `assigneeEmail`, `estimateMinutes`, `tags`), batched activity log + Activity tab comments, `/projects/tasks` (My Tasks), Board/List enrichment + assignee filter | ✅ Done |
| **Phase G3** | Time tracking (persistent timer + manual entry + weekly `/projects/time`) & Day planner (`/projects/planner`) (`PHASE_G_PLAN.md`) | ⏳ Next |
| **Phase G4** | Inbox, Workload, Reports, Home dashboard additions (`PHASE_G_PLAN.md`) | ⏳ Pending |

## What was completed in Phase G2

- **Pure task & activity helpers (`src/lib/projects/task-utils.ts`, `src/lib/projects/task-utils.test.ts`, `src/lib/projects/shared.ts`)**:
  - Added `parseEstimateInput` (`1h 30m`, `45m`, `1.5h`, integer minutes), `normalizeTags`, `extractMentions` (`@email`), `getMemberDisplayName`, `getMemberInitials`, `formatRelativeActivityTime`, `canDeleteActivityComment`, and diff builders (`buildTaskUpdateActivities`, `buildProjectUpdateActivity`, `buildTeamChangeActivity`).
- **Atomic batched activity log & comments (`src/data/projects/repository.ts`, `src/store/ProjectsProvider.tsx`, `src/store/projects-context.ts`)**:
  - Every task update, status move, subtask toggle, project edit, archive/restore, and team change commits its corresponding `projects/{id}/activity` document(s) in the same `writeBatch` as the entity mutation.
  - Added task-scoped `activity` listener (`subscribeForTask`, `where('taskId', '==', taskId)` sorted client-side without composite index requirements), plus `addComment` and `deleteComment`.
- **Task Drawer & Board/List Depth (`src/components/projects/TaskComposer.tsx`, `src/components/projects/TaskActivityTab.tsx`, `src/components/projects/TaskCard.tsx`, `src/pages/projects/ProjectBoardPage.tsx`)**:
  - Added task `code` badge (`KEY-N`), `assigneeEmail` dropdown, `estimateMinutes` text input, tag pills input, and **Details / Activity** tabs inside `TaskComposer` (with `@email` mention hints, author/manager comment deletion, and `"follow-up record, not a tamper-proof audit trail"` note).
  - Enriched `TaskCard` and Board List rows with task `code`, assignee initials, formatted estimates, and tags; added **Assignee** filter + `code`/tag search to `ProjectBoardPage`.
- **My Tasks (`src/pages/projects/MyTasksPage.tsx`, `src/lib/modules.ts`, `src/App.tsx`)**:
  - Added `/projects/tasks` (**My Tasks**) to Projects sub-navigation for both full owners and invited collaborators: `"Assigned to me"` / `"All tasks I can see"` scope, search, filters (`project`, `status`, `priority`, `due`, `tag`, manager `assignee`), **By status / By project** grouping, and project-required inline quick-add.

## Known issues / decisions to keep

1. `firestore.rules` keeps placeholder emails (`you@example.com`, `partner@example.com`); run `npm run rules:render` and publish `firestore.rules.publish` in Firebase Console when deploying updates.
2. `firebase-tools` is pinned to `^14.27.0` (OpenJDK 17 compatible).
3. Changing a task's `project` after creation is locked (`disabled`) in the edit drawer so its `code`/`number` (`KEY-N`) remain consistent within its project subcollection.

## Next

Say **"next"** when ready to proceed with **PHASE G3** (`PHASE_G_PLAN.md` section 7): live persistent task timer (`users/{uid}/state/timer`), manual time entries, weekly `/projects/time` timesheet, and `/projects/planner`.

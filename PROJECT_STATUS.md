# Daily Jam — Project Status

_Last updated: 2026-11-29 (Phase G4 complete — Inbox, Workload, Reports & Phase G complete)_

Daily Jam is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (shared projects → tasks → subtasks), behind one shell and module switcher.

- Stack: Vite `8.4.0`, React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS `4.3.5`, react-router-dom `7.18.7`, lucide-react `1.82.0`, oxlint `1.95.0`, Vitest `5.1.2`, Firebase Auth + Cloud Firestore (`firebase`), `@firebase/rules-unit-testing` + `firebase-tools` (`14.27.0`), `vite-plugin-pwa`.
- Data: **Study** and **Money** live under `users/{uid}/...` (full users only); **Projects** live in top-level `projects/{id}` (+ subcollections `tasks`, `activity`, `timeEntries`); collaborator allowlist lives in `approvedUsers/{email}` and collaborator UI state (`timer`, `planner-*`, `inbox`) in `users/{uid}/state/*`. Theme preference (`loop-theme`) remains in `localStorage`.
- Run: `npm install` → `npm run dev`; checks: `npm run test`, `npm run test:rules`, `npm run build`, `npm run lint`; rules render: `npm run rules:render`.

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase A–F** | Audit, Firebase Auth + allowlist, Firestore migration (Study/Money/Projects), Vercel + PWA, Money depth (Loans/Recurring/Time), Projects depth + Robustness, Vitest + mobile/dark pass + AI stub | ✅ Done |
| **Phase G1a** | Shared Projects top-level data layer (`projects/{id}`), transaction task numbering (`KEY-N`), Settings migration + verified old-copy cleanup, `firestore.rules` + `scripts/render-rules.mjs`, owner-only Money/Milestone links | ✅ Done |
| **Phase G1b** | Team panel (invite/capacity/role management), `approvedUsers` gate, AuthProvider allowlist expansion, projects-only route/provider isolation, automated Firestore Emulator rules tests (`npm run test:rules`) | ✅ Done |
| **Phase G2** | Task fields (`code`, `assigneeEmail`, `estimateMinutes`, `tags`), batched activity log + Activity tab comments, `/projects/tasks` (My Tasks), Board/List enrichment + assignee filter | ✅ Done |
| **Phase G3** | Time tracking (`users/{uid}/state/timer`, persistent shell bar, manual entry, weekly `/projects/time`, task time summary) & Day planner (`/projects/planner`) | ✅ Done |
| **Phase G4** | Client-derived Inbox (`/projects/inbox`), Manager Workload (`/projects/workload`), Reports (`/projects/reports` + CSV), Home dashboard additions, docs/checklist updates | ✅ Done |

## What was completed in Phase G4

- **Pure aggregation helpers (`src/lib/projects/reports-utils.ts`, `src/lib/projects/reports-utils.test.ts`, `src/data/projects/types.ts`)**:
  - Added `InboxState`, `deriveInboxItems`, `buildWeeklyWorkload`, `buildProjectTimeReport`, and `toProjectReportCsv`.
- **Inbox & Unread Badge (`src/data/projects/repository.ts`, `src/store/ProjectsProvider.tsx`, `src/pages/projects/InboxPage.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/MobileNav.tsx`)**:
  - Subscribed to `users/{uid}/state/inbox` (`lastSeenAt`, `dismissed` max 200) and bounded `projects/{id}/activity` (`where('createdAt', '>', sinceIso), orderBy('createdAt', 'desc'), limit(50)`).
  - Derived due today/tomorrow, overdue, assignments, comments/mentions, status updates by teammates, and team additions strictly from readable client data (zero cross-user writes).
  - Added `/projects/inbox` with task drawer / project links, dismiss, `"Mark all read"`, and live unread counts in `Sidebar` and `MobileNav`.
- **Manager Workload & Reports (`src/pages/projects/WorkloadPage.tsx`, `src/pages/projects/ReportsPage.tsx`, `src/lib/modules.ts`, `src/App.tsx`)**:
  - Built `/projects/workload` (manager-only route & nav item): weekly capacity bars (`under`, `near`, `over`), open week + overdue task lists per team member, and unestimated/unassigned counts.
  - Built `/projects/reports`: `This week`, `Last week`, `This month`, and `Custom` date range, Project filter, role-scoped time queries (`where('userEmail', '==', myEmail)` for Members), hand-built hours-by-project / hours-by-person bars, estimate-vs-actual task table, completed/created/overdue KPIs, and CSV export.
- **Home & Documentation Updates (`src/pages/HomePage.tsx`, `README.md`, `MOBILE_DARK_CHECKLIST.md`)**:
  - Added Inbox unread count, My Tasks today, and Timer status tiles on `HomePage`.
  - Updated `README.md` feature summary and `MOBILE_DARK_CHECKLIST.md` with all new Phase G routes and components.

## Known issues / decisions to keep

1. `firestore.rules` keeps placeholder emails (`you@example.com`, `partner@example.com`); run `npm run rules:render` and publish `firestore.rules.publish` in Firebase Console when deploying updates.
2. `firebase-tools` is pinned to `^14.27.0` (OpenJDK 17 compatible).
3. Member `timeEntries` queries filter by `userEmail` alone and apply date/task filtering client-side so no composite Firestore index setup is required.

## Next

All planned **Phase A–G** work is complete. Post-G UI/UX updates completed:

- Reordered UI modules and Home sections to **Projects, Money, Study** (`src/lib/modules.ts`, `src/pages/HomePage.tsx`).
- Added hub-aware bottom navigation (`MobileNav` 5-slot primary tabs + `More` bottom sheet), contextual Back button + title in `MobileHeader`, thumb-zone `MobileFab`, reusable `BottomSheet`, mobile bottom-sheet composers (`TaskComposer`, `MoneyComposer`, `ItemComposer`), native PWA touch/overscroll polish (`index.html`, `src/index.css`), and Zoho-style 9-dot `AppSwitcher` (`src/components/layout/AppSwitcher.tsx`) in both `MobileHeader.tsx` and desktop `Sidebar.tsx`.
- Upgraded `/` (`src/pages/HomePage.tsx`) into a Master Workspace Hub showing **Workspaces** launcher cards + **All projects** launcher cards above Today, Money, and Study sections.
- Added **Bank Accounts & UPI App Linking** (`users/{uid}/accounts`, `/money/accounts`, self-transfers, GPay/Paytm/PhonePe linking) and **Indian Banks Directory & Quick-Search** (`src/lib/money/indian-banks.ts`) across `MoneyComposer`, `AccountDialog`, and `MoneyAccountsPage` so any Indian bank can be searched and saved directly to Firebase in one tap.
- Enhanced **Loans & EMIs** (`Loan.firstEmiAmount`, `isVariable`, `customAmounts`, `accountId`), added `PayEmiDialog` (confirm/adjust amount + deduct from selected bank account), and surfaced **Upcoming EMIs** with 1-tap **Pay EMI** directly on **Money → Overview**.
- Added **Savings Manager** (`savingsSummary` with monthly surplus, invested breakdown, and smart follow-up), **Quick Account Balances** + **Self Transfer** directly on **Money → Overview**, and **Recent self-transfers** (`recentSelfTransfers`) on **Money → Accounts**.
- Scoped **Organizations & Roles** (`firestore.rules`, `Organization.adminEmails`, `OrganizationsDialog`, `AddProjectDialog`): Admins can create and manage multiple organizations for themselves without accessing other Admins' orgs, Super Admin can manage/assign all orgs, and added **Me mode** (`ProjectsPage`, `ProjectBoardPage`) to filter by personal access & assigned tasks.
- Upgraded **Task Productivity & Closing Flow**: centered desktop Create modal + wide 2-column Edit modal with live Activity (`TaskComposer`), mandatory Brief Check (`Project`, `Assignee`, `Department`, `Task Type`, `Due Date`, `Planned Hours`), `reportingToEmail`, `CloseTaskDialog` requiring closing status + summary + worked files/links on `Done`, and **Completed work & deliverables** in `ReportsPage`.
- Added custom hex project color picker (`src/components/projects/AddProjectDialog.tsx`, `src/lib/projects/meta.ts`) and full-viewport `ModalPortal` for all modals/drawers.
- Added lightweight, fail-safe **Projects + Money AI** (`api/ai.ts` Groq proxy verified via Firebase ID token, `src/lib/ai/client.ts`, `src/lib/ai/parsers.ts`, `JamAiSheet`, Rewrite / Suggest subtasks / Quick-fill bars gated by `VITE_AI_ENABLED=true`). Study remains excluded from AI.
- Added **Super Admin + Dynamic Admins** (`admins/{email}` collection, `WorkspaceAdminsSection` in Settings) and **Organizations** (`organizations/{id}` collection, org filtering across Projects/Board/My Tasks, 1-tap Gmail suggestions + confirmed "Add all org members" in `ProjectTeamDialog`).
- Added **Bank Accounts, UPI App Linking (`GPay / Paytm / PhonePe`), & Self-Transfer** (`/money/accounts`, `users/{uid}/accounts/{id}`, live client-side balances in `aggregate.ts`, auto-linked UPI/bank selection in `MoneyComposer`, Account filter in `MoneyTransactionsPage`).

Walk through the Owner checklist in [`PHASE_G_PLAN.md`](PHASE_G_PLAN.md) (publish rendered `firestore.rules.publish`, test with Owner + Invited Member + Stranger accounts, and verify [`MOBILE_DARK_CHECKLIST.md`](MOBILE_DARK_CHECKLIST.md) on a phone).

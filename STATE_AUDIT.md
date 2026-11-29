# STATE_AUDIT.md — Loop (Phase A, Step A1)

_Audited on: 2026-11-29 (against `ANTIGRAVITY_PLAN.md`, `PROJECT_STATUS.md`, and current `HEAD` `4401952`)_  
_Constraint: Read-only audit; no application source code modified._

---

## 1. Detected stack & installed versions

Verified from [`package.json`](package.json) and `node_modules/*/package.json`:

| Tool / Package | `package.json` spec | Installed version | Notes |
| --- | --- | --- | --- |
| Vite | `^8.4.0` | `8.4.0` | [`vite.config.ts`](vite.config.ts) (`port: 3000`, `host: true`, `strictPort: true`) |
| React | `^19.3.1` | `19.3.1` | — |
| React DOM | `^19.3.1` | `19.3.1` | — |
| TypeScript | `~7.0.2` | `7.0.2` | `tsc -b` in build script |
| Tailwind CSS | `^4.3.5` | `4.3.5` | via `@tailwindcss/vite` `4.3.5` and [`src/index.css`](src/index.css) (`@theme inline`) |
| react-router-dom | `^7.18.7` | `7.18.7` | `BrowserRouter` in [`src/App.tsx`](src/App.tsx) |
| lucide-react | `^1.82.0` | `1.82.0` | Icons |
| oxlint | `^1.94.0` | `1.95.0` | Configured in [`.oxlintrc.json`](.oxlintrc.json) (`react`, `typescript`, `oxc`) |
| Firebase / Vitest | Not installed | — | Planned for Phases B and F |

---

## 2. Phase 1–3 completeness audit

Verification of all items listed in `ANTIGRAVITY_PLAN.md` (Phase A, A1) and cross-checked against [`PROJECT_STATUS.md`](PROJECT_STATUS.md):

| Phase | Plan item | Status | File path evidence | Verification notes |
| --- | --- | --- | --- | --- |
| **1** | Study persists to `localStorage` (`loop-study-v1`) via a repository | **Done** | [`src/data/repository.ts`](src/data/repository.ts), [`src/store/StudyStoreProvider.tsx`](src/store/StudyStoreProvider.tsx) | `studyApi.getState()` / `saveState()` persist `StudyState` under `loop-study-v1`. Note: `activityEvents` and `dailyActivity` remain static arrays in [`src/data/mock.ts`](src/data/mock.ts) (not persisted). |
| **1** | Skill progress, hours and finished count are derived from items and milestones | **Done** | [`src/lib/skills.ts`](src/lib/skills.ts), [`src/data/repository.ts`](src/data/repository.ts) | `deriveSkill()` computes `progress` (60% milestones + 40% finished items, falling back to 100% of whichever exists), `hoursInvested`, and `itemsCompleted`; called from `buildDashboard()`. |
| **1** | Skill edit/delete; milestone add/edit/delete/tick | **Done** | [`src/pages/SkillDetailPage.tsx`](src/pages/SkillDetailPage.tsx), [`src/pages/SkillsPage.tsx`](src/pages/SkillsPage.tsx), [`src/components/skills/SkillDialog.tsx`](src/components/skills/SkillDialog.tsx), [`src/components/skills/MilestoneDialog.tsx`](src/components/skills/MilestoneDialog.tsx), [`src/store/StudyStoreProvider.tsx`](src/store/StudyStoreProvider.tsx) | Skill add/edit via `SkillDialog`, confirmed delete via `ConfirmDialog` (`deleteSkill`); milestone add/edit via `MilestoneDialog`, confirmed delete (`deleteMilestone`), tick (`toggleMilestone`). |
| **1** | Goal ("target role") grouping skills with overall progress; goals section on Study dashboard | **Done** | [`src/data/types.ts`](src/data/types.ts), [`src/lib/skills.ts`](src/lib/skills.ts), [`src/components/dashboard/GoalsSection.tsx`](src/components/dashboard/GoalsSection.tsx), [`src/components/skills/GoalDialog.tsx`](src/components/skills/GoalDialog.tsx), [`src/pages/DashboardPage.tsx`](src/pages/DashboardPage.tsx) | `summarizeGoal()` derives goal progress and milestone totals from member skills/milestones; `GoalsSection` supports create/edit/delete on `/study`. |
| **2** | URL source auto-detect in the item drawer (`instagram`, `youtube`, `article`, `course`, `other`); "free resource" flag | **Done** | [`src/lib/source.ts`](src/lib/source.ts), [`src/components/learning/ItemComposer.tsx`](src/components/learning/ItemComposer.tsx), [`src/data/types.ts`](src/data/types.ts), [`src/pages/BookmarksPage.tsx`](src/pages/BookmarksPage.tsx) | `detectSource()` matches hostnames offline and pre-selects item type (for `youtube`, `instagram`, `course`, `article`); `freeResource` checkbox is in `ItemComposer` and rendered as a `Free` badge in `BookmarksPage`. |
| **2** | Bookmarks, Archive, Activity, Settings screens built (no `ComingSoonPage` left) | **Done** | [`src/pages/BookmarksPage.tsx`](src/pages/BookmarksPage.tsx), [`src/pages/ArchivePage.tsx`](src/pages/ArchivePage.tsx), [`src/pages/ActivityPage.tsx`](src/pages/ActivityPage.tsx), [`src/pages/SettingsPage.tsx`](src/pages/SettingsPage.tsx), [`src/App.tsx`](src/App.tsx) | All 4 routes exist and are wired. Search across `src/` found 0 references to `ComingSoon` or `AddSkillDialog`. Minor gaps noted in `PROJECT_STATUS.md`: `ActivityPage` uses static seeded `activityEvents`; `bookmarkNote` has no edit input in `ItemComposer`. |
| **3** | `projectId` on money entries; project picker in the money drawer; project filter on Transactions | **Done** | [`src/data/money/types.ts`](src/data/money/types.ts), [`src/store/MoneyProvider.tsx`](src/store/MoneyProvider.tsx), [`src/components/money/MoneyComposer.tsx`](src/components/money/MoneyComposer.tsx), [`src/pages/money/MoneyTransactionsPage.tsx`](src/pages/money/MoneyTransactionsPage.tsx) | `MoneyEntry.projectId?` persisted via `MoneyProvider`; "Project (optional)" `<select>` in `MoneyComposer`; Project `FilterSelect` + Clear reset in `MoneyTransactionsPage`. (Row UI [`MoneyEntryRow.tsx`](src/components/money/MoneyEntryRow.tsx) and CSV export do not display project labels.) |
| **3** | Project card/board shows total linked spend and a Money panel | **Done** | [`src/pages/projects/ProjectsPage.tsx`](src/pages/projects/ProjectsPage.tsx), [`src/pages/projects/ProjectBoardPage.tsx`](src/pages/projects/ProjectBoardPage.tsx) | Project cards compute `totalsFor(...).expense` via `aggregate.ts` (`₹X spent`); `ProjectBoardPage` renders a `Money` card with filtered `linkedSpend` and up to 6 recent linked entries. |
| **3** | `milestoneId` on project tasks; "Create task from milestone"; "Learning" badge; prompt to mark the milestone done when its task completes | **Done** | [`src/data/projects/types.ts`](src/data/projects/types.ts), [`src/components/projects/TaskComposer.tsx`](src/components/projects/TaskComposer.tsx), [`src/pages/SkillDetailPage.tsx`](src/pages/SkillDetailPage.tsx), [`src/pages/projects/ProjectBoardPage.tsx`](src/pages/projects/ProjectBoardPage.tsx), [`src/components/projects/TaskCard.tsx`](src/components/projects/TaskCard.tsx), [`src/store/ProjectsProvider.tsx`](src/store/ProjectsProvider.tsx) | `TaskComposer` has "Learning milestone (optional)" select; `SkillDetailPage` navigates to `/projects/board?newTask=<id>`; `Learning` badge renders on `TaskCard` and board list view; `ProjectsProvider` opens `ConfirmDialog` ("Task done — tick the milestone too?") on completion. |
| **3** | Combined Home dashboard at `/` (money this month, tasks due today/overdue, active goal progress, upcoming EMIs), with Study dashboard moved to `/study` | **Done** | [`src/App.tsx`](src/App.tsx), [`src/pages/HomePage.tsx`](src/pages/HomePage.tsx), [`src/store/HomeProvider.tsx`](src/store/HomeProvider.tsx), [`src/pages/DashboardPage.tsx`](src/pages/DashboardPage.tsx), [`src/lib/modules.ts`](src/lib/modules.ts), [`src/lib/money/aggregate.ts`](src/lib/money/aggregate.ts) | `/` renders `HomePage` (Money this month, Due today & overdue, Upcoming EMIs projected via `upcomingEmis()`, Goal progress); `/study` renders `DashboardPage`; module nav/switcher points Study to `/study`. |

**`PROJECT_STATUS.md` verification summary:** Claims in [`PROJECT_STATUS.md`](PROJECT_STATUS.md) about Phase 1–3 implementations match the codebase. Note that [`PROJECT_STATUS.md`](PROJECT_STATUS.md) still uses the older 1–5 phase numbering (calling the next step "Phase 4") rather than the A–F roadmap in [`ANTIGRAVITY_PLAN.md`](ANTIGRAVITY_PLAN.md).

---

## 3. `localStorage` keys & module data shapes

Only four `localStorage` keys exist across the entire repo (confirmed by searching `src/` and [`index.html`](index.html)):

1. **`loop-study-v1`** — [`src/data/repository.ts`](src/data/repository.ts) (`StudyState`, defined in `repository.ts` & [`src/data/types.ts`](src/data/types.ts))
   - `items: LearningItem[]` — `{ id, title, type, skillId, status, progress, sourceUrl?, notes?, priority, dueDate: string | null, estimatedMinutes, timeSpentMinutes, createdAt, completedAt: string | null, archivedAt: string | null, bookmarked, bookmarkedAt: string | null, bookmarkNote?, freeResource }`
   - `skills: SkillRecord[]` — `{ id, name, level, goal, targetDate }` (derived metrics `progress`, `hoursInvested`, `itemsCompleted` are computed at read time, not stored)
   - `milestones: Milestone[]` — `{ id, skillId, title, done, dueDate: string | null }`
   - `goals: StudyGoal[]` — `{ id, title, description, targetDate, skillIds: string[] }`
   - `focus: FocusTask[]` — `{ id, itemId, title, skillId, estimatedMinutes, done }`
   - `profile: UserProfile` — `{ name, firstName, role, initials, email }`
   - `settings: UserSettings` — `{ dailyGoalHours, weeklyGoalHours }`
   - *Not stored in `loop-study-v1`:* `activityEvents` and `dailyActivity` (currently read from [`src/data/mock.ts`](src/data/mock.ts)).

2. **`loop-money-v1`** — [`src/data/money/repository.ts`](src/data/money/repository.ts) (`MoneyEntry[]`, defined in [`src/data/money/types.ts`](src/data/money/types.ts))
   - Array of `MoneyEntry`: `{ id, date ('YYYY-MM-DD'), direction ('in'|'out'), kind (MoneyKind), category? (SpendCategory), method ('upi'|'cash'|'bank'|'card'), amount (positive whole integer), note?, person?, projectId?, createdAt }`

3. **`loop-projects-v1`** — [`src/data/projects/repository.ts`](src/data/projects/repository.ts) (`ProjectData`, defined in [`src/data/projects/types.ts`](src/data/projects/types.ts))
   - `projects: Project[]` — `{ id, name, description, status ('active'|'paused'|'done'), color ('accent'|'info'|'success'|'warning'), dueDate: string | null, createdAt }`
   - `tasks: ProjectTask[]` — `{ id, projectId, title, notes?, status ('todo'|'doing'|'blocked'|'done'), priority ('low'|'medium'|'high'), dueDate: string | null, createdAt, completedAt: string | null, subtasks: Subtask[] ({ id, title, done }), milestoneId? }`

4. **`loop-theme`** — [`src/store/ThemeProvider.tsx`](src/store/ThemeProvider.tsx) & [`index.html`](index.html)
   - String `'light' | 'dark'`.

---

## 4. Build & lint results

- **`npm run build`** (`tsc -b && vite build`): **Passed** (exit code 0).
  - Transformed 2,253 modules in 1.79s.
  - Output: `dist/index.html` (1.42 kB), `dist/assets/index-BgR451Bd.css` (52.53 kB / 9.85 kB gzip), `dist/assets/index-CQ26uvfo.js` (558.62 kB / 148.81 kB gzip).
  - Warning from Vite/Rolldown: single JS chunk exceeds 500 kB (no route-level `React.lazy` splitting yet).
- **`npm run lint`** (`oxlint`): **0 errors, 25 warnings** (exit code 0 across 98 files, 116 rules):
  - `react(purity)` (18 warnings): `new Date()` called during render/state init in [`Steppers.tsx`](src/components/money/Steppers.tsx), [`MoneyReportsPage.tsx`](src/pages/money/MoneyReportsPage.tsx), [`MoneyOverviewPage.tsx`](src/pages/money/MoneyOverviewPage.tsx), [`MoneyDailyPage.tsx`](src/pages/money/MoneyDailyPage.tsx), [`MoneyWeeklyPage.tsx`](src/pages/money/MoneyWeeklyPage.tsx), [`MoneyMonthlyPage.tsx`](src/pages/money/MoneyMonthlyPage.tsx), [`LearningList.tsx`](src/components/learning/LearningList.tsx), [`LearningCard.tsx`](src/components/learning/LearningCard.tsx).
  - `react(set-state-in-effect)` (7 warnings): async `void load()` inside `useEffect` in [`StudyStoreProvider.tsx`](src/store/StudyStoreProvider.tsx), [`MoneyProvider.tsx`](src/store/MoneyProvider.tsx), [`ProjectsProvider.tsx`](src/store/ProjectsProvider.tsx), [`HomeProvider.tsx`](src/store/HomeProvider.tsx), and draft reset effects in [`ItemComposer.tsx`](src/components/learning/ItemComposer.tsx), [`MoneyComposer.tsx`](src/components/money/MoneyComposer.tsx), [`TaskComposer.tsx`](src/components/projects/TaskComposer.tsx). (Those three composers also contain `// eslint-disable-next-line react-hooks/exhaustive-deps`.)
  - `react(static-components)` (1): `entryIcon(entry.kind, entry.category)` called inside render in [`MoneyEntryRow.tsx`](src/components/money/MoneyEntryRow.tsx).
  - `react(immutability)` (1): `cursor += slice.value` inside `.map()` in [`charts.tsx`](src/components/money/charts.tsx).
  - `react(only-export-components)` (1): `chartColors` exported alongside components in [`charts.tsx`](src/components/money/charts.tsx).

---

## 5. Runtime check & route findings

- **Server probe:** `vite preview --port 4173` started cleanly and returned HTTP `200` on `/`, `/study`, `/money`, and `/projects`.
- **Interactive browser execution blocked:** Attempting to connect the `chrome_devtools` browser agent to `http://localhost:3000/` failed because Chrome remote debugging (`DevToolsActivePort` at `C:\Users\azhag\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`) is not enabled on this machine. Therefore, live DOM/console inspection in Chrome was not executed in this step.
- **Code-level route & edge-case findings (from inspecting [`src/App.tsx`](src/App.tsx) and all route components):**
  - All 16 routes (`/`, `/study`, `/learning`, `/skills`, `/skills/:id`, `/bookmarks`, `/archive`, `/activity`, `/settings`, `/money`, `/money/transactions`, `/money/daily`, `/money/weekly`, `/money/monthly`, `/money/reports`, `/projects`, `/projects/board`) and the `*` fallback redirect to `/` are wired cleanly.
  - **Race condition on deep-linking `/projects/board?newTask=<milestoneId>`** ([`src/pages/projects/ProjectBoardPage.tsx`](src/pages/projects/ProjectBoardPage.tsx) lines 67–93): the effect only checks `status !== 'ready'` (Projects loading state) before calling `setParams(..., { replace: true })`. If the URL is opened directly/reloaded and Projects finishes loading (240 ms) before `StudyStoreProvider` (420 ms), `milestones` is still `[]` when `setParams` strips `?newTask=...`, silently dropping the prefill.
  - **Re-prompt on editing already-done tasks** ([`src/store/ProjectsProvider.tsx`](src/store/ProjectsProvider.tsx) line 133): `saveTask` prompts `"Task done — tick the milestone too?"` whenever `draft.status === 'done'` and the linked milestone is open, even if the task was already `done` before editing.
  - **`Next up` list on [`src/pages/projects/ProjectsPage.tsx`](src/pages/projects/ProjectsPage.tsx)** does not display the `Learning` badge on milestone-linked tasks (only [`TaskCard.tsx`](src/components/projects/TaskCard.tsx) and the Board list view show it).

---

## 6. Risks & surprises for Phases B & C (Firebase + Firestore)

1. **Whole-snapshot `useEffect` auto-saves will not scale to Firestore:**
   - [`StudyStoreProvider.tsx`](src/store/StudyStoreProvider.tsx), [`MoneyProvider.tsx`](src/store/MoneyProvider.tsx), and [`ProjectsProvider.tsx`](src/store/ProjectsProvider.tsx) currently save the entire state array/object inside a `useEffect` on every mutation (`studyApi.saveState(state)`, `moneyApi.saveEntries(entries)`, `projectsApi.saveData({ projects, tasks })`).
   - In Phase C, mapping `StudyState` into 7+ subcollections (`learningItems`, `skills`, `milestones`, `goals`, `focusTasks`, `activityEvents`, `meta/settings`) and `MoneyEntry` / `ProjectData` into per-doc writes requires diffing inside `save*` (or batched doc deltas), avoiding overwriting concurrent edits across devices, and handling >500-doc batches cleanly. Also, fire-and-forget `void save...()` in `useEffect` currently swallows write errors.
2. **Study activity & heatmap (`activityEvents`, `dailyActivity`) are hardcoded mock data:**
   - [`src/data/repository.ts`](src/data/repository.ts) reads `activityEvents` and `dailyActivity` from [`src/data/mock.ts`](src/data/mock.ts) (used by `buildWeek()`, `buildHeatmap()`, `currentStreak()`, `bestStreak()`, and `ActivityPage`). They are not persisted in `loop-study-v1` and never update when items are studied or completed.
   - In Phase C, a new user starting empty (C3) would still see fake seed streaks/heatmap unless `activityEvents` are moved into Firestore (`users/{uid}/activityEvents/{id}`) and `buildDashboard()` derives `week`, `heatmap`, and streaks from persisted activity instead of `mock.ts`.
3. **Cross-module providers read without bounds or live sync:**
   - `HomeProvider`, `ProjectsProvider`, and `MoneyProvider` each call `moneyApi.getEntries()` / `projectsApi.getData()` independently on mount. Once `moneyApi.getEntries()` bounds queries to the last 13 months (C2), verify `ProjectsProvider` and `HomeProvider` still see what they need (and decide whether `HomeProvider` uses one-time `getDocs` per section 5 of the plan while `MoneyProvider` / `ProjectsProvider` use `onSnapshot` listeners).
4. **Repositories currently auto-seed `localStorage` on first read:**
   - Visiting any module immediately writes demo seed records into `loop-study-v1`, `loop-money-v1`, and `loop-projects-v1`. In Phase C, new Firestore accounts must start **empty** (no auto-seeding), and the C4 browser-import preview should clearly distinguish/handle seeded vs real local data if the user ran the app locally before signing in.
5. **`undefined` fields in providers and drafts:**
   - [`StudyStoreProvider.tsx`](src/store/StudyStoreProvider.tsx), [`MoneyProvider.tsx`](src/store/MoneyProvider.tsx), and [`ProjectsProvider.tsx`](src/store/ProjectsProvider.tsx) assign `undefined` to optional fields (`sourceUrl: undefined`, `category: undefined`, `person: undefined`, `projectId: undefined`, `milestoneId: undefined`). Firestore rejects `undefined` values unless stripped in the repository layer before writes.
6. **AI stub and env template not created yet:**
   - `src/lib/ai/client.ts` and `.env.example` do not exist yet (neither blocks A2, but `.env.example` is part of Phase B and the AI stub is noted in `AGENTS.md` / `ANTIGRAVITY_PLAN.md` section 9).

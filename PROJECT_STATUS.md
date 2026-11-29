# Loop — Project Status

_Last updated: 2026-11-29 (Phase 3 complete)_

Loop is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), one shell and one module switcher.

- Stack: Vite 8, React 19, TypeScript, Tailwind v4, react-router-dom, lucide-react.
- Data: browser `localStorage` only. No backend, no auth.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Make Study real (persistence, derived skills, skill/milestone CRUD, goals) | ✅ Done |
| 2 | Resource saving + Study screens (Bookmarks, Archive, Activity, Settings) | ✅ Done |
| 3 | Cross-module links (money ↔ projects, project ↔ milestones, Home dashboard) | ✅ Done |
| 4 | Money depth (loans, recurring, time field, reports wording) | ⬜ Not started |
| 5 | Projects depth + polish (CRUD, backup/restore, boundaries, tests, responsive) | ⬜ Not started |

## Phase 1 — Study foundations

- Study persists under `loop-study-v1` (lazy seed, 420 ms simulated latency). Snapshot:
  `items`, `skills` (identity only), `milestones`, `goals`, `focus`, `profile`, `settings`.
  Every edit is written back immediately; corrupt stores reseed.
- `deriveSkill()` computes `hoursInvested`, `itemsCompleted` and `progress` (milestones 60% +
  finished items 40%, or whichever exists) from live data; `buildDashboard()` recomputes on
  every change.
- Skill edit/delete (confirmed), milestone add/edit/delete/tick, and role-level goals
  ("Full-stack Developer", "Design-literate engineer") with a dashboard Goals card showing
  overall progress and milestone completion.

## Phase 2 — what was done

### Quick resource saving
- `src/lib/source.ts` reads a pasted link's hostname and maps it to **youtube**,
  **instagram**, **course**, **article** or **other** (known hosts only — nothing is
  fetched). The item drawer pre-selects the matching item type (video / course / article)
  and shows what it detected; "other" keeps the current type and shows the domain.
- New optional `freeResource` flag on every learning item, editable in the drawer, shown as
  a "Free" badge on bookmarks. Seeded free resources: CS50P, SQLBolt, BBC 6 Minute English,
  Big-O Cheat Sheet.

### Bookmarks (`/bookmarks`)
- Real screen: saved items sorted by save date, search across title/notes/note/skill, domain
  link, bookmark note, type + Free badges, saved date.
- Per-card menu: edit, open link, move to Up next, archive, remove bookmark.

### Archive (`/archive`)
- Archived items with skill, type, logged time and when they were shelved; search.
- Restore to Up next, or delete permanently behind a confirmation dialog.
- `deleteItem` also drops the item from dashboard focus tasks.

### Activity (`/activity`)
- Weekly review card: sessions, hours, completed, active days (x/7), comparison with last
  week, best day — plus the existing hand-built weekly hours chart.
- Timeline grouped by day, newest first: time, event type, item title, minutes logged.
- Removed items appear as "Removed item" so history stays readable.

### Settings (`/settings`)
- Appearance card with the same `ThemeToggle` used in the sidebar (theme stays in
  `loop-theme`).
- Weekly study goal (1–40 h, 0.5 step) saved into the study snapshot; it drives the dashboard
  percentage and the chart goal line.
- Profile (name, role line, email) saved into the snapshot; first name and initials are
  derived, and the sidebar/dashboard greeting update immediately.
- Note listing the three browser storage keys.

### Also
- `ComingSoonPage` and the old `AddSkillDialog` are gone — no placeholder routes remain in
  Study.

## Phase 3 — what was done

### Money ↔ Projects
- `MoneyEntry.projectId?` and `MoneyEntryDraft.projectId`: the money drawer has a
  "Project (optional)" picker (from a read-only project list loaded by the money provider).
- Transactions has a Project filter beside direction/method/period, included in the
  "Clear" reset.
- Each project card shows `₹X spent` next to its task counts (real spending only —
  `expense` + `emi` + `fees`; loans, lending and investments are excluded).
- Project board has a Money panel: total spend for the current view and the latest linked
  entries (date, note, project, signed amount).

### Milestones ↔ tasks
- `ProjectTask.milestoneId?` and `TaskDraft.milestoneId`; the task composer has a
  "Learning milestone (optional)" select listing study milestones by skill.
- Skill detail milestones get a "Create a project task" icon button and a matching menu
  action. It navigates to `/projects/board?newTask=<milestoneId>`, waits for project data,
  then opens the task composer prefilled with the milestone title and link.
- Linked tasks show a small "Learning" badge on board cards and list rows.
- Completing a linked task (drag, tick, menu, or saving it as done) opens a prompt —
  "Task done — tick the milestone too?" — with an accent-styled confirm that calls the
  study milestone toggle.

### Combined Home
- Root `/` is now a cross-module Home: money this month (in / out / net), tasks due today
  and overdue with project context, goal progress, and upcoming EMIs (projected from the
  last EMI entry per label, within 45 days).
- The Study dashboard moved to `/study`; the Study module nav and module switcher point
  there. Home is reached through the Loop logo.
- `HomeProvider` loads money and project data read-only; `useStudy` supplies goals/profile.

### Architecture note
- Money and Projects each keep their own provider and writer. Money reads projects via
  `projectsApi` (for the picker/filter) and Projects reads money entries via `moneyApi`
  (for spend), both read-only. There is no shared app store yet, so cross-module views
  refresh when their provider remounts (navigating between modules).

## Verification

- `npm run build` — passes (2,253 modules; 558.6 kB JS / 148.8 kB gzip; 51.3 kB CSS).
- `npm run lint` — 0 errors, 25 warnings: the pre-existing categories plus one more
  `set-state-in-effect` loader warning from `HomeProvider`, matching the three existing
  providers. Nothing suppressed.
- Not exercised in a browser this phase: project linking in the money drawer, the
  Transactions project filter, project spend and the board Money panel, the
  milestone → task flow, the completion prompt, and the new Home dashboard.

## Known issues / decisions to keep

1. Activity events are still seeded mock data and are **not** persisted or generated by live
   actions yet — the timeline does not grow when you complete an item.
2. Source detection is hostname matching only; it never fetches or scrapes a page. Unknown
   hosts are labelled "other" and leave the item type untouched.
3. Deleting an archived item leaves its old activity events behind (shown as "Removed item").
4. Bookmark notes can only be set from seeded data — the drawer has no note field yet.
5. Deleting a skill deletes its milestones and goal membership; its items stay in My
   Learning as "General".
6. `hoursInvested` only counts time recorded on linked items; seeded history is excluded.
7. No schema migration: changing `StudyState` requires clearing/bumping `loop-study-v1`.
8. No error boundary, no route-level code splitting (single 543 kB bundle), no focus trap in
   dialogs.
9. Drag & drop is mouse-only; every board card has a menu fallback.
10. No automated tests yet; money aggregation tests land in Phase 5.
11. Cross-module data is loaded read-only per provider, so a spend total or money filter
    only reflects changes after its provider remounts (navigate away and back).
12. Project links are plain ids: renaming or deleting a project (Phase 5) will need to keep
    money entries and task milestone links tidy.
13. "Upcoming EMIs" is projected from the last EMI entry's day of month — there is no loan
    schedule until Phase 4, and entries dated in the future are ignored.
14. Home freezes "today" and the month range when it loads; a midnight or month rollover
    needs a reload (same class of issue as the dashboard).
15. "Create task from milestone" defaults to the first project; the composer can change it.
16. The milestone prompt appears whenever a linked task is saved as done, even if it was
    already done.
17. Seeded money entries are not linked to projects, so project spend and the board Money
    panel start empty — link an entry from the money drawer to see them fill in.

## Next (Phase 4)

A Loan entity and Loans screen (x of y EMIs paid, remaining, next due, "Mark EMI paid");
monthly recurring entries with generate-when-due; an optional time field so Daily is
chronological; and clearer "cash out vs spending" / "net vs savings rate" wording in Money.

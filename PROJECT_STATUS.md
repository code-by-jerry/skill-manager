# Loop — Project Status

_Last updated: 2026-11-29 (Phase 1 complete)_

Loop is a personal daily workspace: **Study** (learning), **Money** (account book) and
**Projects** (projects → tasks → subtasks), one shell and one module switcher.

- Stack: Vite 8, React 19, TypeScript, Tailwind v4, react-router-dom, lucide-react.
- Data: browser `localStorage` only. No backend, no auth.
- Run: `npm install` → `npm run dev`; checks: `npm run build`, `npm run lint`.

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Make Study real (persistence, derived skills, skill/milestone CRUD, goals) | ✅ Done |
| 2 | Resource saving + Study screens (Bookmarks, Archive, Activity, Settings) | ⬜ Not started |
| 3 | Cross-module links (money ↔ projects, project ↔ milestones, Home dashboard) | ⬜ Not started |
| 4 | Money depth (loans, recurring, time field, reports wording) | ⬜ Not started |
| 5 | Projects depth + polish (CRUD, backup/restore, boundaries, tests, responsive) | ⬜ Not started |

## Phase 1 — what was done

### Persistence
- Study now persists under `loop-study-v1`, using the same lazy-seed pattern as Money:
  `studyApi.getState()` reads the store, seeds on first run, writes the seed back, and
  keeps the 420 ms simulated latency. Every edit is written back by the provider.
- Stored snapshot (`StudyState`): `items`, `skills` (identity fields only), `milestones`,
  `goals`, `focus`, `settings`. Corrupt or partial stores fall back to a fresh seed.
- `activity` (the seeded event timeline) is still generated from mock data and is not
  persisted yet — it becomes real in Phase 2.

### Derived skill numbers
- `deriveSkill()` in `src/lib/skills.ts` replaces the hand-written mock values:
  - `hoursInvested` = sum of `timeSpentMinutes` of linked, non-archived items / 60 (1 dp).
  - `itemsCompleted` = linked items with status `completed`.
  - `progress` = milestones 60% + finished items 40% when both exist; otherwise the one
    available source. Clamped to 0–100.
- `buildDashboard()` recomputes skills, goals and stats from the snapshot on every change,
  so ticking a milestone or finishing an item moves the skill card, ring, snapshot and
  goals immediately.

### Skill, milestone and goal editing
- Skill detail page: header menu → **Edit skill** (same dialog as "Add skill", now
  `SkillDialog`) and **Delete skill** (confirmation). Deleting removes the skill, its
  milestones and its membership in goals.
- Milestones: **Add milestone** in the card header, per-row menu → edit / delete (with
  confirmation), tick to complete.
- Goals: new `StudyGoal` entity (title, description, target date, grouped skills) seeded
  with "Full-stack Developer" and "Design-literate engineer". Dashboard **Goals** card
  shows each goal's overall progress (average of member skills) plus a milestone
  completion bar, edit and delete (with confirmation).

## Phase 1 — verification

- `npm run build` — passes (2,246 modules; 516.8 kB JS / 140.3 kB gzip; 50.1 kB CSS).
- `npm run lint` — 0 errors, 24 warnings (all pre-existing categories: render-time `Date`
  reads, `set-state-in-effect` in the three providers, static icons; none suppressed).
- Not exercised in a browser this phase: the dialogs, delete confirmations, and a full
  reload round-trip of `loop-study-v1`.

## Known issues / decisions to keep

1. Study deletions are cascading by design: deleting a skill deletes its milestones and
   drops it from goals. Linked learning items are **not** deleted; they stay in My
   Learning and show as "General" until reassigned.
2. `hoursInvested` only counts time recorded on the linked items — older session history
   in the seeded activity timeline is not included. Expect smaller numbers than before.
3. Goal progress is the average of member skill progress; it is not weighted by hours.
4. No schema migration: if `StudyState` changes shape, bump/clear `loop-study-v1`.
5. `buildDashboard` reads `new Date()` when it runs; "today" boundaries do not refresh at
   midnight without a reload.
6. No error boundary, no route-level code splitting (single 517 kB bundle), no focus trap
   in dialogs yet.
7. Drag & drop is mouse-only; every board card also has a menu fallback.
8. Study's four remaining screens (Bookmarks, Archive, Activity, Settings) are still
   `ComingSoonPage` placeholders.
9. No automated tests; `src/lib/money/aggregate.ts` tests land in Phase 5.

## Next (Phase 2)

Resource saving from pasted URLs in the item drawer, optional free-resource flag, and the
four Study screens (Bookmarks, Archive with restore/delete, Activity timeline + weekly
review, Settings with theme/weekly goal/profile).

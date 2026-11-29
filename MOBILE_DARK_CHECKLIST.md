# Mobile & Dark-Mode Audit Checklist

_Audited on: 2026-11-29 (code-level responsive, overflow, tap-target, focus, and semantic token audit at 375px / 768px / desktop, light & dark modes)._

Note: Live browser visual inspection requires an interactive signed-in Google session, so every route below was audited directly in TSX/CSS source code and fixed where needed. Items in **"Check manually on phone"** need a real device or authenticated DevTools preview.

---

## Global shell, drawers & tokens

- **Verified & fixed in code:**
  - `AppShell` (`src/components/layout/AppShell.tsx`): `<main>` uses `pb-28` (`112px`) clearance above fixed `MobileNav` (`pb-[env(safe-area-inset-bottom)]`), responsive horizontal padding `px-4 sm:px-7 lg:px-10`, and `lg:pl-[264px]` sidebar offset.
  - `MobileHeader` & `MobileNav`: sticky top bar (`lg:hidden`), bottom nav scrolls horizontally cleanly inside `no-scrollbar`, active indicator uses semantic `bg-accent-soft` / `text-accent`.
  - Dark mode palette (`src/index.css`): all surfaces, borders, text, semantic tones (`success`, `warning`, `danger`, `info`), and heatmap `.heat-0..4` scale switch automatically under `.dark` (`#0d0e0c` canvas, `#141513` surface, `#8f8bf7` accent); accent CTAs pair `bg-accent text-white` with `dark:text-[#15132e]` or `dark:text-canvas`.
  - All 12 dialogs/drawers (`ItemComposer`, `MoneyComposer`, `TaskComposer`, `AddProjectDialog`, `LoanDialog`, `RecurringDialog`, `SkillDialog`, `MilestoneDialog`, `GoalDialog`, `ConfirmDialog`, `ClearAllDialog`, `BrowserImportDialog`) use `useDialogFocus` (focus trap, Escape, focus return, body scroll lock) and viewport-bounded `h-full` or `max-h-[85vh]`/`max-h-[88dvh]`/`max-h-[90dvh]` + `overflow-y-auto`.

---

## Per-route audit

| Route | Verified in code | Code-audit limitations | Check manually on phone (375px & dark mode) |
| --- | --- | --- | --- |
| `/login` | Centered `max-w-[420px]` card layout, responsive padding, semantic tokens, clear popup/allowlist error alerts. | Cannot run Google OAuth popup without live Google session. | Verify Google sign-in button contrast in dark mode and popup redirect on mobile Chrome/Safari. |
| `/` (Home) | `grid-cols-2 sm:grid-cols-3` Money KPIs, `lg:grid-cols-2` Task/EMI/Goal cards, recurring due pill wraps cleanly (`flex-wrap`). | Dynamic card text truncation depends on real data length. | Check greeting header wrapping and Upcoming EMIs + Due recurring pill alignment at 375px. |
| `/study` | `ActivityHeatmap` wrapped in `overflow-x-auto no-scrollbar`, `GoalsSection` & Focus cards stack cleanly (`grid-cols-1`). | Heatmap cell sizing & touch tooltips. | Scroll 12-week heatmap horizontally at 375px and verify `.heat-0..4` contrast in dark mode. |
| `/learning` | **Fixed:** disabled HTML5 drag on coarse-pointer touch screens (`LearningBoard`), made unbookmarked Bookmark toggle visible (`opacity-100 sm:opacity-0`) and bumped card icon buttons to `size-9 sm:size-7` (`LearningCard`). | Visual density of kanban columns on portrait vs tablet (`lg:grid-cols-3`). | Test `ActionMenu` move/bookmark/archive actions on touch and verify toolbar filter wrapping at 375px. |
| `/skills` | Responsive card grid (`sm:grid-cols-2 xl:grid-cols-3`), modal dialogs bounded in height. | Long skill goals wrapping. | Confirm skill card progress bars and "+ New skill" button spacing at 375px/768px. |
| `/skills/:id` | Single-column mobile stack expanding to `sm:grid-cols-3` stats, weekly chart bars responsive. | Milestone list density. | Check progress ring + Edit/Delete menu spacing at 375px and milestone checkboxes in dark mode. |
| `/bookmarks` | Responsive filter/search input (`flex-1`), wraps long URLs with `truncate`/`domainFromUrl`. | Multi-line bookmark notes display. | Verify long bookmark titles + bookmark notes + domain badges don't clip at 375px. |
| `/archive` | Simple card list with Restore/Delete `ConfirmDialog`, semantic tokens. | Empty vs populated state balance. | Check Restore and Delete button spacing on narrow rows at 375px. |
| `/activity` | Weekly hours CSS bar chart + grouped activity feed with `truncate`, semantic status badges. | Large grouped histories scroll smoothness. | Verify `WeeklyHoursChart` labels at 375px and badge colors in dark mode. |
| `/settings` | **Fixed:** added `useDialogFocus` and `max-h-[88dvh] overflow-y-auto` to `ClearAllDialog` and `BrowserImportDialog` in `DataToolsSection`. | File input trigger & export blob download on iOS Safari. | Test JSON Export/Import and Clear Data confirmation modals at 375px in dark mode. |
| `/share` | Centered `max-w-md` loading skeleton redirecting to `/learning` with prefilled composer. | Android Chrome Web Share Target intent (`manifest.webmanifest`). | Install PWA on Android Chrome and share a browser URL to confirm `/share` prefill. |
| `/money` (Overview) | Responsive `grid-cols-2 lg:grid-cols-4` stats, `"Due now"` recurring banner wraps cleanly, `MonthStepper` & Add button wrap (`flex-wrap`). | Multi-row bar chart readability at 375px. | Verify 8-week `InOutBars` labels and `"Due now"` card buttons at 375px in dark mode. |
| `/money/transactions` | Search input (`min-w-[180px] flex-1`) + `FilterSelect` bar wraps cleanly; rows use `MoneyEntryRow` with `truncate` and `tabular-nums`. | Filter dropdown alignment across widths. | Test filter bar wrapping and inline row Delete confirmation at 375px. |
| `/money/daily` | `DayStepper` (`flex-wrap`), responsive stats, chronological time display (`tabular-nums`). | Large daily entry lists. | Verify `DayStepper` + `"Add entry"` header wrapping at 375px. |
| `/money/weekly` | **Fixed:** wrapped `"This week's days"` `<table>` in `overflow-x-auto` (`min-w-[320px]`) and switched `today` highlight to `useClock().today`. | Table column tightness with 6-digit INR numbers. | Check `"This week's days"` table scrolling and `"Where it went"` cash-out split at 375px. |
| `/money/monthly` | **Fixed:** tightened calendar horizontal padding (`px-3 sm:px-5`) for 375px 7-column cells and wired Today ring to `useClock().today`. | Compact rupee labels inside 7-column calendar cells at 375px. | Inspect 7-column monthly calendar legibility and Today ring contrast in dark mode at 375px. |
| `/money/loans` | Responsive KPIs (`sm:grid-cols-3`), loan cards (`lg:grid-cols-2`), action buttons wrap cleanly (`flex-wrap`). | Long lender names beside EMI amount. | Verify `"Mark EMI paid"`, `"Edit"`, `"Delete"` button wrapping and progress bar in dark mode at 375px. |
| `/money/recurring` | Active/Paused lists (`flex-wrap`), `"Due now"` banner wraps cleanly, `RecurringDialog` scrolls within viewport. | Row action button density on narrow screens. | Test Pause/Edit/Delete icon buttons and `"Add now"` button layout at 375px. |
| `/money/reports` | **Fixed:** wrapped 5-column Trend `<table>` in `overflow-x-auto` (`min-w-[420px]`), matching `"Category by month"` sticky-left `overflow-x-auto` matrix (`min-w-[620px]`). | Sticky left `Category` column overlap while scrolling horizontally. | Scroll `"Category by month"` and Monthly Trend tables horizontally at 375px in dark mode. |
| `/projects` | Cards use clean `<article>` + `<Link>` separation (`ActionMenu` top-right, `size-8`), expandable Archived section (`flex-wrap`). | 3-column grid break to 1-column mobile. | Test project card `ActionMenu`, Edit dialog color swatches, and Archived restore at 375px. |
| `/projects/board` | Search (`min-w-[180px]`) + 4 `FilterSelect` controls (`flex-wrap`), 1/2/4-col board (`md:grid-cols-2 xl:grid-cols-4`), quick-add inputs, coarse-pointer drag disabled (`ActionMenu` `size-8`). | Column scroll length when many tasks exist. | Test filters, per-column quick-add `Enter`, List view `ActionMenu`, and `TaskComposer` Delete on touch phone. |

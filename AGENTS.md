# AGENTS.md — Daily Jam

Short rules for any AI coding agent working in this repo. For the full roadmap and phases, read `ANTIGRAVITY_PLAN.md`. For current progress, read `PROJECT_STATUS.md`.

## What this project is
**Daily Jam** is a personal workspace app for 1–2 users, with three modules behind a switcher: **Study**, **Money**, **Projects**.
Stack: Vite, React 19, TypeScript, Tailwind v4, react-router-dom 7, lucide-react. Backend (being added): Firebase Auth + Cloud Firestore (free Spark plan), deployed on Vercel. No server code, no Cloud Functions.

## Before you start any task
1. Read `ANTIGRAVITY_PLAN.md` and `PROJECT_STATUS.md`.
2. Continue from the next unfinished step. Do not skip ahead or start a new phase without the owner saying "next".
3. Post a short plan (files you will change) before writing code.

## Architecture rules (do not break)
- **Repository pattern.** Each module has `src/data/<module>/repository.ts` and a provider in `src/store/`. UI components never import Firebase, `localStorage`, or mock data. Firebase code lives only in repository files and `src/lib/firebase.ts`.
- **Keep function signatures** of repositories stable so providers and screens do not change when the storage changes.
- **Derived values** (totals, breakdowns, progress, stats, heatmap) are computed on the client. For Money, only use `src/lib/money/aggregate.ts`; never recompute totals inside components. Never store derived values in the database.
- **Routes are namespaced per module** (`/money/*`, `/projects/*`, Study keeps the unprefixed routes until the Home dashboard moves it to `/study`).

## Money rules
- Amounts are whole-rupee integers, always positive.
- `direction` (`in`/`out`) is separate from `kind`. Loans, lending, borrowing, repayments and investments must never count as income or expense.
- Format currency through `src/lib/money/format.ts` (INR, en-IN grouping). Weeks start on Monday.

## Data rules (Firestore)
- Money and Study live under `users/{uid}/...`; shared Projects live in top-level `projects/{id}` per `PHASE_G_PLAN.md`. Never read or write outside those paths (`approvedUsers/{email}` is used for collaborator sign-in checks per `PHASE_G_PLAN.md`).
- Document ID = the entity's existing `id`.
- Dates in `'YYYY-MM-DD'` form stay strings. Strip `undefined` before writes.
- Bound every query (date range or limit). Use batched writes (max 500 ops) for bulk work.
- Do not attach realtime listeners to collections a screen does not need; unsubscribe on unmount.
- Security rules must keep Money and Study limited to the signed-in, allow-listed user's own `users/{uid}` path, and scope Projects strictly by `participants` / `managers` / `ownerUid`.

## UI rules
- **Keep the existing look and feel.** Use design tokens from `src/index.css` (CSS variables via `@theme inline`); no raw hex colors in components. Use `cn()` for class merging.
- Reuse existing components in `src/components/ui/` and the feature folders. Do not duplicate or restyle them.
- Every screen needs loading skeletons, an empty state, a filtered-empty state (where filtering exists), and an error + retry state.
- Every drag-and-drop interaction must also work through a menu (accessibility and touch).
- Drawers close on `Esc` and submit on `Cmd/Ctrl+Enter`. Keep visible focus rings.
- Calm, specific copy. No cute or exaggerated wording.
- No chart library. Charts are hand-built with CSS/SVG.

## Dependencies and secrets
- Do not add libraries without asking the owner. Pre-approved: `firebase`, `vitest` (and its testing helpers).
- Never commit secrets. Firebase web config goes in `.env.local` as `VITE_FIREBASE_*`; commit only `.env.example`.
- Do not use Cloud Functions or any Blaze-only feature.

## Quality gates (every task)
- `npm run build` passes (no TypeScript errors).
- `npm run lint` has 0 errors. Do not add lint suppressions to hide warnings.
- Add or update tests when you change `aggregate.ts`, the Study progress derivation, or loan/EMI logic (once Vitest exists).
- Check new screens at 375px and 768px widths and in dark mode.
- Update `PROJECT_STATUS.md` (done, remaining, known issues, exact next step), then commit with a clear message.

## Do NOT
- Rebuild or redesign existing screens, or migrate the framework or styling system.
- Build the AI assistant. Only the stub in `src/lib/ai/` and the `VITE_AI_ENABLED=false` flag are allowed for now.
- Delete the user's data or the old `localStorage` keys automatically. Any import or reset must be an explicit, confirmed user action.
- Seed demo data into a new user's Firestore automatically.
- Remove an existing screen or feature without the owner's approval.

## When something is unclear
Pick the simplest option that fits the existing code, state your assumption in your summary, and continue. Stop and ask the owner only if a change would remove or visibly alter an existing screen, or when a step needs the owner (Firebase console setup, environment values, deploying security rules). In that case, list the exact steps needed and wait.

## Handoff
If a session ends, the next one must be able to resume from `PROJECT_STATUS.md` alone. Keep it accurate.

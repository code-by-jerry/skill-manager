# ANTIGRAVITY_PLAN.md — Daily Jam: Continue Build (Frontend + Firebase Backend)

> **Read this file completely before writing any code.** It replaces any older `PROJECT_SPEC.md` where they conflict. Work one phase at a time. After each phase, stop and report. Do not start the next phase until the owner says "next".

---

## 1. Context

**Daily Jam** (originally started under the working name Loop) is a personal daily workspace for 1–2 users: one React app with three modules behind a switcher.

| Module | Purpose |
|--------|---------|
| **Study** | Learning items, skills, goals (target role), milestones, bookmarks |
| **Money** | Personal account book: in/out, expenses, income, loans, EMI, lend/borrow, reports |
| **Projects** | Projects, kanban tasks, subtasks |

**Stack (existing, keep it):** Vite, React 19, TypeScript, Tailwind v4, react-router-dom 7, lucide-react. Hand-built charts (no chart library).

**Current state:** The app was built in another tool (Freebuff). It was front-end only with data in `localStorage` (keys `loop-money-v1`, `loop-projects-v1`, and a Study key `loop-study-v1` if Phase 1 was done). The owner reports Freebuff completed **Phase 2** and **started Phase 3**, with Phase 3's completion **unknown**. Do not assume. Verify it (Phase A).

**Target state:** The same app, finished, backed by **Firebase Authentication + Cloud Firestore (free Spark plan)**, deployed **serverless on Vercel**, usable from phone and laptop.

**Not now (do NOT build):** AI assistant (planned for later on a VPS, see section 12), bank/UPI sync, multi-user sharing, notifications, native apps.

---

## 2. Non-negotiable rules

1. **Keep the existing look and feel.** Preserve design tokens in `src/index.css`, colors, spacing, and component style. Reuse existing components; never duplicate or restyle them.
2. **Keep the repository pattern.** Each module has `src/data/<module>/repository.ts` and a context provider in `src/store/`. UI components NEVER call Firestore, `localStorage`, or mock data directly. Firebase is introduced **only inside repository files** (plus a shared `src/lib/firebase.ts`).
3. **Money rules:** whole-rupee integers, always positive. `direction` (in/out) is separate from `kind`. Loans, lending and repayments must never count as income or expense. All derived totals come from `src/lib/money/aggregate.ts`; never recompute in components.
4. **Every drag interaction keeps a menu fallback.**
5. **No new libraries** except those named in this plan (`firebase`, `vitest` and its testing helpers). Ask first for anything else.
6. **No secrets in the repo.** Firebase web config goes in `.env.local` (`VITE_FIREBASE_*`) and Vercel env settings. Commit only `.env.example`.
7. **Free-plan safe:** no Cloud Functions, no Blaze-only features, no server code. Everything runs client-side protected by Firestore Security Rules.
8. After every phase: run `npm run build` and `npm run lint` (0 errors), update `PROJECT_STATUS.md`, commit with a clear message, then stop and summarize.

---

## 3. Phase overview

| Phase | Goal | Backend needed? | Status |
|-------|------|-----------------|--------|
| **A** | Audit actual state; finish remaining Phase 3 work (cross-module links, Home dashboard) | No | ✅ Complete |
| **B** | Firebase project wiring, Google login, allowlist, Firestore rules | Yes | ✅ Complete |
| **C** | Swap the three repositories to Firestore; migrate local data | Yes | ✅ Complete |
| **D** | Deploy to Vercel; PWA basics | Yes | ✅ Complete |
| **E** | Money depth: loans/EMI, recurring, time field | Yes | ✅ Complete |
| **F** | Projects depth + quality pass (tests, error boundary, mobile) | Yes | ✅ Complete |

Phase order reason: Firebase comes before Money/Projects depth, so those features are built once against the real database and not twice.

---

## PHASE A — Audit, then finish Phase 3

### A1. Audit (do this first, change no code yet)
Inspect the repository (`git log`, `PROJECT_STATUS.md` if present, and the code) and write `STATE_AUDIT.md` with a table marking each item below as **Done / Partial / Missing**, with the file paths as evidence:

**Phase 1 (Study real)**
- Study persists to `localStorage` (`loop-study-v1`) via a repository.
- Skill progress, hours and finished count are derived from items and milestones.
- Skill edit/delete; milestone add/edit/delete/tick.
- Goal ("target role") grouping skills with overall progress; goals section on the Study dashboard.

**Phase 2 (quick save + Study screens)**
- URL source auto-detect in the item drawer (instagram, youtube, article, course, other); "free resource" flag.
- Bookmarks, Archive, Activity, Settings screens built (no `ComingSoonPage` left).

**Phase 3 (cross-module links)**
- `projectId` on money entries; project picker in the money drawer; project filter on Transactions.
- Project card/board shows total linked spend and a Money panel.
- `milestoneId` on project tasks; "Create task from milestone"; "Learning" badge; prompt to mark the milestone done when its task completes.
- Combined **Home dashboard** at `/` (money this month, tasks due today/overdue, active goal progress, upcoming EMIs), with the old Study dashboard moved to `/study`.

Also record: build result, lint result, any runtime errors on the main routes, and the current localStorage keys and data shapes.

### A2. Fix and finish
Complete every Partial/Missing item from Phase 1–3 above, following the existing patterns. Fix anything broken the audit found. Note: `upcoming EMIs` on Home depends on loans (Phase E), so show a placeholder card until then, with the real data wired in Phase E.

**Done when:** audit table is all Done (except the EMI card), build and lint pass, and the owner can click through links between modules.

---

## PHASE B — Firebase setup and auth

### B1. Owner prerequisites (ask the owner to do these; give them clear steps)
1. Create a Firebase project (free Spark plan).
2. Add a **Web app**, copy the config values into `.env.local` using the names in `.env.example`.
3. Enable **Authentication → Google** provider.
4. Create a **Firestore database** (production mode, a region near India such as `asia-south1`).
5. Provide the allowed emails (1–2) for `VITE_ALLOWED_EMAILS`.

### B2. Implementation
- `npm i firebase`.
- `src/lib/firebase.ts`: initialise app, `getAuth`, and Firestore with `persistentLocalCache` + `persistentMultipleTabManager` for offline support.
- `.env.example`:
  ```
  VITE_FIREBASE_API_KEY=
  VITE_FIREBASE_AUTH_DOMAIN=
  VITE_FIREBASE_PROJECT_ID=
  VITE_FIREBASE_STORAGE_BUCKET=
  VITE_FIREBASE_MESSAGING_SENDER_ID=
  VITE_FIREBASE_APP_ID=
  VITE_ALLOWED_EMAILS=you@gmail.com,second@gmail.com
  ```
- `src/store/AuthProvider.tsx` + `useAuth()` hook: current user, loading state, `signInWithGoogle`, `signOut`.
- **Login page** (`/login`) in the existing visual style. Route guard wrapping the app shell: signed-out users go to `/login`.
- **Allowlist check:** if the signed-in email is not in `VITE_ALLOWED_EMAILS`, sign out and show a friendly "This account is not allowed" message.
- Show the user's avatar/name and a Sign out action in the sidebar footer and mobile header.

### B3. Firestore Security Rules
Create `firestore.rules`:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function allowedEmail() {
      return request.auth != null
        && request.auth.token.email in ['you@gmail.com', 'second@gmail.com'];
    }
    match /users/{uid}/{document=**} {
      allow read, write: if allowedEmail() && request.auth.uid == uid;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```
The owner must replace the placeholder emails and paste the rules in Firebase Console → Firestore → Rules (or deploy with Firebase CLI). Add `firebase.json` and `.firebaserc` only if using the CLI.

**Done when:** a non-allowed Google account cannot read data, an allowed one can sign in and out, and the app still shows the existing (local) data.

---

## PHASE C — Firestore repositories and data migration

### C1. Data layout
Everything lives under the signed-in user:

```
users/{uid}/moneyEntries/{id}
users/{uid}/loans/{id}                 (added in Phase E)
users/{uid}/projects/{id}
users/{uid}/tasks/{id}
users/{uid}/learningItems/{id}
users/{uid}/skills/{id}
users/{uid}/milestones/{id}
users/{uid}/goals/{id}
users/{uid}/focusTasks/{id}
users/{uid}/activityEvents/{id}
users/{uid}/meta/settings              (profile, preferences: weekly hours goal, etc.)
users/{uid}/meta/migration             ({ localImportDone: boolean, at })
```

Rules for the mapping:
- Keep the existing TypeScript types. Document ID = the entity's existing `id`.
- Dates that are `'YYYY-MM-DD'` strings stay strings (simple range queries and no timezone bugs). Timestamps like `createdAt`, `completedAt` stay ISO strings unless the existing types say otherwise.
- Remove `undefined` values before writing (Firestore rejects them).
- Subtasks stay embedded inside the task document. Milestones, activity events etc. remain separate collections as above.
- `DashboardData` and derived values (`stats`, `heatmap`, `week`, `topSkills`, etc.) are **computed on the client** from the collections, as the existing code already does. Never store derived values.

### C2. Swap the repositories
For each of `studyApi`, `moneyApi`, `projectsApi`:
- Keep the **same exported function signatures** so providers and UI do not change.
- Replace the localStorage + simulated latency with Firestore reads and writes under `users/{uid}/...`. Remove the artificial delays.
- Get `uid` from the auth state (pass it in or read `auth.currentUser`); a repository call with no signed-in user must throw a clear error.
- Use **batched writes** (max 500 operations each) for bulk operations such as migration and clearing.
- Money entries: load the **last 13 months** by default with a `date` range query, and provide a "load older" path for the Reports screen when the user selects a larger range. Keep aggregation in `aggregate.ts` unchanged.
- With the persistent local cache enabled, prefer `onSnapshot` listeners inside the providers for live updates across devices, and unsubscribe on unmount. Do not attach listeners to collections that a screen does not need.
- Keep optimistic UI behaviour that already exists; surface Firestore errors through the existing error + retry states and toasts.

### C3. First-run behaviour
- A new, empty account starts **empty** (do not auto-seed the mock data into Firestore).
- Add in Settings a **"Load demo data"** button (explicit, with confirm) that writes the seeded mock data, and a **"Clear all data"** button with a strong confirm. Both use batched writes.

### C4. One-time import from localStorage
In Settings, add **"Import data from this browser"**:
1. Reads the three old keys (`loop-money-v1`, `loop-projects-v1`, `loop-study-v1`), validates the shapes, and shows a preview with counts.
2. On confirm, writes everything to Firestore with batched writes, then sets `meta/migration.localImportDone = true`. Never delete the localStorage data automatically.
3. Idempotent: running it twice must not create duplicates (same document IDs).

Also add **Export all data (JSON)** and **Import from JSON backup** (validated, with a confirm before overwriting).

### C5. Acceptance
- Sign in on two browsers: a change on one appears on the other.
- Reload keeps all data in all three modules (Study now persists).
- Turning the network off and adding an entry still works, and it syncs when back online.
- No component imports `firebase/*` (only repository files and `lib/firebase.ts`).
- `aggregate.ts` outputs for the migrated data match the pre-migration numbers.

---

## PHASE D — Deploy (Vercel) and PWA

1. Add `vercel.json` so client-side routes work:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```
2. Deploy the Vite build to Vercel (build command `npm run build`, output `dist`). Add all `VITE_*` variables in Vercel project settings.
3. In Firebase Console → Authentication → Settings → **Authorized domains**, add the Vercel domain (and any custom domain), otherwise Google sign-in fails on production.
4. PWA: `manifest.webmanifest` (name, short_name, icons 192/512, `display: standalone`, theme and background colors from the design tokens), a basic service worker for app-shell caching (use `vite-plugin-pwa` only after asking the owner), and install prompt behaviour on mobile.
5. Optional: a `share_target` in the manifest pointing to a `/share` route that opens the Study item drawer prefilled with the shared URL. (Works on Android Chrome; iOS support is limited, so manual paste remains the main flow.)
6. Update `README.md`: project description, stack, how to run, how to configure Firebase, how to deploy.

**Done when:** the production URL signs in with an allowed account, shows the owner's data, and is installable on a phone.

---

## PHASE E — Money depth

1. **Loan entity** `{ id, name, lender, principal, emiAmount, dayOfMonth, totalEmis, paidEmis, status: active|closed, startDate }` with a repository (Firestore) and a **Loans screen** at `/money/loans`: list with "x of y EMIs paid", remaining amount, next due date, progress bar.
2. **Mark EMI paid** creates an `emi` money entry (kind `emi`, direction `out`, linked by `loanId`) and increments `paidEmis`; auto-close at the last EMI. Add an optional `loanId` field to `MoneyEntry`.
3. Wire the Home dashboard "Upcoming EMIs" card (next 7 days) to real loan data.
4. **Recurring entries:** a `recurring` collection (monthly: day, amount, kind, category, method, note). A "Due now" banner generates the entries on confirm; never create entries silently.
5. **Time field:** optional `time` (`HH:mm`) on entries; Daily and Transactions lists sort by date then time.
6. **Copy fixes:** separate "cash out" from "spending" in the "Where it went" card; add a short hint explaining net cash vs savings rate.
7. Optional: simple per-category monthly **budgets** with a progress bar on the Money overview. Do this only if time remains.

---

## PHASE F — Projects depth and quality

1. Projects: edit (name, colour, status, due date), archive and delete (with confirm and what happens to its tasks); task search and filters; confirm on task delete.
2. Error boundary around the app shell; route-level `React.lazy` code splitting.
3. Focus trap and focus return for all drawers and dialogs; refresh "today" boundaries at midnight and on tab focus.
4. Tests: `npm i -D vitest` and write unit tests for `src/lib/money/aggregate.ts`, the Study progress derivation, and the loan/EMI logic. Add an `npm run test` script.
5. Fix the lint warnings where practical (no `eslint-disable` style suppressions).
6. Mobile (375 px, 768 px) and dark-mode visual pass on every route; fix layout bugs.
7. Touch support: ensure every drag interaction has a working menu fallback on phones.

---

## 4. Definition of done (whole project)

- [ ] Google login with allowlist works; unauthorized accounts cannot read data (verified in the Firestore rules playground or with a second account).
- [x] All three modules persist in Firestore and sync across devices.
- [x] Study skill progress is derived, not mock; goals, milestones, bookmarks, archive, activity and settings all work.
- [x] Money entries can link to projects; tasks can link to milestones; Home dashboard shows combined data.
- [x] Loans/EMIs, recurring entries and the time field work.
- [x] Browser localStorage import, JSON export/import, and demo seed load/remove are wired in Settings.
- [x] Vercel rewrite + PWA manifest/SW implemented (`npm run build` + `README.md` deploy checklist ready for final production verification).
- [x] `npm run build`, `npm run lint` and `npm run test` all pass.
- [x] `README.md` and `PROJECT_STATUS.md` are accurate.

---

## 5. Performance and cost notes (Firebase free plan)

- Firestore's free tier is roughly 1 GiB storage and about 50K reads / 20K writes per day (check current limits in the Firebase pricing page). Personal use stays far below this if you follow these rules:
  - Always bound queries (date ranges, limits). Never read an entire large collection on every screen.
  - Use the persistent cache; after the first load, listeners only bill for changed documents.
  - Use batched writes for bulk operations.
- Do not store derived or aggregated values; compute on the client.
- Avoid unbounded realtime listeners on the Home dashboard; load with one-time reads or scoped listeners.

---

## 6. Working agreement for the agent

1. Before each phase, post a short plan (files to change and any questions), then implement.
2. If a requirement is ambiguous, choose the simplest option that fits the existing code, state the assumption in your summary, and continue. Stop and ask only if a change would remove or visibly change an existing screen.
3. Keep commits small and meaningful, one per sub-task where possible.
4. Maintain `PROJECT_STATUS.md` after every phase: done, remaining, known issues, and the exact next step. If a session ends, the next session must be able to resume from this file alone.
5. When something needs the owner (Firebase console steps, env values, rules deployment), list the exact steps and wait.

---

## 7. First prompt to give Antigravity

> Read ANTIGRAVITY_PLAN.md completely. This is an existing Vite + React + TypeScript app called Loop that I partly built in another tool. Do NOT rebuild or restyle it. Start with PHASE A step A1 only: audit the repository, write STATE_AUDIT.md with the Done/Partial/Missing table, and stop. Do not change any code yet. After I review the audit I will tell you to continue with A2.

## 8. Prompt to resume in any new session

> Read ANTIGRAVITY_PLAN.md and PROJECT_STATUS.md. Continue with the next unfinished step exactly as described, follow all rules in section 2, and stop after finishing the current phase with a short summary.

---

## 9. Future: AI assistant (do NOT build now)

Once the owner has a VPS: run a free open-source model (for example with Ollama) behind a small API, and add spell-correct, rewrite, suggestions and learning recommendations to text fields (notes, task descriptions, resource notes). Prepare only these extension points now, with no feature work:
- A `src/lib/ai/client.ts` stub exporting `suggest(text)`, `rewrite(text)`, `chat(messages)` that currently throw "Not enabled."
- A flag `VITE_AI_ENABLED=false`.
- Keep notes and descriptions as plain strings.

---

## 10. Future work

- Optional per-category monthly **budgets** with progress bars on the Money overview.
- **CSV import** alongside the existing JSON backup import and CSV export.
- **Recurring edit history** (tracking past amount/day changes per rule).
- **Firebase App Check** (reCAPTCHA Enterprise / Play Integrity) to restrict Firestore/Auth calls to legitimate app clients.
- **Splitting the Firebase SDK** (`firebase/auth` + `firebase/firestore`) out of the initial main bundle (e.g. dynamic import after `/login` or manual chunking) to trim initial JS payload below 500 kB.

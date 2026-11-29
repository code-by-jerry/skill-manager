# Daily Jam

A personal daily workspace for 1–2 owners and invited project collaborators behind one shell:
- **Study (owners only):** learning items (board + list), bookmark notes, derived skills & milestones, target goals, 12-week activity heatmap & streaks, archive, and Web Share Target (`/share`).
- **Money (owners only):** daily account book (whole-rupee INR), entry time sorting, category & cash-out breakdowns, weekly/monthly/reports views, Loans & EMIs (`/money/loans`), monthly recurring rules (`/money/recurring`), and CSV/JSON export.
- **Projects (owners + invited teammates):** shared top-level projects with sequential task codes (`KEY-N`), assignees, estimates, tags, batched activity log + `@email` comments, team invites (`approvedUsers`) & role-based access (`Owner`, `Manager`, `Member`), board & list views, My Tasks (`/projects/tasks`), persistent timer + weekly timesheet (`/projects/time`), Day planner (`/projects/planner`), client-derived Inbox (`/projects/inbox`), Manager Workload (`/projects/workload`), and Reports + CSV export (`/projects/reports`), plus owner-only Study milestone links and Money spend totals.

- **Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4, react-router-dom 7, lucide-react, Firebase Auth + Cloud Firestore, `vite-plugin-pwa`, Vitest, `@firebase/rules-unit-testing`, `firebase-tools` (`14.x`), oxlint.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config (`VITE_FIREBASE_*`), `VITE_ALLOWED_EMAILS` (comma-separated allow-listed Google emails for **full users**), and keep `VITE_AI_ENABLED=false`.
3. Start the dev server (service worker is disabled in dev):
   ```bash
   npm run dev
   ```
4. Verify unit tests, Firestore rules tests, types/bundle, and lint:
   ```bash
   npm run test        # single unit test run (also npm run test:watch)
   npm run test:rules  # runs Firestore Emulator (local demo project) against rendered firestore.rules
   npm run build
   npm run lint
   ```

## Firebase configuration & Security Rules

- **Authentication:** Enable **Authentication → Sign-in method → Google** in Firebase Console.
- **Firestore:** Create a Cloud Firestore database in production mode (`users/{uid}/...` for private Study/Money and user state, `approvedUsers/{email}` for invited collaborator access, and top-level `projects/{id}` for shared projects).
- **Security Rules (`npm run rules:render`):**
  1. Keep placeholder emails (`you@example.com`, `partner@example.com`) untouched inside [`firestore.rules`](./firestore.rules) in git.
  2. Set `VITE_ALLOWED_EMAILS` in `.env.local` to the full-access Google email addresses.
  3. Render the publishable rules file (gitignored):
     ```bash
     npm run rules:render
     ```
  4. Confirm the generated `firestore.rules.publish` file contains the real allow-listed addresses inside `fullUsers()`, then copy its contents into **Firebase Console → Firestore Database → Rules** and click **Publish**.
  5. Repeat `npm run rules:render` and republish whenever you add or remove a full user in `VITE_ALLOWED_EMAILS`. (Never run `firebase deploy` or point local rules tests at a live project.)
- **Authorized domains:** Add your production Vercel domain (and any custom domain) under **Firebase Console → Authentication → Settings → Authorized domains** so `signInWithPopup` works in production.

## Sharing & Invite Flow

- **Full users** (`VITE_ALLOWED_EMAILS` + `fullUsers()` in rules) have full access to Study, Money, Home, Settings Data Tools, creating projects, and managing `Managers` (owners) or `Members` (managers).
- **Invited collaborators** are added by Gmail inside a project's **Team** dialog (which registers them in `approvedUsers/{email}` and adds them to the project's `team` and `participants`). Share the copyable project link with them and have them sign in with that exact Google account.
- **Projects-only restriction:** Non-full invitees join as `Member`, see only projects shared with them under **Shared with me**, cannot see Study, Money, Home (`/` redirects to `/projects`), or Data Tools, and cannot edit project settings/team or delete tasks created by others.
- **Uninvited accounts:** Any other Google account is signed out immediately with `"Your account has not been invited to any project."`.

## Deploying to Vercel

1. Ensure `.env.local` and `firestore.rules.publish` stay untracked (`.gitignore` excludes both) and push your branch to GitHub.
2. In the Vercel dashboard, click **Add New → Project** and import your GitHub repository:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add all required **Environment Variables** (from `.env.example` / `.env.local`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_ALLOWED_EMAILS` (comma-separated allow-listed full-user Google email addresses)
   - `VITE_AI_ENABLED` (`false`)
4. Click **Deploy**. `vercel.json` rewrites client routes (`/study`, `/money/*`, `/projects/*`, `/share`, `/login`) to `/index.html` while keeping `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `icons/*`, and `assets/*` directly servable.
5. Add your Vercel production domain to **Firebase Console → Authentication → Settings → Authorized domains**.

### Post-deploy checklist

- [ ] **Owner login (Account A):** Sign in with an allow-listed full Google account, confirm Home/Study/Money/Projects all load, and verify shared rules were published via `firestore.rules.publish`.
- [ ] **Invite collaborator (Account B):** Open a project's **Team** dialog as Account A, add Account B (a non-allow-listed Gmail) as a Member, copy the project link, sign in with Account B on another browser/profile, and confirm Account B sees the shared project under **Shared with me**, cannot navigate to `/`, `/study`, or `/money`, cannot see Study/Money data or edit project settings/team, and sees a friendly notice when removed from the team.
- [ ] **Stranger rejection (Account C):** Sign in with an uninvited Google account and confirm it is signed out with `"Your account has not been invited to any project."`.
- [ ] **Deep routes & offline:** Refresh `/money/transactions`, `/money/loans`, `/projects/board`, and `/skills`; toggle offline mode for task edits/money entries (and confirm new task creation rejects cleanly offline without duplicate codes).
- [ ] **Install on phone & dark-mode checks:** Install PWA on Android/iOS (verify `/share` target) and walk through [`MOBILE_DARK_CHECKLIST.md`](./MOBILE_DARK_CHECKLIST.md).

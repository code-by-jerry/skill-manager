# Daily Jam

A personal daily workspace for 1–2 users with three modules behind one shell:
- **Study:** learning items (board + list), bookmark notes, derived skills & milestones, target goals, 12-week activity heatmap & streaks, archive, and Web Share Target (`/share`).
- **Money:** daily account book (whole-rupee INR), entry time sorting, category & cash-out breakdowns, weekly/monthly/reports views, Loans & EMIs (`/money/loans`), monthly recurring rules (`/money/recurring`), and CSV/JSON export.
- **Projects:** projects (edit, archive/restore, batched delete), kanban board & list view, search + priority/status/due filters, per-column quick-add, subtasks, Study milestone links, and Money spend links.

- **Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4, react-router-dom 7, lucide-react, Firebase Auth + Cloud Firestore, `vite-plugin-pwa`, Vitest, oxlint.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config (`VITE_FIREBASE_*`), `VITE_ALLOWED_EMAILS` (comma-separated allow-listed Google emails), and keep `VITE_AI_ENABLED=false`.
3. Start the dev server (service worker is disabled in dev):
   ```bash
   npm run dev
   ```
4. Verify tests, types/bundle, and lint:
   ```bash
   npm run test        # single run (also npm run test:watch)
   npm run build
   npm run lint
   ```

## Firebase configuration

- **Authentication:** Enable **Authentication → Sign-in method → Google** in Firebase Console.
- **Firestore:** Create a Cloud Firestore database in production mode (`users/{uid}/...`).
- **Security Rules:** Open [`firestore.rules`](./firestore.rules), replace the placeholder emails inside `allowedEmail()` with your allow-listed Google emails, and publish them under **Firebase Console → Firestore Database → Rules**.
- **Authorized domains:** Add your production Vercel domain (and any custom domain) under **Firebase Console → Authentication → Settings → Authorized domains** so `signInWithPopup` works in production.

## Deploying to Vercel

1. Ensure `.env.local` stays untracked (`.gitignore` excludes it) and push your branch to GitHub.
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
   - `VITE_ALLOWED_EMAILS` (comma-separated allow-listed Google email addresses)
   - `VITE_AI_ENABLED` (`false`)
4. Click **Deploy**. `vercel.json` rewrites client routes (`/study`, `/money/*`, `/projects/*`, `/share`, `/login`) to `/index.html` while keeping `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `icons/*`, and `assets/*` directly servable.
5. Add your Vercel production domain to **Firebase Console → Authentication → Settings → Authorized domains**.

### Post-deploy checklist

- [ ] **Login & allowlist:** Sign in with an allow-listed Google account, and confirm a non-allow-listed account is rejected with `"This account is not allowed..."`.
- [ ] **Deep routes:** Refresh `/money/transactions`, `/money/loans`, `/projects/board`, and `/skills` and confirm each loads without a 404.
- [ ] **Offline entry:** Turn off network in DevTools (or airplane mode), add a money entry or project task, verify it updates immediately, then reconnect and confirm it syncs to Firestore.
- [ ] **Install on phone:** On Android Chrome tap **Install app** (also verify sharing a URL to `/share`); on iOS Safari tap **Share → Add to Home Screen** (`DJ` icon, standalone launch).
- [ ] **Phone & dark-mode checks:** Walk through [`MOBILE_DARK_CHECKLIST.md`](./MOBILE_DARK_CHECKLIST.md) on a real phone.

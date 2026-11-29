# Deploying Daily Jam to Vercel

## 1. Push to GitHub

Ensure `.env.local` stays untracked (`.gitignore` excludes it) and push your branch to GitHub.

## 2. Import the project in Vercel

1. In the Vercel dashboard, click **Add New → Project** and import your GitHub repository.
2. Configure the project settings:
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
4. Click **Deploy**.

`vercel.json` is already configured so client routes (`/study`, `/money/*`, `/projects/*`, `/share`, `/login`) rewrite to `/index.html` while `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `icons/*`, and `assets/*` are served directly.

## 3. Configure Firebase for production

1. **Authorized domains:**
   - Open **Firebase Console → Authentication → Settings → Authorized domains**.
   - Click **Add domain** and add your Vercel production domain (e.g. `daily-jam.vercel.app`) plus any custom domain.
2. **Firestore Security Rules:**
   - Open **Firebase Console → Firestore Database → Rules**.
   - Paste the contents of [`firestore.rules`](./firestore.rules) with your allow-listed email addresses inside `allowedEmail()` and click **Publish**.

## 4. Post-deploy verification checklist

- [ ] **Login & allowlist:** Open the Vercel URL, sign in with an allow-listed Google account, and confirm a non-allow-listed account is rejected with `"This account is not allowed..."`.
- [ ] **Reload on deep routes:** Navigate to `/money/transactions`, `/projects/board`, and `/skills`, refresh the browser, and confirm each loads without a 404.
- [ ] **Offline entry:** Turn off network in DevTools (or airplane mode), add a money entry or project task, verify it updates immediately, then reconnect and confirm it syncs to Firestore.
- [ ] **Install on phone:**
  - **Android Chrome:** Tap the install prompt or menu → **Install app**, launch from the home screen in standalone mode, and test sharing a URL to **Daily Jam** (`/share` opens the Study composer prefilled).
  - **iOS Safari:** Tap **Share → Add to Home Screen** and confirm the `DJ` icon and standalone launch work.

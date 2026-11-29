# Daily Jam

A personal daily workspace for **Study** (learning items, skills, goals, milestones, bookmarks, activity), **Money** (daily account book, breakdowns, reports), and **Projects** (projects, kanban board, subtasks).

- **Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4, react-router-dom 7, lucide-react, Firebase Auth + Cloud Firestore, `vite-plugin-pwa`.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config (`VITE_FIREBASE_*`) plus `VITE_ALLOWED_EMAILS` (comma-separated allow-listed Google emails).
3. Start the dev server (service worker is disabled in dev):
   ```bash
   npm run dev
   ```
4. Build and lint:
   ```bash
   npm run build
   npm run lint
   ```

## Firebase configuration

- **Authentication:** Enable **Authentication → Sign-in method → Google** in Firebase Console.
- **Firestore:** Create a Cloud Firestore database in production mode (`users/{uid}/...`).
- **Security Rules:** Open [`firestore.rules`](./firestore.rules), replace/verify the allow-listed emails inside `allowedEmail()`, and publish them under **Firebase Console → Firestore Database → Rules**.
- **Authorized domains:** Add your production Vercel domain (and any custom domain) under **Firebase Console → Authentication → Settings → Authorized domains** so `signInWithPopup` works in production.

## Deploy

See [`DEPLOY.md`](./DEPLOY.md) for the full Vercel setup, required environment variables, and post-deploy PWA checklist.

# Daily Jam

A personal daily workspace for **Study** (learning items, skills, goals, milestones), **Money** (daily account book, breakdowns, reports), and **Projects** (projects, kanban board, subtasks).

- **Stack:** Vite, React 19, TypeScript, Tailwind CSS v4, react-router-dom 7, lucide-react, Firebase Auth + Cloud Firestore.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config plus `VITE_ALLOWED_EMAILS` (comma-separated allow-listed Google emails).
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Checks:
   ```bash
   npm run build
   npm run lint
   ```

## Firebase Security Rules

`firestore.rules` restricts all reads and writes to `users/{uid}/...` for signed-in, email-verified accounts in the allowlist, and denies everything else.

To deploy the rules in Firebase Console:

1. Open [`firestore.rules`](./firestore.rules) and replace the placeholder emails (`you@gmail.com`, `second@gmail.com`) inside `allowedEmail()` with the exact 1–2 Google email addresses from `VITE_ALLOWED_EMAILS`.
2. In the **Firebase Console**, go to **Firestore Database → Rules**.
3. Paste the updated rules into the editor and click **Publish**.

> Do not commit real personal emails inside `firestore.rules` if keeping the repo public, or only edit them directly in the Firebase Console rules editor.

## Authorized domains (before/after Vercel deploy)

Google Sign-In (`signInWithPopup`) will reject requests from any domain that is not authorized (`auth/unauthorized-domain`).

1. In the **Firebase Console**, go to **Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add your production Vercel domain (for example `your-app.vercel.app`) and any custom domain you attach later. (`localhost` is already included by default for local development.)

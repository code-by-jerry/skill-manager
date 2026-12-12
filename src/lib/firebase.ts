import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

const envValues: Record<(typeof REQUIRED_FIREBASE_ENV_KEYS)[number], string | undefined> = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const missingFirebaseEnvKeys: string[] = REQUIRED_FIREBASE_ENV_KEYS.filter(
  (key) => !envValues[key]?.trim(),
)

export const firebaseReady = missingFirebaseEnvKeys.length === 0

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null

if (firebaseReady) {
  const alreadyInitialized = getApps().length > 0

  app = alreadyInitialized
    ? getApp()
    : initializeApp({
        apiKey: envValues.VITE_FIREBASE_API_KEY,
        authDomain: envValues.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: envValues.VITE_FIREBASE_PROJECT_ID,
        storageBucket: envValues.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: envValues.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: envValues.VITE_FIREBASE_APP_ID,
      })

  auth = getAuth(app)
  db = alreadyInitialized
    ? getFirestore(app)
    : initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
}

export async function getCurrentUserIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null
  try {
    return await auth.currentUser.getIdToken()
  } catch {
    return null
  }
}

export { app, auth, db }

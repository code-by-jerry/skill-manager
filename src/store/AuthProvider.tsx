import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { FirebaseError } from 'firebase/app'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { isFullUserEmail, isSuperAdminEmail } from '../lib/auth/allowlist'
import { auth, db } from '../lib/firebase'
import { normalizeEmail } from '../lib/projects/shared'
import { AuthContext, type WorkspaceRole } from './auth-context'

const NOT_INVITED_MESSAGE = 'Your account has not been invited to any project.'

async function resolveUserAccess(nextUser: User): Promise<WorkspaceRole | 'denied'> {
  const email = nextUser.email ? normalizeEmail(nextUser.email) : ''
  if (!email) return 'denied'
  if (isSuperAdminEmail(email)) return 'super-admin'
  if (isFullUserEmail(email)) return 'admin'
  if (!db) return 'denied'

  try {
    const adminSnap = await getDoc(doc(db, 'admins', email))
    if (adminSnap.exists()) return 'admin'
  } catch {
    /* ignore and check approvedUsers */
  }

  try {
    const snap = await getDoc(doc(db, 'approvedUsers', email))
    return snap.exists() ? 'member' : 'denied'
  } catch {
    return 'denied'
  }
}

function mapAuthError(error: unknown): string {
  const code =
    error instanceof FirebaseError
      ? error.code
      : typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : ''

  if (code === 'auth/popup-blocked') {
    return 'The sign-in popup was blocked by your browser. Allow popups for this site and try again.'
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in popup was closed before finishing. Try again when ready.'
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain'
    return `This domain (${host}) is not authorized for Google sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
  }
  if (code === 'auth/network-request-failed') {
    return 'Could not reach Google sign-in. Check your internet connection and try again.'
  }

  return 'Could not sign in with Google. Please try again.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<WorkspaceRole | null>(null)
  const [loading, setLoading] = useState(() => Boolean(auth))
  const [signingIn, setSigningIn] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    const firebaseAuth = auth
    if (!firebaseAuth) return

    let active = true
    let generation = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      const currentGen = ++generation

      if (!nextUser) {
        setUser(null)
        setRole(null)
        setLoading(false)
        return
      }

      void resolveUserAccess(nextUser).then((access) => {
        if (!active || currentGen !== generation) return

        if (access === 'denied') {
          setUser(null)
          setRole(null)
          setAuthError(NOT_INVITED_MESSAGE)
          setLoading(false)
          void firebaseSignOut(firebaseAuth)
          return
        }

        setAuthError(null)
        setUser(nextUser)
        setRole(access)
        setLoading(false)
      })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!auth) return

    setAuthError(null)
    setSigningIn(true)

    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const credential = await signInWithPopup(auth, provider)

      const access = await resolveUserAccess(credential.user)
      if (access === 'denied') {
        setAuthError(NOT_INVITED_MESSAGE)
        await firebaseSignOut(auth)
      }
    } catch (error) {
      setAuthError(mapAuthError(error))
    } finally {
      setSigningIn(false)
    }
  }, [])

  const signOut = useCallback(async () => {
    if (!auth) return
    setAuthError(null)
    await firebaseSignOut(auth)
  }, [])

  const isSuperAdmin = role === 'super-admin'
  const isFullUser = role === 'super-admin' || role === 'admin'

  const value = useMemo(
    () => ({
      user,
      role,
      isSuperAdmin,
      isFullUser,
      loading,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
    }),
    [user, role, isSuperAdmin, isFullUser, loading, signingIn, authError, signInWithGoogle, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

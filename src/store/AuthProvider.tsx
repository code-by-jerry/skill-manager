import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { FirebaseError } from 'firebase/app'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { auth } from '../lib/firebase'
import { AuthContext } from './auth-context'

function parseAllowedEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  )
}

const allowedEmails = parseAllowedEmails(import.meta.env.VITE_ALLOWED_EMAILS)

function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return allowedEmails.has(email.trim().toLowerCase())
}

const NOT_ALLOWED_MESSAGE =
  allowedEmails.size === 0
    ? 'This account is not allowed — no addresses are configured in VITE_ALLOWED_EMAILS.'
    : 'This account is not allowed. Sign in with an allow-listed Google account.'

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
  const [loading, setLoading] = useState(() => Boolean(auth))
  const [signingIn, setSigningIn] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    const firebaseAuth = auth
    if (!firebaseAuth) return

    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      if (!nextUser) {
        setUser(null)
        setLoading(false)
        return
      }

      if (!isAllowedEmail(nextUser.email)) {
        setUser(null)
        setAuthError(NOT_ALLOWED_MESSAGE)
        setLoading(false)
        void firebaseSignOut(firebaseAuth)
        return
      }

      setAuthError(null)
      setUser(nextUser)
      setLoading(false)
    })

    return unsubscribe
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!auth) return

    setAuthError(null)
    setSigningIn(true)

    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const credential = await signInWithPopup(auth, provider)

      if (!isAllowedEmail(credential.user.email)) {
        setAuthError(NOT_ALLOWED_MESSAGE)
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

  const value = useMemo(
    () => ({
      user,
      loading,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
    }),
    [user, loading, signingIn, authError, signInWithGoogle, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

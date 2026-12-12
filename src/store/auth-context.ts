import { createContext, useContext } from 'react'
import type { User } from 'firebase/auth'

export type WorkspaceRole = 'super-admin' | 'admin' | 'member'

export interface AuthContextValue {
  user: User | null
  role: WorkspaceRole | null
  isSuperAdmin: boolean
  isFullUser: boolean
  loading: boolean
  signingIn: boolean
  authError: string | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}

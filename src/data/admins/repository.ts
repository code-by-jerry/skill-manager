import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { isSuperAdminEmail } from '../../lib/auth/allowlist'
import { auth, db } from '../../lib/firebase'
import { normalizeEmail } from '../../lib/projects/shared'

export interface WorkspaceAdmin {
  email: string
  name?: string
  addedByEmail: string
  createdAt: string
}

const DEFAULT_ADMINS = ['divyadharshinin2922@gmail.com']

function requireDbAndActor() {
  if (!db || !auth?.currentUser?.email) {
    throw new Error('Authentication required.')
  }
  return {
    firestore: db,
    actorEmail: normalizeEmail(auth.currentUser.email),
  }
}

export const adminsApi = {
  subscribe(
    onChange: (admins: WorkspaceAdmin[]) => void,
    onError?: (error: unknown) => void,
  ): Unsubscribe {
    if (!db) {
      onChange([])
      return () => {}
    }

    return onSnapshot(
      collection(db, 'admins'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => {
            const data = d.data() as Partial<WorkspaceAdmin>
            return {
              email: normalizeEmail(data.email || d.id),
              name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : undefined,
              addedByEmail: normalizeEmail(data.addedByEmail || ''),
              createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
            }
          })
          .filter((item) => Boolean(item.email))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.email.localeCompare(b.email))
        onChange(list)
      },
      (error) => {
        onError?.(error)
      },
    )
  },

  async ensureDefaultAdmins(): Promise<void> {
    if (!db || !auth?.currentUser?.email) return
    const actorEmail = normalizeEmail(auth.currentUser.email)
    if (!isSuperAdminEmail(actorEmail)) return

    const nowIso = new Date().toISOString()
    await Promise.all(
      DEFAULT_ADMINS.map(async (rawEmail) => {
        const email = normalizeEmail(rawEmail)
        try {
          const ref = doc(db!, 'admins', email)
          const snap = await getDoc(ref)
          if (snap.exists()) return
          await setDoc(ref, {
            email,
            addedByEmail: actorEmail,
            createdAt: nowIso,
          })
        } catch {
          /* ignore if rules or network prevent seeding */
        }
      }),
    )
  },

  async add(rawEmail: string, rawName?: string): Promise<void> {
    const { firestore, actorEmail } = requireDbAndActor()
    if (!isSuperAdminEmail(actorEmail)) {
      throw new Error('Only the Super Admin can add workspace admins.')
    }
    const email = normalizeEmail(rawEmail)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Enter a valid Google email address.')
    }
    if (isSuperAdminEmail(email)) {
      throw new Error('This account is already the Super Admin.')
    }

    const payload: WorkspaceAdmin = {
      email,
      addedByEmail: actorEmail,
      createdAt: new Date().toISOString(),
      ...(rawName?.trim() ? { name: rawName.trim() } : {}),
    }
    await setDoc(doc(firestore, 'admins', email), payload)
  },

  async remove(rawEmail: string): Promise<void> {
    const { firestore, actorEmail } = requireDbAndActor()
    if (!isSuperAdminEmail(actorEmail)) {
      throw new Error('Only the Super Admin can remove workspace admins.')
    }
    const email = normalizeEmail(rawEmail)
    if (isSuperAdminEmail(email)) {
      throw new Error('Cannot remove the Super Admin.')
    }
    await deleteDoc(doc(firestore, 'admins', email))
  },
}

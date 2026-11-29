import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import { stripUndefined } from '../clean'
import type { MoneyEntry, RecurringEntry } from './types'

const RECURRING_QUERY_LIMIT = 200
const PAIRS_PER_BATCH = 240

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Recurring entries.')
  }
  return { firestore: db, uid }
}

function recurringCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'recurring')
}

function recurringDoc(uid: string, recurringId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'recurring', recurringId)
}

function entryDoc(uid: string, entryId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'moneyEntries', entryId)
}

export const recurringApi = {
  subscribe(
    onChange: (items: RecurringEntry[]) => void,
    onError: (error: Error) => void,
  ): Unsubscribe {
    const { uid } = requireUserContext()
    const recurringQuery = query(
      recurringCollection(uid),
      orderBy('createdAt', 'desc'),
      limit(RECURRING_QUERY_LIMIT),
    )

    return onSnapshot(
      recurringQuery,
      (snapshot) => {
        const items = snapshot.docs.map((item) => ({
          ...(item.data() as Omit<RecurringEntry, 'id'>),
          id: item.id,
        }))
        onChange(items)
      },
      (error) => {
        onError(error)
      },
    )
  },

  async add(item: RecurringEntry): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(recurringDoc(uid, item.id), stripUndefined(item))
  },

  async update(item: RecurringEntry): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(recurringDoc(uid, item.id), stripUndefined(item))
  },

  async remove(itemId: string): Promise<void> {
    const { uid } = requireUserContext()
    await deleteDoc(recurringDoc(uid, itemId))
  },

  async generate(
    pairs: Array<{ entry: MoneyEntry; recurring: RecurringEntry }>,
  ): Promise<void> {
    if (pairs.length === 0) return
    const { firestore, uid } = requireUserContext()

    for (let index = 0; index < pairs.length; index += PAIRS_PER_BATCH) {
      const chunk = pairs.slice(index, index + PAIRS_PER_BATCH)
      const batch = writeBatch(firestore)
      for (const { entry, recurring } of chunk) {
        batch.set(entryDoc(uid, entry.id), stripUndefined(entry))
        batch.set(recurringDoc(uid, recurring.id), stripUndefined(recurring))
      }
      await batch.commit()
    }
  },
}

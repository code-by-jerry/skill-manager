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
import type { BankAccount, MoneyEntry } from './types'

const ACCOUNTS_QUERY_LIMIT = 100

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Accounts.')
  }
  return { firestore: db, uid }
}

function accountsCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'accounts')
}

function accountDoc(uid: string, accountId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'accounts', accountId)
}

function entryDoc(uid: string, entryId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'moneyEntries', entryId)
}

export const accountsApi = {
  subscribe(
    onChange: (accounts: BankAccount[]) => void,
    onError: (error: Error) => void,
  ): Unsubscribe {
    const { uid } = requireUserContext()
    const q = query(
      accountsCollection(uid),
      orderBy('createdAt', 'asc'),
      limit(ACCOUNTS_QUERY_LIMIT),
    )

    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((item) => ({
          ...(item.data() as Omit<BankAccount, 'id'>),
          id: item.id,
        }))
        onChange(list)
      },
      (error) => onError(error),
    )
  },

  async add(account: BankAccount): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(accountDoc(uid, account.id), stripUndefined(account))
  },

  async update(account: BankAccount): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(accountDoc(uid, account.id), stripUndefined(account))
  },

  async remove(accountId: string): Promise<void> {
    const { uid } = requireUserContext()
    await deleteDoc(accountDoc(uid, accountId))
  },

  async transfer(fromEntry: MoneyEntry, toEntry: MoneyEntry): Promise<void> {
    const { firestore, uid } = requireUserContext()
    const batch = writeBatch(firestore)
    batch.set(entryDoc(uid, fromEntry.id), stripUndefined(fromEntry))
    batch.set(entryDoc(uid, toEntry.id), stripUndefined(toEntry))
    await batch.commit()
  },
}

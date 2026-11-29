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
import type { Loan, MoneyEntry } from './types'

const LOANS_QUERY_LIMIT = 200

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Loans.')
  }
  return { firestore: db, uid }
}

function loansCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'loans')
}

function loanDoc(uid: string, loanId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'loans', loanId)
}

function entryDoc(uid: string, entryId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'moneyEntries', entryId)
}

export const loansApi = {
  subscribe(onChange: (loans: Loan[]) => void, onError: (error: Error) => void): Unsubscribe {
    const { uid } = requireUserContext()
    const loansQuery = query(
      loansCollection(uid),
      orderBy('createdAt', 'desc'),
      limit(LOANS_QUERY_LIMIT),
    )

    return onSnapshot(
      loansQuery,
      (snapshot) => {
        const loans = snapshot.docs.map((item) => ({
          ...(item.data() as Omit<Loan, 'id'>),
          id: item.id,
        }))
        onChange(loans)
      },
      (error) => {
        onError(error)
      },
    )
  },

  async add(loan: Loan): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(loanDoc(uid, loan.id), stripUndefined(loan))
  },

  async update(loan: Loan): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(loanDoc(uid, loan.id), stripUndefined(loan))
  },

  async remove(loanId: string): Promise<void> {
    const { uid } = requireUserContext()
    await deleteDoc(loanDoc(uid, loanId))
  },

  async markEmiPaid(updatedLoan: Loan, entry: MoneyEntry): Promise<void> {
    const { firestore, uid } = requireUserContext()
    const batch = writeBatch(firestore)
    batch.set(entryDoc(uid, entry.id), stripUndefined(entry))
    batch.set(loanDoc(uid, updatedLoan.id), stripUndefined(updatedLoan))
    await batch.commit()
  },

  async removeEntryWithLoanRollback(entryId: string, updatedLoan: Loan): Promise<void> {
    const { firestore, uid } = requireUserContext()
    const batch = writeBatch(firestore)
    batch.delete(entryDoc(uid, entryId))
    batch.set(loanDoc(uid, updatedLoan.id), stripUndefined(updatedLoan))
    await batch.commit()
  },
}

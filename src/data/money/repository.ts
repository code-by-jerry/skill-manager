import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { addMonths, startOfMonth, toISODate } from '../../lib/date'
import { auth, db } from '../../lib/firebase'
import { stripUndefined } from '../clean'
import type { MoneyEntry } from './types'

const OLDER_PAGE_SIZE = 500

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Money data.')
  }
  return { firestore: db, uid }
}

function entriesCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'moneyEntries')
}

function entryDoc(uid: string, entryId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'moneyEntries', entryId)
}

function sortEntries(entries: MoneyEntry[]): MoneyEntry[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

/** First day of the 13-month default window (current month + 12 previous months). */
export function defaultMoneyWindowStart(referenceDate = new Date()): string {
  return toISODate(addMonths(startOfMonth(referenceDate), -12))
}

export const moneyApi = {
  subscribe(
    onChange: (entries: MoneyEntry[]) => void,
    onError: (error: Error) => void,
    sinceDate = defaultMoneyWindowStart(),
  ): Unsubscribe {
    const { uid } = requireUserContext()
    const entriesQuery = query(
      entriesCollection(uid),
      where('date', '>=', sinceDate),
      orderBy('date', 'desc'),
    )

    return onSnapshot(
      entriesQuery,
      (snapshot) => {
        const entries = snapshot.docs.map((item) => ({
          ...(item.data() as Omit<MoneyEntry, 'id'>),
          id: item.id,
        }))
        onChange(sortEntries(entries))
      },
      (error) => {
        onError(error)
      },
    )
  },

  async add(entry: MoneyEntry): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(entryDoc(uid, entry.id), stripUndefined(entry))
  },

  async update(entry: MoneyEntry): Promise<void> {
    const { uid } = requireUserContext()
    await setDoc(entryDoc(uid, entry.id), stripUndefined(entry))
  },

  async remove(entryId: string): Promise<void> {
    const { uid } = requireUserContext()
    await deleteDoc(entryDoc(uid, entryId))
  },

  async loadOlder(
    beforeDate: string,
    pageSize = OLDER_PAGE_SIZE,
  ): Promise<{ entries: MoneyEntry[]; hasMore: boolean }> {
    const { uid } = requireUserContext()
    const olderQuery = query(
      entriesCollection(uid),
      where('date', '<', beforeDate),
      orderBy('date', 'desc'),
      limit(pageSize),
    )

    const snapshot = await getDocs(olderQuery)
    const entries = snapshot.docs.map((item) => ({
      ...(item.data() as Omit<MoneyEntry, 'id'>),
      id: item.id,
    }))

    return {
      entries: sortEntries(entries),
      hasMore: snapshot.docs.length === pageSize,
    }
  },

  /** JSON-ish CSV of the entries passed in, newest first. */
  toCsv(entries: MoneyEntry[]): string {
    const header = ['Date', 'Direction', 'Kind', 'Category', 'Method', 'Amount (INR)', 'Person', 'Note']
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`

    const rows = [...entries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((entry) =>
        [
          entry.date,
          entry.direction,
          entry.kind,
          entry.category ?? '',
          entry.method,
          String(entry.amount),
          entry.person ?? '',
          entry.note ?? '',
        ]
          .map(escape)
          .join(','),
      )

    return [header.join(','), ...rows].join('\n')
  },
}

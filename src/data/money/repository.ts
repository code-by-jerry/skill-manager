import type { MoneyEntry } from './types'
import { stripUndefined } from '../clean'
import { seedMoneyEntries } from './mock'

const STORAGE_KEY = 'loop-money-v1'

function read(): MoneyEntry[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as MoneyEntry[]) : null
  } catch {
    return null
  }
}

function write(entries: MoneyEntry[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripUndefined(entries)))
  } catch {
    // Private mode or a full quota — the app keeps working in memory.
  }
}

async function respond<T>(value: T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 260))
  return structuredClone(value)
}

/**
 * Same pattern as `studyApi`: the UI only ever talks to this object, so the
 * localStorage source can become a real database without touching a screen.
 */
export const moneyApi = {
  async getEntries(): Promise<MoneyEntry[]> {
    const stored = read()
    if (stored) return respond(stored)

    const seeded = seedMoneyEntries()
    write(seeded)
    return respond(seeded)
  },

  async saveEntries(entries: MoneyEntry[]): Promise<void> {
    write(entries)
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

import { addDays, addMonths, startOfDay, toISODate } from '../../lib/date'
import type {
  Loan,
  MoneyDirection,
  MoneyEntry,
  MoneyKind,
  MoneyMethod,
  SpendCategory,
} from './types'

/** Small deterministic PRNG so the seeded book looks the same on every machine. */
function mulberry32(seed: number) {
  let value = seed
  return () => {
    value |= 0
    value = (value + 0x6d2b79f5) | 0
    let t = Math.imul(value ^ (value >>> 15), 1 | value)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * ~190 days of believable entries, generated relative to today so every
 * day / week / month / report view has something real to show.
 */
export function seedMoneyEntries(): MoneyEntry[] {
  const random = mulberry32(20261129)
  const entries: MoneyEntry[] = []
  const today = startOfDay(new Date())
  const start = addDays(today, -190)
  let counter = 0

  const between = (min: number, max: number) => Math.round(min + random() * (max - min))

  const add = (
    date: Date,
    direction: MoneyDirection,
    kind: MoneyKind,
    method: MoneyMethod,
    amount: number,
    extra: { category?: SpendCategory; note?: string; person?: string } = {},
  ) => {
    counter += 1
    entries.push({
      id: `mny-${String(counter).padStart(4, '0')}`,
      date: toISODate(date),
      direction,
      kind,
      method,
      amount: Math.max(1, Math.round(amount)),
      createdAt: `${toISODate(date)}T09:00:00`,
      ...extra,
    })
  }

  for (let offset = 0; offset <= 190; offset += 1) {
    const date = addDays(start, offset)
    const day = date.getDate()
    const weekday = date.getDay()

    if (day === 1) add(date, 'in', 'salary', 'bank', 65000, { note: 'Monthly salary' })
    if (day === 2) add(date, 'out', 'investment', 'bank', 5000, { note: 'Mutual fund SIP' })
    if (day === 3)
      add(date, 'out', 'expense', 'upi', 199, {
        category: 'subscriptions',
        note: 'Music subscription',
      })
    if (day === 5)
      add(date, 'out', 'expense', 'upi', 12500, { category: 'rent', note: 'House rent' })
    if (day === 7) add(date, 'out', 'emi', 'bank', 8400, { note: 'Two-wheeler EMI' })
    if (day === 8)
      add(date, 'out', 'expense', 'cash', between(280, 900), {
        category: 'health',
        note: 'Pharmacy',
      })
    if (day === 10)
      add(date, 'out', 'expense', 'upi', 999, { category: 'bills', note: 'Home internet' })
    if (day === 12)
      add(date, 'out', 'expense', 'upi', between(780, 1800), {
        category: 'bills',
        note: 'Electricity bill',
      })
    if (day === 15)
      add(date, 'out', 'expense', 'upi', 649, {
        category: 'subscriptions',
        note: 'Streaming subscription',
      })
    if (day === 20)
      add(date, 'out', 'expense', 'upi', 3000, { category: 'family', note: 'Sent home' })
    if (day === 25)
      add(date, 'out', 'expense', 'card', between(800, 3200), {
        category: 'shopping',
        note: 'Shopping',
      })

    if (weekday === 1 || weekday === 4)
      add(date, 'out', 'expense', 'upi', between(700, 2400), {
        category: 'groceries',
        note: 'Groceries',
      })

    if (random() < 0.72)
      add(date, 'out', 'expense', random() < 0.5 ? 'upi' : 'cash', between(60, 380), {
        category: 'food',
        note: random() < 0.5 ? 'Lunch' : 'Chai and snacks',
      })
    if (random() < 0.28)
      add(date, 'out', 'expense', 'upi', between(420, 950), {
        category: 'food',
        note: 'Dinner out',
      })
    if (random() < 0.35)
      add(date, 'out', 'expense', 'upi', between(40, 260), {
        category: 'travel',
        note: 'Auto / metro',
      })
    if (random() < 0.12)
      add(date, 'out', 'expense', 'card', between(250, 700), {
        category: 'entertainment',
        note: 'Movie',
      })
    if (random() < 0.06) add(date, 'out', 'fees', 'bank', between(19, 59), { note: 'Bank charges' })
    if (random() < 0.04) add(date, 'in', 'refund', 'upi', between(150, 900), { note: 'Order refund' })
  }

  // A lend that came back, and a borrow that was repaid — so the reports show
  // how those two are separated from income and spending.
  add(addDays(today, -72), 'out', 'lent', 'upi', 5000, {
    person: 'Ravi',
    note: 'Short-term help',
  })
  add(addDays(today, -18), 'in', 'lent-repaid', 'upi', 5000, {
    person: 'Ravi',
    note: 'Ravi returned it',
  })
  add(addDays(today, -64), 'in', 'borrowed', 'bank', 8000, {
    person: 'Anita',
    note: 'Borrowed for a deposit',
  })
  add(addDays(today, -9), 'out', 'borrowed-repaid', 'bank', 8000, {
    person: 'Anita',
    note: 'Returned to Anita',
  })

  // Still outstanding, so the People card has something live.
  add(addDays(today, -6), 'out', 'lent', 'cash', 2500, {
    person: 'Sameer',
    note: 'Bike service',
  })

  return entries.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

export function seedDemoLoans(referenceDate = new Date()): Loan[] {
  const today = startOfDay(referenceDate)
  const firstDue = addDays(today, 3)
  const secondDue = addDays(today, 14)

  const firstStart = addMonths(new Date(firstDue.getFullYear(), firstDue.getMonth(), 1), -5)
  const secondStart = addMonths(new Date(secondDue.getFullYear(), secondDue.getMonth(), 1), -3)

  return [
    {
      id: 'demo-loan-bike',
      name: 'Two-wheeler loan',
      lender: 'HDFC Bank',
      principal: 135000,
      emiAmount: 8400,
      dayOfMonth: firstDue.getDate(),
      totalEmis: 18,
      paidEmis: 5,
      startDate: toISODate(firstStart),
      status: 'active',
      createdAt: firstStart.toISOString(),
    },
    {
      id: 'demo-loan-laptop',
      name: 'Workstation No-Cost EMI',
      lender: 'Axis Card',
      principal: 72000,
      emiAmount: 6000,
      dayOfMonth: secondDue.getDate(),
      totalEmis: 12,
      paidEmis: 3,
      startDate: toISODate(secondStart),
      status: 'active',
      createdAt: secondStart.toISOString(),
    },
  ]
}

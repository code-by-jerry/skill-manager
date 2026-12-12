import type {
  BankAccount,
  Loan,
  MoneyEntry,
  MoneyKind,
  MoneyMethod,
  SpendCategory,
} from '../../data/money/types'
import {
  addDays,
  addMonths,
  differenceInDays,
  monthKey,
  parseISODate,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toISODate,
} from '../date'
import { nextLoanAmount, nextLoanDueDate } from './loans'
import { categoryMeta, kindMeta } from './meta'

export const incomeKinds: MoneyKind[] = ['salary', 'income', 'gift', 'refund', 'interest']
export const expenseKinds: MoneyKind[] = ['expense', 'emi', 'fees']
export const payableInKinds: MoneyKind[] = ['loan-taken', 'borrowed']
export const payableOutKinds: MoneyKind[] = ['loan-repaid', 'borrowed-repaid']

export interface MoneyTotals {
  in: number
  out: number
  net: number
  /** Real income only — excludes loans, borrowings and lent money coming back. */
  income: number
  /** Real spending only — excludes lending, repayments and investments. */
  expense: number
  savingsRate: number
  lent: number
  lentBack: number
  borrowed: number
  borrowedBack: number
  receivable: number
  payable: number
  invested: number
  count: number
}

export function sumAmount(entries: MoneyEntry[]) {
  return entries.reduce((total, entry) => total + entry.amount, 0)
}

export function totalsFor(entries: MoneyEntry[]): MoneyTotals {
  let moneyIn = 0
  let moneyOut = 0
  let income = 0
  let expense = 0
  let lent = 0
  let lentBack = 0
  let borrowed = 0
  let borrowedBack = 0
  let invested = 0

  entries.forEach((entry) => {
    if (entry.kind === 'transfer') return
    if (entry.direction === 'in') moneyIn += entry.amount
    else moneyOut += entry.amount

    if (incomeKinds.includes(entry.kind)) income += entry.amount
    if (expenseKinds.includes(entry.kind)) expense += entry.amount
    if (entry.kind === 'lent') lent += entry.amount
    if (entry.kind === 'lent-repaid') lentBack += entry.amount
    if (payableInKinds.includes(entry.kind)) borrowed += entry.amount
    if (payableOutKinds.includes(entry.kind)) borrowedBack += entry.amount
    if (entry.kind === 'investment') invested += entry.amount
  })

  return {
    in: moneyIn,
    out: moneyOut,
    net: moneyIn - moneyOut,
    income,
    expense,
    savingsRate: income > 0 ? (income - expense) / income : 0,
    lent,
    lentBack,
    borrowed,
    borrowedBack,
    receivable: Math.max(0, lent - lentBack),
    payable: Math.max(0, borrowed - borrowedBack),
    invested,
    count: entries.length,
  }
}

export function inRange(entries: MoneyEntry[], start: Date, endExclusive: Date) {
  const from = toISODate(start)
  const to = toISODate(endExclusive)
  return entries.filter((entry) => entry.date >= from && entry.date < to)
}

export function entriesOn(entries: MoneyEntry[], date: string) {
  return entries.filter((entry) => entry.date === date)
}

export interface DayGroup {
  date: string
  entries: MoneyEntry[]
  in: number
  out: number
}

/** Sorts entries within a single day chronologically by `time`; untimed entries sort last. */
export function compareEntriesWithinDay(a: MoneyEntry, b: MoneyEntry): number {
  const aTime = a.time ?? ''
  const bTime = b.time ?? ''
  if (aTime && bTime) {
    return aTime.localeCompare(bTime) || a.id.localeCompare(b.id)
  }
  if (aTime) return -1
  if (bTime) return 1
  return b.amount - a.amount || a.id.localeCompare(b.id)
}

/** Newest day first, entries sorted chronologically by time (untimed last) within a day. */
export function groupByDate(entries: MoneyEntry[]): DayGroup[] {
  const groups = new Map<string, MoneyEntry[]>()

  entries.forEach((entry) => {
    const list = groups.get(entry.date)
    if (list) list.push(entry)
    else groups.set(entry.date, [entry])
  })

  return [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => {
      const sorted = [...list].sort(compareEntriesWithinDay)
      return {
        date,
        entries: sorted,
        in: sumAmount(sorted.filter((entry) => entry.direction === 'in')),
        out: sumAmount(sorted.filter((entry) => entry.direction === 'out')),
      }
    })
}

export interface Breakdown {
  key: string
  label: string
  amount: number
  count: number
  share: number
}

/** Real spending split by category (`expense`, `emi`, `fees`), largest first. */
export function spendBreakdown(entries: MoneyEntry[]): Breakdown[] {
  const groups = new Map<string, { label: string; amount: number; count: number }>()
  let total = 0

  entries
    .filter((entry) => expenseKinds.includes(entry.kind))
    .forEach((entry) => {
      const key = entry.kind === 'expense' ? (entry.category ?? 'other') : entry.kind
      const label =
        entry.kind === 'expense'
          ? categoryMeta[(entry.category ?? 'other') as SpendCategory].label
          : kindMeta[entry.kind].label
      const current = groups.get(key) ?? { label, amount: 0, count: 0 }
      groups.set(key, {
        label,
        amount: current.amount + entry.amount,
        count: current.count + 1,
      })
      total += entry.amount
    })

  return [...groups.entries()]
    .map(([key, group]) => ({
      key,
      label: group.label,
      amount: group.amount,
      count: group.count,
      share: total > 0 ? group.amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

/** Cash out that is not spending (loan repayments, lending, investments), largest first. */
export function nonSpendOutBreakdown(entries: MoneyEntry[]): Breakdown[] {
  const groups = new Map<string, { label: string; amount: number; count: number }>()
  let total = 0

  entries
    .filter((entry) => entry.direction === 'out' && !expenseKinds.includes(entry.kind) && entry.kind !== 'transfer')
    .forEach((entry) => {
      const key = entry.kind
      const label = kindMeta[entry.kind].label
      const current = groups.get(key) ?? { label, amount: 0, count: 0 }
      groups.set(key, {
        label,
        amount: current.amount + entry.amount,
        count: current.count + 1,
      })
      total += entry.amount
    })

  return [...groups.entries()]
    .map(([key, group]) => ({
      key,
      label: group.label,
      amount: group.amount,
      count: group.count,
      share: total > 0 ? group.amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

export interface MethodSplit {
  method: MoneyMethod
  in: number
  out: number
  count: number
  shareOfOut: number
}

export function methodSplit(entries: MoneyEntry[]): MethodSplit[] {
  const methods: MoneyMethod[] = ['upi', 'cash', 'bank', 'card']
  const totalOut = sumAmount(entries.filter((entry) => entry.direction === 'out'))

  return methods.map((method) => {
    const matching = entries.filter((entry) => entry.method === method)
    const out = sumAmount(matching.filter((entry) => entry.direction === 'out'))

    return {
      method,
      in: sumAmount(matching.filter((entry) => entry.direction === 'in')),
      out,
      count: matching.length,
      shareOfOut: totalOut > 0 ? out / totalOut : 0,
    }
  })
}

export interface IncomeSource {
  kind: MoneyKind
  label: string
  amount: number
  share: number
}

export function incomeBreakdown(entries: MoneyEntry[]): IncomeSource[] {
  const totals = new Map<MoneyKind, number>()
  let total = 0

  entries.forEach((entry) => {
    if (!incomeKinds.includes(entry.kind)) return
    totals.set(entry.kind, (totals.get(entry.kind) ?? 0) + entry.amount)
    total += entry.amount
  })

  return [...totals.entries()]
    .map(([kind, amount]) => ({
      kind,
      label: kindMeta[kind].label,
      amount,
      share: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

export interface PersonBalance {
  person: string
  /** Positive: they owe you. Negative: you owe them. */
  balance: number
}

export function peopleLedger(entries: MoneyEntry[]): {
  receivables: PersonBalance[]
  payables: PersonBalance[]
} {
  const balances = new Map<string, number>()

  entries.forEach((entry) => {
    if (!entry.person) return
    const person = entry.person.trim()
    if (!person) return

    const current = balances.get(person) ?? 0

    if (entry.kind === 'lent') balances.set(person, current + entry.amount)
    else if (entry.kind === 'lent-repaid') balances.set(person, current - entry.amount)
    else if (payableInKinds.includes(entry.kind)) balances.set(person, current - entry.amount)
    else if (payableOutKinds.includes(entry.kind)) balances.set(person, current + entry.amount)
  })

  const rows = [...balances.entries()]
    .map(([person, balance]) => ({ person, balance }))
    .filter((row) => row.balance !== 0)
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))

  return {
    receivables: rows.filter((row) => row.balance > 0),
    payables: rows
      .filter((row) => row.balance < 0)
      .map((row) => ({ person: row.person, balance: Math.abs(row.balance) })),
  }
}

export interface MonthPoint {
  key: string
  label: string
  in: number
  out: number
  net: number
  income: number
  expense: number
}

export function monthlyTrend(
  entries: MoneyEntry[],
  monthCount: number,
  referenceDate = new Date(),
): MonthPoint[] {
  const current = startOfMonth(referenceDate)
  const points: MonthPoint[] = []

  for (let index = monthCount - 1; index >= 0; index -= 1) {
    const start = addMonths(current, -index)
    const monthEntries = inRange(entries, start, addMonths(start, 1))
    const totals = totalsFor(monthEntries)

    points.push({
      key: monthKey(start),
      label: start.toLocaleDateString('en-US', { month: 'short' }),
      in: totals.in,
      out: totals.out,
      net: totals.net,
      income: totals.income,
      expense: totals.expense,
    })
  }

  return points
}

export interface CategoryMonthRow {
  key: string
  label: string
  values: number[]
  total: number
}

/** Categories down, months across — the report that shows drift. */
export function categoryMatrix(
  entries: MoneyEntry[],
  monthCount: number,
  referenceDate = new Date(),
): {
  months: string[]
  rows: CategoryMonthRow[]
} {
  const current = startOfMonth(referenceDate)
  const months: string[] = []
  const buckets: Array<{ key: string; label: string; start: Date; end: Date }> = []

  for (let index = monthCount - 1; index >= 0; index -= 1) {
    const start = addMonths(current, -index)
    const key = monthKey(start)
    months.push(key)
    buckets.push({
      key,
      label: start.toLocaleDateString('en-US', { month: 'short' }),
      start,
      end: addMonths(start, 1),
    })
  }

  const rows = new Map<string, { label: string; values: number[] }>()

  entries
    .filter((entry) => entry.kind === 'expense')
    .forEach((entry) => {
      const category = (entry.category ?? 'other') as SpendCategory
      const bucketIndex = buckets.findIndex(
        (bucket) => entry.date >= toISODate(bucket.start) && entry.date < toISODate(bucket.end),
      )
      if (bucketIndex === -1) return

      const row = rows.get(category) ?? {
        label: categoryMeta[category].label,
        values: Array.from({ length: monthCount }, () => 0),
      }
      row.values[bucketIndex] += entry.amount
      rows.set(category, row)
    })

  return {
    months,
    rows: [...rows.entries()]
      .map(([key, row]) => ({
        key,
        label: row.label,
        values: row.values,
        total: row.values.reduce((total, value) => total + value, 0),
      }))
      .sort((a, b) => b.total - a.total),
  }
}

export interface DayPoint {
  date: string
  label: string
  in: number
  out: number
  net: number
  isToday: boolean
}

/** One point per day for a range, oldest first. */
export function dailySeries(entries: MoneyEntry[], start: Date, days: number): DayPoint[] {
  const today = toISODate(startOfDay(new Date()))
  const points: DayPoint[] = []

  for (let index = 0; index < days; index += 1) {
    const date = addDays(start, index)
    const key = toISODate(date)
    const dayEntries = entriesOn(entries, key)
    const totals = totalsFor(dayEntries)

    points.push({
      date: key,
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      in: totals.in,
      out: totals.out,
      net: totals.net,
      isToday: key === today,
    })
  }

  return points
}

export function weekStart(date: Date) {
  return startOfWeek(date)
}

export function currentMonthRange() {
  const start = startOfMonth(new Date())
  return { start, end: addMonths(start, 1) }
}

export function monthOf(date: string) {
  return parseISODate(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export interface UpcomingEmi {
  loanId: string
  label: string
  lender: string
  amount: number
  dueDate: string
  /** Whole days from today; 0 means today, negative means overdue. */
  daysAway: number
}

/** Active loans with an unpaid EMI due within `withinDays` (including overdue). */
export function upcomingEmis(
  loans: Loan[],
  withinDays = 7,
  referenceDate = new Date(),
): UpcomingEmi[] {
  const today = startOfDay(referenceDate)

  return loans
    .filter((loan) => loan.status === 'active' && loan.paidEmis < loan.totalEmis)
    .map((loan) => {
      const dueDate = nextLoanDueDate(loan)
      if (!dueDate) return null

      const daysAway = differenceInDays(parseISODate(dueDate), today)
      if (daysAway > withinDays) return null

      return {
        loanId: loan.id,
        label: loan.name,
        lender: loan.lender,
        amount: nextLoanAmount(loan),
        dueDate,
        daysAway,
      }
    })
    .filter((row): row is UpcomingEmi => row !== null)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export interface AccountBalanceSummary {
  account: BankAccount
  totalIn: number
  totalOut: number
  balance: number
  entryCount: number
}

/** Computes live balances from openingBalance + money in - money out (including self-transfers). */
export function accountBalances(
  accounts: BankAccount[],
  entries: MoneyEntry[],
): AccountBalanceSummary[] {
  const byId = new Map<string, { totalIn: number; totalOut: number; entryCount: number }>()

  for (const entry of entries) {
    if (!entry.accountId) continue
    const current = byId.get(entry.accountId) ?? { totalIn: 0, totalOut: 0, entryCount: 0 }
    if (entry.direction === 'in') current.totalIn += entry.amount
    else current.totalOut += entry.amount
    current.entryCount += 1
    byId.set(entry.accountId, current)
  }

  return accounts.map((account) => {
    const stats = byId.get(account.id) ?? { totalIn: 0, totalOut: 0, entryCount: 0 }
    return {
      account,
      totalIn: stats.totalIn,
      totalOut: stats.totalOut,
      balance: account.openingBalance + stats.totalIn - stats.totalOut,
      entryCount: stats.entryCount,
    }
  })
}

export function orderedKinds(direction: 'in' | 'out'): MoneyKind[] {
  return Object.entries(kindMeta)
    .filter(([kind, meta]) => kind !== 'transfer' && meta.direction === direction)
    .map(([kind]) => kind as MoneyKind)
}

export interface SavingsItem {
  label: string
  amount: number
  count: number
}

export interface SavingsSuggestion {
  title: string
  detail: string
  suggestedAmount: number
  tone: 'success' | 'warning' | 'neutral'
}

export interface SavingsSummary {
  monthIncome: number
  monthExpense: number
  monthSaved: number
  savingsRate: number
  monthInvested: number
  allTimeInvested: number
  investedItems: SavingsItem[]
  suggestion: SavingsSuggestion
}

/** Summarizes monthly surplus, investments set aside, and a rule-based savings follow-up. */
export function savingsSummary(
  monthEntries: MoneyEntry[],
  allEntries: MoneyEntry[],
): SavingsSummary {
  const monthTotals = totalsFor(monthEntries)
  const monthSaved = monthTotals.income - monthTotals.expense
  const monthInvested = monthEntries
    .filter((e) => e.kind === 'investment')
    .reduce((sum, e) => sum + e.amount, 0)
  const allTimeInvested = allEntries
    .filter((e) => e.kind === 'investment')
    .reduce((sum, e) => sum + e.amount, 0)

  const grouped = new Map<string, { amount: number; count: number }>()
  for (const entry of allEntries) {
    if (entry.kind !== 'investment') continue
    const label = entry.note?.trim() || 'Savings / Investment'
    const current = grouped.get(label) ?? { amount: 0, count: 0 }
    grouped.set(label, { amount: current.amount + entry.amount, count: current.count + 1 })
  }
  const investedItems = [...grouped.entries()]
    .map(([label, stats]) => ({ label, amount: stats.amount, count: stats.count }))
    .sort((a, b) => b.amount - a.amount)

  let suggestion: SavingsSuggestion
  if (monthTotals.income <= 0) {
    suggestion = {
      title: 'Log income to track savings rate',
      detail: 'Once salary or income is recorded this month, your 20% savings target updates here.',
      suggestedAmount: 0,
      tone: 'neutral',
    }
  } else {
    const target = Math.round(monthTotals.income * 0.2)
    const totalSetAside = Math.max(0, monthSaved)
    if (monthSaved < 0) {
      suggestion = {
        title: 'Spending exceeded income this month',
        detail: `Pause non-essential spends to bring net back above ₹0.`,
        suggestedAmount: 0,
        tone: 'warning',
      }
    } else if (monthInvested === 0 && monthSaved > 0) {
      const suggest = Math.min(monthSaved, Math.max(500, Math.round(monthSaved * 0.25)))
      suggestion = {
        title: 'Set aside part of your surplus',
        detail: `You have ₹${monthSaved.toLocaleString('en-IN')} unspent this month. Move ₹${suggest.toLocaleString('en-IN')} into savings or FD/SIP.`,
        suggestedAmount: suggest,
        tone: 'neutral',
      }
    } else if (totalSetAside < target) {
      const gap = target - totalSetAside
      suggestion = {
        title: `${Math.round(monthTotals.savingsRate * 100)}% kept — aim for 20%`,
        detail: `Keeping ₹${gap.toLocaleString('en-IN')} more this month reaches your 20% savings target.`,
        suggestedAmount: gap,
        tone: 'warning',
      }
    } else {
      suggestion = {
        title: `On track · ${Math.round(monthTotals.savingsRate * 100)}% saved`,
        detail: `You are above the 20% benchmark with ₹${monthSaved.toLocaleString('en-IN')} saved this month.`,
        suggestedAmount: 0,
        tone: 'success',
      }
    }
  }

  return {
    monthIncome: monthTotals.income,
    monthExpense: monthTotals.expense,
    monthSaved,
    savingsRate: monthTotals.savingsRate,
    monthInvested,
    allTimeInvested,
    investedItems,
    suggestion,
  }
}

export interface SelfTransferRow {
  id: string
  date: string
  amount: number
  fromName: string
  toName: string
  note?: string
}

/** Pairs self-transfer out/in legs into readable account-to-account rows, newest first. */
export function recentSelfTransfers(
  entries: MoneyEntry[],
  accounts: BankAccount[],
  limit = 10,
): SelfTransferRow[] {
  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]))
  const byPair = new Map<
    string,
    { id: string; date: string; amount: number; from?: string; to?: string; note?: string }
  >()

  for (const entry of entries) {
    if (entry.kind !== 'transfer') continue
    const key = entry.transferPairId ?? entry.id
    const current = byPair.get(key) ?? {
      id: key,
      date: entry.date,
      amount: entry.amount,
      note: entry.note,
    }
    const name = entry.accountId ? (accountNameById.get(entry.accountId) ?? 'Account') : 'Account'
    if (entry.direction === 'out') current.from = name
    else current.to = name
    if (!current.note && entry.note) current.note = entry.note
    byPair.set(key, current)
  }

  return [...byPair.values()]
    .map((row) => ({
      id: row.id,
      date: row.date,
      amount: row.amount,
      fromName: row.from ?? 'Account',
      toName: row.to ?? 'Account',
      note: row.note,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, limit)
}

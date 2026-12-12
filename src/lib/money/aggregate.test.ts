import { describe, expect, it } from 'vitest'
import type { BankAccount, Loan, MoneyEntry } from '../../data/money/types'
import { parseISODate } from '../date'
import {
  accountBalances,
  categoryMatrix,
  compareEntriesWithinDay,
  dailySeries,
  entriesOn,
  groupByDate,
  inRange,
  incomeBreakdown,
  methodSplit,
  monthlyTrend,
  nonSpendOutBreakdown,
  peopleLedger,
  recentSelfTransfers,
  savingsSummary,
  spendBreakdown,
  totalsFor,
  upcomingEmis,
} from './aggregate'

function makeEntry(overrides: Partial<MoneyEntry> = {}): MoneyEntry {
  return {
    id: overrides.id ?? 'e-1',
    date: overrides.date ?? '2026-11-10',
    time: overrides.time,
    direction: overrides.direction ?? 'out',
    kind: overrides.kind ?? 'expense',
    category: overrides.category,
    method: overrides.method ?? 'upi',
    upiApp: overrides.upiApp,
    accountId: overrides.accountId,
    transferPairId: overrides.transferPairId,
    amount: overrides.amount ?? 100,
    note: overrides.note,
    person: overrides.person,
    projectId: overrides.projectId,
    loanId: overrides.loanId,
    createdAt: overrides.createdAt ?? '2026-11-10T10:00:00.000Z',
  }
}

describe('money/aggregate', () => {
  it('separates income and expense from non-income inflows and non-spend outflows', () => {
    const entries: MoneyEntry[] = [
      makeEntry({ id: '1', direction: 'in', kind: 'salary', amount: 100000 }),
      makeEntry({ id: '2', direction: 'in', kind: 'interest', amount: 2000 }),
      makeEntry({ id: '3', direction: 'in', kind: 'loan-taken', amount: 50000 }),
      makeEntry({ id: '4', direction: 'in', kind: 'borrowed', amount: 5000 }),
      makeEntry({ id: '5', direction: 'in', kind: 'lent-repaid', amount: 3000 }),
      makeEntry({ id: '6', direction: 'out', kind: 'expense', category: 'food', amount: 4000 }),
      makeEntry({ id: '7', direction: 'out', kind: 'emi', amount: 8000 }),
      makeEntry({ id: '8', direction: 'out', kind: 'fees', amount: 500 }),
      makeEntry({ id: '9', direction: 'out', kind: 'loan-repaid', amount: 20000 }),
      makeEntry({ id: '10', direction: 'out', kind: 'borrowed-repaid', amount: 5000 }),
      makeEntry({ id: '11', direction: 'out', kind: 'lent', amount: 3000 }),
      makeEntry({ id: '12', direction: 'out', kind: 'investment', amount: 15000 }),
    ]

    const totals = totalsFor(entries)
    expect(totals.in).toBe(160000)
    expect(totals.out).toBe(55500)
    expect(totals.net).toBe(104500)
    expect(totals.income).toBe(102000)
    expect(totals.expense).toBe(12500)
    expect(totals.count).toBe(12)
    expect(totals.savingsRate).toBeCloseTo((102000 - 12500) / 102000, 6)
  })

  it('sorts entries chronologically by time within a day, untimed last', () => {
    const timedMorning = makeEntry({ id: 'm', date: '2026-11-12', time: '08:15', amount: 50 })
    const timedEvening = makeEntry({ id: 'e', date: '2026-11-12', time: '20:45', amount: 200 })
    const untimedBig = makeEntry({ id: 'u1', date: '2026-11-12', amount: 900 })
    const untimedSmall = makeEntry({ id: 'u2', date: '2026-11-12', amount: 100 })
    const prevDay = makeEntry({ id: 'p', date: '2026-11-11', direction: 'in', kind: 'salary', amount: 5000 })

    const sorted = [untimedSmall, timedEvening, untimedBig, timedMorning].sort(compareEntriesWithinDay)
    expect(sorted.map((item) => item.id)).toEqual(['m', 'e', 'u1', 'u2'])

    const grouped = groupByDate([untimedSmall, prevDay, timedEvening, timedMorning, untimedBig])
    expect(grouped.map((g) => g.date)).toEqual(['2026-11-12', '2026-11-11'])
    expect(grouped[0].entries.map((item) => item.id)).toEqual(['m', 'e', 'u1', 'u2'])
    expect(grouped[0].out).toBe(1250)
    expect(grouped[1].in).toBe(5000)
  })

  it('separates spendBreakdown from nonSpendOutBreakdown cleanly', () => {
    const entries: MoneyEntry[] = [
      makeEntry({ id: '1', kind: 'expense', category: 'groceries', amount: 3000 }),
      makeEntry({ id: '2', kind: 'emi', amount: 7000 }),
      makeEntry({ id: '3', kind: 'loan-repaid', amount: 15000 }),
      makeEntry({ id: '4', kind: 'investment', amount: 5000 }),
    ]

    const spend = spendBreakdown(entries)
    expect(spend.map((item) => item.key)).toEqual(['emi', 'groceries'])
    expect(spend[0].share).toBeCloseTo(0.7, 6)
    expect(spend[1].share).toBeCloseTo(0.3, 6)

    const nonSpend = nonSpendOutBreakdown(entries)
    expect(nonSpend.map((item) => item.key)).toEqual(['loan-repaid', 'investment'])
    expect(nonSpend[0].share).toBeCloseTo(0.75, 6)
    expect(nonSpend[1].share).toBeCloseTo(0.25, 6)
  })

  it('computes methodSplit and incomeBreakdown accurately', () => {
    const entries: MoneyEntry[] = [
      makeEntry({ id: '1', direction: 'in', kind: 'salary', method: 'bank', amount: 50000 }),
      makeEntry({ id: '2', direction: 'in', kind: 'refund', method: 'upi', amount: 1000 }),
      makeEntry({ id: '3', direction: 'in', kind: 'borrowed', method: 'cash', amount: 4000 }),
      makeEntry({ id: '4', direction: 'out', kind: 'expense', method: 'upi', amount: 3000 }),
      makeEntry({ id: '5', direction: 'out', kind: 'expense', method: 'card', amount: 1000 }),
    ]

    const methods = methodSplit(entries)
    const upi = methods.find((item) => item.method === 'upi')
    expect(upi).toEqual({ method: 'upi', in: 1000, out: 3000, count: 2, shareOfOut: 0.75 })

    const income = incomeBreakdown(entries)
    expect(income.map((item) => item.kind)).toEqual(['salary', 'refund'])
    expect(income[0].share).toBeCloseTo(50000 / 51000, 6)
  })

  it('tracks lend, borrow, repayments, and zeroed settlements in peopleLedger', () => {
    const entries: MoneyEntry[] = [
      makeEntry({ id: '1', direction: 'out', kind: 'lent', person: 'Sameer', amount: 2500 }),
      makeEntry({ id: '2', direction: 'in', kind: 'lent-repaid', person: 'Sameer', amount: 1000 }),
      makeEntry({ id: '3', direction: 'in', kind: 'borrowed', person: 'Anita', amount: 8000 }),
      makeEntry({ id: '4', direction: 'out', kind: 'borrowed-repaid', person: 'Anita', amount: 8000 }),
      makeEntry({ id: '5', direction: 'in', kind: 'loan-taken', person: 'Kiran', amount: 5000 }),
      makeEntry({ id: '6', direction: 'out', kind: 'loan-repaid', person: 'Kiran', amount: 2000 }),
    ]

    const ledger = peopleLedger(entries)
    expect(ledger.receivables).toEqual([{ person: 'Sameer', balance: 1500 }])
    expect(ledger.payables).toEqual([{ person: 'Kiran', balance: 3000 }])
  })

  it('builds monthlyTrend, categoryMatrix, dailySeries, inRange, and entriesOn deterministically', () => {
    const reference = parseISODate('2026-11-29')
    const entries: MoneyEntry[] = [
      makeEntry({ id: '1', date: '2026-10-15', kind: 'expense', category: 'food', amount: 600 }),
      makeEntry({ id: '2', date: '2026-11-28', direction: 'in', kind: 'salary', amount: 20000 }),
      makeEntry({ id: '3', date: '2026-11-29', kind: 'expense', category: 'food', amount: 400 }),
      makeEntry({ id: '4', date: '2026-11-29', kind: 'expense', category: 'rent', amount: 10000 }),
    ]

    expect(entriesOn(entries, '2026-11-29').map((e) => e.id)).toEqual(['3', '4'])
    expect(inRange(entries, parseISODate('2026-11-01'), parseISODate('2026-11-29')).map((e) => e.id)).toEqual(['2'])

    const trend = monthlyTrend(entries, 2, reference)
    expect(trend.map((p) => p.key)).toEqual(['2026-10', '2026-11'])
    expect(trend[0].expense).toBe(600)
    expect(trend[1].income).toBe(20000)
    expect(trend[1].expense).toBe(10400)

    const matrix = categoryMatrix(entries, 2, reference)
    expect(matrix.months).toEqual(['2026-10', '2026-11'])
    expect(matrix.rows[0]).toMatchObject({ key: 'rent', values: [0, 10000], total: 10000 })
    expect(matrix.rows[1]).toMatchObject({ key: 'food', values: [600, 400], total: 1000 })

    const series = dailySeries(entries, parseISODate('2026-11-28'), 2)
    expect(series.map((d) => ({ date: d.date, in: d.in, out: d.out }))).toEqual([
      { date: '2026-11-28', in: 20000, out: 0 },
      { date: '2026-11-29', in: 0, out: 10400 },
    ])
  })

  it('projects upcomingEmis strictly from active loans within the window', () => {
    const reference = parseISODate('2026-11-29')
    const loans: Loan[] = [
      {
        id: 'l-soon',
        name: 'Bike EMI',
        lender: 'HDFC',
        principal: 100000,
        emiAmount: 8400,
        dayOfMonth: 2,
        totalEmis: 12,
        paidEmis: 1,
        startDate: '2026-11-01',
        status: 'active',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'l-later',
        name: 'Laptop EMI',
        lender: 'Axis',
        principal: 60000,
        emiAmount: 5000,
        dayOfMonth: 20,
        totalEmis: 12,
        paidEmis: 1,
        startDate: '2026-11-01',
        status: 'active',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'l-closed',
        name: 'Closed loan',
        lender: 'ICICI',
        principal: 30000,
        emiAmount: 3000,
        dayOfMonth: 1,
        totalEmis: 10,
        paidEmis: 10,
        startDate: '2026-01-01',
        status: 'closed',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]

    const upcoming = upcomingEmis(loans, 7, reference)
    expect(upcoming).toEqual([
      {
        loanId: 'l-soon',
        label: 'Bike EMI',
        lender: 'HDFC',
        amount: 8400,
        dueDate: '2026-12-02',
        daysAway: 3,
      },
    ])
  })

  it('computes accountBalances including self-transfers while keeping transfers out of income/expense', () => {
    const accounts: BankAccount[] = [
      {
        id: 'acc-hdfc',
        name: 'HDFC Primary',
        type: 'bank',
        openingBalance: 10000,
        linkedUpiApp: 'gpay',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'acc-paytm',
        name: 'SBI Secondary',
        type: 'bank',
        openingBalance: 2000,
        linkedUpiApp: 'paytm',
        createdAt: '2026-11-01T00:00:00Z',
      },
    ]

    const entries: MoneyEntry[] = [
      makeEntry({ id: 'e1', direction: 'in', kind: 'salary', amount: 50000, accountId: 'acc-hdfc' }),
      makeEntry({ id: 'e2', direction: 'out', kind: 'expense', category: 'food', amount: 500, accountId: 'acc-hdfc', upiApp: 'gpay' }),
      makeEntry({ id: 'e3', direction: 'out', kind: 'transfer', amount: 5000, accountId: 'acc-hdfc', transferPairId: 'tr-1' }),
      makeEntry({ id: 'e4', direction: 'in', kind: 'transfer', amount: 5000, accountId: 'acc-paytm', transferPairId: 'tr-1' }),
    ]

    const totals = totalsFor(entries)
    expect(totals.in).toBe(50000)
    expect(totals.out).toBe(500)
    expect(totals.income).toBe(50000)
    expect(totals.expense).toBe(500)

    const balances = accountBalances(accounts, entries)
    expect(balances.find((b) => b.account.id === 'acc-hdfc')?.balance).toBe(54500)
    expect(balances.find((b) => b.account.id === 'acc-paytm')?.balance).toBe(7000)

    const transfers = recentSelfTransfers(entries, accounts)
    expect(transfers).toHaveLength(1)
    expect(transfers[0]).toMatchObject({
      fromName: 'HDFC Primary',
      toName: 'SBI Secondary',
      amount: 5000,
    })

    const savings = savingsSummary(entries, [
      ...entries,
      makeEntry({ id: 'inv-1', direction: 'out', kind: 'investment', amount: 10000, note: 'Nifty 50 SIP' }),
    ])
    expect(savings.monthSaved).toBe(49500)
    expect(savings.allTimeInvested).toBe(10000)
    expect(savings.investedItems[0]?.label).toBe('Nifty 50 SIP')
  })
})

import { describe, expect, it } from 'vitest'
import type { Loan, MoneyEntry, RecurringEntry } from '../../data/money/types'
import { parseISODate, toISODate } from '../date'
import {
  canMarkLoanEmiPaid,
  clampedMonthDate,
  emiAmountForIndex,
  isRecurringDue,
  loanDaysAway,
  loanProgressPercent,
  nextLoanAmount,
  nextLoanDueDate,
  remainingLoanAmount,
} from './loans'

function makeLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: 'loan-1',
    name: 'Bike Loan',
    lender: 'HDFC',
    principal: 100000,
    emiAmount: 5000,
    dayOfMonth: 31,
    totalEmis: 12,
    paidEmis: 0,
    startDate: '2026-01-01',
    status: 'active',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('money/loans', () => {
  it('clamps dayOfMonth 29-31 cleanly for short months and leap years', () => {
    expect(toISODate(clampedMonthDate(2026, 1, 31))).toBe('2026-02-28')
    expect(toISODate(clampedMonthDate(2024, 1, 31))).toBe('2024-02-29')
    expect(toISODate(clampedMonthDate(2028, 1, 30))).toBe('2028-02-29')
    expect(toISODate(clampedMonthDate(2026, 3, 31))).toBe('2026-04-30')
  })

  it('computes nextLoanDueDate across months, closed status, and startDate offsets', () => {
    const loan = makeLoan({ dayOfMonth: 31, startDate: '2026-01-01', paidEmis: 1 })
    expect(nextLoanDueDate(loan)).toBe('2026-02-28')

    const leapLoan = makeLoan({ dayOfMonth: 31, startDate: '2024-01-15', paidEmis: 1 })
    expect(nextLoanDueDate(leapLoan)).toBe('2024-02-29')

    const startedAfterDue = makeLoan({ dayOfMonth: 5, startDate: '2026-03-10', paidEmis: 0 })
    expect(nextLoanDueDate(startedAfterDue)).toBe('2026-04-05')

    const completedLoan = makeLoan({ totalEmis: 12, paidEmis: 12, status: 'closed' })
    expect(nextLoanDueDate(completedLoan)).toBeNull()
  })

  it('computes remainingLoanAmount, progress percent, and daysAway', () => {
    const loan = makeLoan({ emiAmount: 6500, totalEmis: 10, paidEmis: 4 })
    expect(remainingLoanAmount(loan)).toBe(39000)
    expect(loanProgressPercent(loan)).toBe(40)
    expect(
      loanDaysAway(
        makeLoan({ dayOfMonth: 15, startDate: '2026-11-01', paidEmis: 0 }),
        parseISODate('2026-11-10'),
      ),
    ).toBe(5)
  })

  it('prevents double-marking an EMI in the same due month or current month', () => {
    const loan = makeLoan({ dayOfMonth: 10, startDate: '2026-10-01', paidEmis: 1 })
    const ref = parseISODate('2026-11-10')

    const noEntries: MoneyEntry[] = []
    expect(canMarkLoanEmiPaid(loan, noEntries, ref)).toBe(true)

    const paidThisMonth: MoneyEntry[] = [
      {
        id: 'm1',
        date: '2026-11-10',
        direction: 'out',
        kind: 'emi',
        method: 'bank',
        amount: 5000,
        loanId: 'loan-1',
        createdAt: '2026-11-10T09:00:00Z',
      },
    ]
    expect(canMarkLoanEmiPaid(loan, paidThisMonth, ref)).toBe(false)

    // Closed loan can never be marked paid
    expect(canMarkLoanEmiPaid({ ...loan, status: 'closed' }, [], ref)).toBe(false)
    expect(canMarkLoanEmiPaid({ ...loan, paidEmis: loan.totalEmis }, [], ref)).toBe(false)
  })

  it('evaluates isRecurringDue across active status, day clamping, and lastGeneratedMonth', () => {
    const rule: RecurringEntry = {
      id: 'rec-1',
      kind: 'expense',
      category: 'rent',
      direction: 'out',
      method: 'bank',
      amount: 15000,
      dayOfMonth: 31,
      active: true,
      lastGeneratedMonth: null,
      createdAt: '2026-01-01T00:00:00Z',
    }

    expect(isRecurringDue(rule, parseISODate('2026-02-27'))).toBe(false)
    expect(isRecurringDue(rule, parseISODate('2026-02-28'))).toBe(true)
    expect(
      isRecurringDue({ ...rule, lastGeneratedMonth: '2026-02' }, parseISODate('2026-02-28')),
    ).toBe(false)
    expect(isRecurringDue({ ...rule, active: false }, parseISODate('2026-02-28'))).toBe(false)
  })

  it('computes firstEmiAmount, variable customAmounts, nextLoanAmount, and remainingLoanAmount', () => {
    const loan = makeLoan({
      emiAmount: 5000,
      firstEmiAmount: 8500,
      totalEmis: 4,
      paidEmis: 0,
      customAmounts: { '3': 6200 },
    })

    expect(emiAmountForIndex(loan, 1)).toBe(8500)
    expect(emiAmountForIndex(loan, 2)).toBe(5000)
    expect(emiAmountForIndex(loan, 3)).toBe(6200)
    expect(nextLoanAmount(loan)).toBe(8500)
    // 8500 + 5000 + 6200 + 5000 = 24700
    expect(remainingLoanAmount(loan)).toBe(24700)

    // After 1st EMI is paid, next is #2 (5000) and remaining is 5000 + 6200 + 5000 = 16200
    const afterFirst = { ...loan, paidEmis: 1 }
    expect(nextLoanAmount(afterFirst)).toBe(5000)
    expect(remainingLoanAmount(afterFirst)).toBe(16200)
  })
})

import type { Loan, MoneyEntry, RecurringEntry } from '../../data/money/types'
import { differenceInDays, monthKey, parseISODate, startOfDay, toISODate } from '../date'

/** Returns a Date clamped to the last day of the month when `dayOfMonth` exceeds it. */
export function clampedMonthDate(year: number, monthIndex: number, dayOfMonth: number): Date {
  const safeDay = Math.max(1, Math.min(31, Math.round(dayOfMonth)))
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  return new Date(year, monthIndex, Math.min(safeDay, daysInMonth))
}

/** Amount in whole rupees for a specific 1-based EMI number (`1..totalEmis`). */
export function emiAmountForIndex(loan: Loan, emiIndex: number): number {
  const override = loan.customAmounts?.[String(emiIndex)]
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.round(override)
  }
  if (emiIndex === 1 && typeof loan.firstEmiAmount === 'number' && loan.firstEmiAmount > 0) {
    return Math.round(loan.firstEmiAmount)
  }
  return Math.max(0, Math.round(loan.emiAmount))
}

/** Expected amount in whole rupees for the next unpaid EMI (0 if closed/completed). */
export function nextLoanAmount(loan: Loan): number {
  if (loan.status === 'closed' || loan.paidEmis >= loan.totalEmis) return 0
  return emiAmountForIndex(loan, Math.max(0, loan.paidEmis) + 1)
}

/** Remaining amount in whole rupees across unpaid EMIs. */
export function remainingLoanAmount(loan: Loan): number {
  if (loan.status === 'closed' || loan.paidEmis >= loan.totalEmis) return 0
  let total = 0
  const start = Math.max(0, loan.paidEmis) + 1
  for (let idx = start; idx <= loan.totalEmis; idx += 1) {
    total += emiAmountForIndex(loan, idx)
  }
  return total
}

/** Completion percentage (0-100) for a loan. */
export function loanProgressPercent(loan: Loan): number {
  if (loan.totalEmis <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((loan.paidEmis / loan.totalEmis) * 100)))
}

/**
 * Computes the next unpaid EMI due date ('YYYY-MM-DD') for an active loan,
 * clamping `dayOfMonth` cleanly for shorter months (e.g. Feb 28/29, Apr 30).
 */
export function nextLoanDueDate(loan: Loan): string | null {
  if (loan.status === 'closed' || loan.paidEmis >= loan.totalEmis) return null

  const start = parseISODate(loan.startDate)
  const firstCandidate = clampedMonthDate(start.getFullYear(), start.getMonth(), loan.dayOfMonth)
  const firstOffset = firstCandidate < start ? 1 : 0
  const dueDate = clampedMonthDate(
    start.getFullYear(),
    start.getMonth() + firstOffset + Math.max(0, loan.paidEmis),
    loan.dayOfMonth,
  )

  return toISODate(dueDate)
}

/**
 * Prevents double-marking an EMI for the same due month (or twice within the
 * current calendar month).
 */
export function canMarkLoanEmiPaid(
  loan: Loan,
  entries: MoneyEntry[],
  referenceDate = new Date(),
): boolean {
  if (loan.status === 'closed' || loan.paidEmis >= loan.totalEmis) return false
  const dueDate = nextLoanDueDate(loan)
  if (!dueDate) return false

  const dueMonth = dueDate.slice(0, 7)
  const currentMonth = monthKey(referenceDate)

  return !entries.some(
    (entry) =>
      entry.loanId === loan.id &&
      entry.kind === 'emi' &&
      (entry.date.slice(0, 7) === dueMonth || entry.date.slice(0, 7) === currentMonth),
  )
}

/**
 * True when an active recurring entry has reached its day of month for
 * `referenceDate`'s month and has not yet generated an entry this month.
 */
export function isRecurringDue(item: RecurringEntry, referenceDate = new Date()): boolean {
  if (!item.active) return false
  const currentMonth = monthKey(referenceDate)
  if (item.lastGeneratedMonth === currentMonth) return false

  const dueThisMonth = clampedMonthDate(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    item.dayOfMonth,
  )
  return startOfDay(referenceDate) >= dueThisMonth
}

/**
 * Days until the loan's next EMI from `referenceDate` (0 = today, negative = overdue).
 */
export function loanDaysAway(loan: Loan, referenceDate = new Date()): number | null {
  const dueDate = nextLoanDueDate(loan)
  if (!dueDate) return null
  return differenceInDays(parseISODate(dueDate), startOfDay(referenceDate))
}

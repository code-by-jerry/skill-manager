import type { MoneyDirection } from '../../data/money/types'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

/** ₹1,25,000 */
export function formatMoney(value: number) {
  return rupees.format(Math.round(value))
}

/** +₹1,200 / −₹450 */
export function formatSignedMoney(value: number, direction: MoneyDirection) {
  return `${direction === 'in' ? '+' : '−'}${formatMoney(Math.abs(value))}`
}

/** ₹1.25L / ₹24.5k / ₹850 — for tight spaces and chart labels. */
export function formatCompactMoney(value: number) {
  const amount = Math.abs(Math.round(value))
  const sign = value < 0 ? '−' : ''

  if (amount >= 10_000_000) return `${sign}₹${(amount / 10_000_000).toFixed(2)}Cr`
  if (amount >= 100_000) return `${sign}₹${(amount / 100_000).toFixed(2)}L`
  if (amount >= 1_000) return `${sign}₹${(amount / 1_000).toFixed(1)}k`
  return `${sign}${rupees.format(amount)}`
}

import { moneyApi } from '../../data/money/repository'
import type { MoneyEntry } from '../../data/money/types'
import { toISODate } from '../date'

/** Downloads the given entries as CSV and returns how many rows were written. */
export function exportMoneyCsv(entries: MoneyEntry[]) {
  const csv = moneyApi.toCsv(entries)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `daily-jam-money-${toISODate(new Date())}.csv`
  link.click()
  URL.revokeObjectURL(url)

  return entries.length
}

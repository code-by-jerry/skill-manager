import { differenceInDays, parseISODate, startOfDay } from './date'

export function formatLongDate(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function formatShortDate(value: string) {
  return parseISODate(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/** Minutes -> "1h 25m" / "45m" / "2h" */
export function formatDuration(minutes: number) {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours === 0) return `${rest}m`
  if (rest === 0) return `${hours}h`
  return `${hours}h ${rest}m`
}

/** Minutes -> decimal hours, one decimal place. */
export function toHours(minutes: number) {
  return Math.round((minutes / 60) * 10) / 10
}

export function formatHours(minutes: number) {
  return `${toHours(minutes).toFixed(1)}h`
}

export function formatDueDate(value: string | null) {
  if (!value) return null
  const diff = differenceInDays(parseISODate(value), startOfDay(new Date()))

  if (diff === 0) return 'Due today'
  if (diff === 1) return 'Due tomorrow'
  if (diff === -1) return '1 day overdue'
  if (diff < 0) return `${Math.abs(diff)} days overdue`

  const due = parseISODate(value)
  if (diff < 7) return `Due ${due.toLocaleDateString('en-US', { weekday: 'short' })}`
  return `Due ${formatShortDate(value)}`
}

export function formatRelativeDay(value: string | null) {
  if (!value) return null
  const diff = differenceInDays(startOfDay(new Date()), parseISODate(value))

  if (diff <= 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return `${diff} days ago`
  if (diff < 30) return `${Math.floor(diff / 7)}w ago`
  return formatShortDate(value)
}

export function formatTargetDate(value: string) {
  return parseISODate(value).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  })
}

export function greetingFor(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

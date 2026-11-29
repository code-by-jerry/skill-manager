import { normalizeEmail } from '../projects/shared'

export function parseAllowedEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((email) => normalizeEmail(email))
      .filter(Boolean),
  )
}

export const allowedFullUserEmails: ReadonlySet<string> = parseAllowedEmails(
  import.meta.env.VITE_ALLOWED_EMAILS,
)

export function isFullUserEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return allowedFullUserEmails.has(normalizeEmail(email))
}

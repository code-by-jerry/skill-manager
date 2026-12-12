import { normalizeEmail } from '../projects/shared'

export const SUPER_ADMIN_EMAIL = normalizeEmail(
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'azhagirishankar5@gmail.com',
)

const DEFAULT_ADMIN_EMAILS = ['divyadharshinin2922@gmail.com']

export function parseAllowedEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((email) => normalizeEmail(email))
      .filter(Boolean),
  )
}

export const allowedFullUserEmails: ReadonlySet<string> = new Set([
  SUPER_ADMIN_EMAIL,
  ...DEFAULT_ADMIN_EMAILS.map(normalizeEmail),
  ...parseAllowedEmails(import.meta.env.VITE_ALLOWED_EMAILS),
])

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return normalizeEmail(email) === SUPER_ADMIN_EMAIL
}

export function isFullUserEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return allowedFullUserEmails.has(normalizeEmail(email))
}

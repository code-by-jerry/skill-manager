import { describe, expect, it } from 'vitest'
import { isFullUserEmail, isSuperAdminEmail, parseAllowedEmails } from './allowlist'

describe('auth allowlist & super admin', () => {
  it('splits comma-separated addresses, trims whitespace, lowercases, and ignores empty entries', () => {
    expect([...parseAllowedEmails(' Alice@Example.COM , , bob@gmail.com ,, ALICE@example.com ')]).toEqual([
      'alice@example.com',
      'bob@gmail.com',
    ])
    expect([...parseAllowedEmails(undefined)]).toEqual([])
  })

  it('recognizes super admin and default admin emails case-insensitively', () => {
    expect(isSuperAdminEmail('Azhagirishankar5@gmail.com')).toBe(true)
    expect(isSuperAdminEmail('divyadharshinin2922@gmail.com')).toBe(false)
    expect(isFullUserEmail('azhagirishankar5@gmail.com')).toBe(true)
    expect(isFullUserEmail('DivyaDharshinin2922@gmail.com')).toBe(true)
    expect(isFullUserEmail('stranger@example.com')).toBe(false)
  })
})

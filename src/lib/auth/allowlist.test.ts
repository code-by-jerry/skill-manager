import { describe, expect, it } from 'vitest'
import { parseAllowedEmails } from './allowlist'

describe('parseAllowedEmails', () => {
  it('splits comma-separated addresses, trims whitespace, lowercases, and ignores empty entries', () => {
    expect([...parseAllowedEmails(' Alice@Example.COM , , bob@gmail.com ,, ALICE@example.com ')]).toEqual([
      'alice@example.com',
      'bob@gmail.com',
    ])
    expect([...parseAllowedEmails(undefined)]).toEqual([])
  })
})

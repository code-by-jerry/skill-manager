import { describe, expect, it } from 'vitest'
import { INDIAN_BANKS, searchIndianBanks } from './indian-banks'

describe('indian-banks', () => {
  it('contains major public, private, small finance, payments and foreign banks', () => {
    const ids = new Set(INDIAN_BANKS.map((b) => b.id))
    expect(ids.has('sbi')).toBe(true)
    expect(ids.has('hdfc')).toBe(true)
    expect(ids.has('icici')).toBe(true)
    expect(ids.has('axis')).toBe(true)
    expect(ids.has('kotak')).toBe(true)
    expect(ids.has('au')).toBe(true)
    expect(ids.has('airtel')).toBe(true)
    expect(ids.has('hsbc')).toBe(true)
  })

  it('prioritizes prefix matches before substring matches', () => {
    const results = searchIndianBanks('sbi', 10)
    expect(results[0]?.id).toBe('sbi')
  })

  it('matches by full name, short name, or id case-insensitively', () => {
    expect(searchIndianBanks('Federal').some((b) => b.id === 'federal')).toBe(true)
    expect(searchIndianBanks('kvb').some((b) => b.id === 'kvb')).toBe(true)
    expect(searchIndianBanks('idfc').some((b) => b.id === 'idfc')).toBe(true)
  })

  it('respects the result limit', () => {
    expect(searchIndianBanks('', 5)).toHaveLength(5)
    expect(searchIndianBanks('bank', 4)).toHaveLength(4)
  })
})

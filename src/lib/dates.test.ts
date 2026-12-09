import { describe, it, expect } from 'vitest'
import { nextOccurrence, daysUntil, daysSince } from './dates'

describe('nextOccurrence', () => {
  it('returns the same date when the target is today', () => {
    expect(nextOccurrence('2025-04-15', '2025-04-15')).toBe('2025-04-15')
  })

  it('moves to next year when the date already passed this year', () => {
    expect(nextOccurrence('2025-03-01', '2025-04-15')).toBe('2026-03-01')
  })

  it('adjusts Feb 29 to Feb 28 on non-leap years', () => {
    expect(nextOccurrence('2024-02-29', '2025-04-15')).toBe('2026-02-28')
  })
})

describe('daysUntil / daysSince', () => {
  it('counts calendar days between dates', () => {
    expect(daysUntil('2025-04-20', '2025-04-15')).toBe(5)
  })

  it('returns 0 for the same day', () => {
    expect(daysUntil('2025-04-15', '2025-04-15')).toBe(0)
  })

  it('returns negative days for a target before the from-date', () => {
    expect(daysUntil('2025-04-10', '2025-04-15')).toBe(-5)
    expect(daysSince('2025-04-10', '2025-04-15')).toBe(5)
  })
})

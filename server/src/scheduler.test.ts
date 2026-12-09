import { describe, it, expect } from 'vitest'
import { msUntilNextRun } from './scheduler'

describe('msUntilNextRun', () => {
  it('returns a positive number within 24 hours', () => {
    const now = new Date('2024-01-01T10:00:00Z')
    const delay = msUntilNextRun(now, 3, 'Europe/Rome')
    expect(delay).toBeGreaterThan(0)
    expect(delay).toBeLessThanOrEqual(24 * 60 * 60 * 1000)
  })

  it('schedules later today when hour has not passed', () => {
    const now = new Date('2024-01-01T00:00:00Z')
    const delay = msUntilNextRun(now, 5, 'Europe/Rome')
    expect(delay).toBe(5 * 60 * 60 * 1000)
  })
})

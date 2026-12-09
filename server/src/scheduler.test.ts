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
import { describe, it, expect } from 'vitest'
import { msUntilNextRun } from './scheduler'

describe('msUntilNextRun', () => {
  it('winter: 2026-12-09 10:00Z -> next 03:00 Rome = 02:00Z next day', () => {
    const now = new Date('2026-12-09T10:00:00.000Z')
    const delay = msUntilNextRun(now, 3, 'Europe/Rome')
    const next = new Date(now.getTime() + delay)
    expect(next.toISOString()).toBe('2026-12-10T02:00:00.000Z')
  })

  it('summer: 2026-07-15 10:00Z -> next 03:00 Rome = 01:00Z next day', () => {
    const now = new Date('2026-07-15T10:00:00.000Z')
    const delay = msUntilNextRun(now, 3, 'Europe/Rome')
    const next = new Date(now.getTime() + delay)
    expect(next.toISOString()).toBe('2026-07-16T01:00:00.000Z')
  })

  it('same day if time has not passed', () => {
    const now = new Date('2026-12-09T01:00:00.000Z')
    const delay = msUntilNextRun(now, 3, 'Europe/Rome')
    const next = new Date(now.getTime() + delay)
    expect(next.toISOString()).toBe('2026-12-09T02:00:00.000Z')
  })
})

import { describe, it, expect } from 'vitest'
import { validateAnalysis, mergeAnalyses, resolveDate, normalize, EMPTY_ANALYSIS } from './analysis'

describe('validateAnalysis', () => {
  it('returns empty analysis for non-object input', () => {
    expect(validateAnalysis(null)).toEqual(EMPTY_ANALYSIS)
    expect(validateAnalysis('x')).toEqual(EMPTY_ANALYSIS)
  })

  it('drops items without required strings', () => {
    const input = {
      preferences: [{ category: 'cibo', text: '', evidence: 'x' }],
      wishlist: [{ title: '', note: 'n', evidence: 'x' }],
      dates: [{ kind: 'birthday', label: '', date: '02-03', evidence: 'x' }],
      people: [{ name: '', context: '', evidence: 'x' }],
      places: [{ name: '', note: 'n', evidence: 'x' }],
    }
    const result = validateAnalysis(input)
    expect(result.preferences).toHaveLength(0)
    expect(result.wishlist).toHaveLength(0)
    expect(result.dates).toHaveLength(0)
    expect(result.people).toHaveLength(0)
    expect(result.places).toHaveLength(0)
  })

  it('truncates strings to specified caps', () => {
    const input = {
      summary: 'x'.repeat(500),
      preferences: [{ category: 'cibo', text: 'y'.repeat(200), evidence: 'z'.repeat(300) }],
    }
    const result = validateAnalysis(input)
    expect(result.summary!.length).toBeLessThanOrEqual(400)
    expect(result.preferences[0].text.length).toBeLessThanOrEqual(120)
    expect(result.preferences[0].evidence.length).toBeLessThanOrEqual(220)
  })

  it('accepts Feb 29 in MM-DD', () => {
    const input = {
      dates: [{ kind: 'custom', label: 'Anniversario', date: '02-29', evidence: 'x' }],
    }
    expect(validateAnalysis(input).dates).toHaveLength(1)
  })

  it('rejects invalid dates', () => {
    const input = {
      dates: [{ kind: 'custom', label: 'x', date: '13-40', evidence: 'x' }],
    }
    expect(validateAnalysis(input).dates).toHaveLength(0)
  })
})

describe('mergeAnalyses', () => {
  it('deduplicates by normalized key', () => {
    const a = {
      preferences: [{ category: 'cibo', text: 'Pizza', evidence: 'x1' }],
      wishlist: [{ title: 'Anello', evidence: 'x1' }],
      dates: [{ kind: 'birthday', label: 'Compleanno', date: '12-03', evidence: 'x1' }],
      people: [{ name: 'Mario Rossi', context: '', evidence: 'x1' }],
      places: [{ name: 'Ristorante', evidence: 'x1' }],
    }
    const b = {
      preferences: [{ category: 'cibo', text: 'pizza', evidence: 'x2' }],
      wishlist: [{ title: 'anello ', evidence: 'x2' }],
      dates: [{ kind: 'birthday', label: 'Compleanno', date: '12-03', evidence: 'x2' }],
      people: [{ name: 'mario rossi', context: '', evidence: 'x2' }],
      places: [{ name: 'ristorante ', evidence: 'x2' }],
    }
    const merged = mergeAnalyses([a, b])
    expect(merged.preferences).toHaveLength(1)
    expect(merged.wishlist).toHaveLength(1)
    expect(merged.dates).toHaveLength(1)
    expect(merged.people).toHaveLength(1)
    expect(merged.places).toHaveLength(1)
  })

  it('keeps first non-empty summary', () => {
    const merged = mergeAnalyses([{ summary: 'prima', preferences: [], wishlist: [], dates: [], people: [], places: [] }, { summary: 'seconda', preferences: [], wishlist: [], dates: [], people: [], places: [] }])
    expect(merged.summary).toBe('prima')
  })
})

describe('resolveDate', () => {
  it('returns full date unchanged', () => {
    expect(resolveDate('2024-05-10', '2024-01-01')).toBe('2024-05-10')
  })

  it('resolves MM-DD to next occurrence', () => {
    expect(resolveDate('02-14', '2024-02-13')).toBe('2024-02-14')
    expect(resolveDate('02-14', '2024-02-14')).toBe('2024-02-14')
    expect(resolveDate('02-29', '2023-01-01')).toBe('2024-02-29') // leap year handling
  })

  it('returns null for invalid date', () => {
    expect(resolveDate('99-99', '2024-01-01')).toBeNull()
  })
})

describe('normalize', () => {
  it('strips accents and punctuation', () => {
    expect(normalize('Città  Àé')).toBe('citta ae')
  })
})

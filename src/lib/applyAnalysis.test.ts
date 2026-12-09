import { describe, it, expect } from 'vitest'
import { toSuggestions, planApply } from './applyAnalysis'
import type { Partner, ImportantDate, WishlistItem, Place, Person } from '../types'
import { EMPTY_ANALYSIS } from './analysis'

function partnerFactory(overrides: Partial<Partner> = {}): Partner {
  return {
    id: 'p1',
    user_id: 'u1',
    name: 'Anna',
    created_at: '2024-01-01T00:00:00Z',
    notes: null,
    favorite_dish: null,
    favorite_flowers: null,
    archived_at: null,
    ...overrides,
  }
}

function emptyCtx() {
  return {
    partner: partnerFactory(),
    dates: [] as ImportantDate[],
    wishlist: [] as WishlistItem[],
    places: [] as Place[],
    people: [] as Person[],
  }
}

describe('toSuggestions', () => {
  it('marks duplicates for preference, wish, place, person, date', () => {
    const ctx = emptyCtx()
    ctx.partner = partnerFactory({ favorite_dish: 'Pizza', notes: 'Hobby: lettura' })
    ctx.wishlist = [{ id: 'w1', user_id: 'u1', partner_id: 'p1', created_at: 'x', title: 'Anello', note: null, url: null, price: null, starred: false, purchased: false }]
    ctx.places = [{ id: 'pl1', user_id: 'u1', partner_id: 'p1', created_at: 'x', name: 'Ristorante', note: null, url: null, visited_at: null }]
    ctx.people = [{ id: 'pe1', user_id: 'u1', partner_id: 'p1', created_at: 'x', name: 'Mario Rossi', relation: null, notes: null, birthday: null }]
    ctx.dates = [{ id: 'd1', user_id: 'u1', partner_id: 'p1', created_at: 'x', kind: 'birthday', label: 'Compleanno', date: '2023-12-03' }]

    const analysis = {
      summary: undefined,
      preferences: [{ category: 'cibo' as const, text: 'pizza', evidence: 'x' }],
      wishlist: [{ title: 'anello ', evidence: 'x' }],
      dates: [{ kind: 'birthday' as const, label: 'Compleanno', date: '12-03', evidence: 'x' }],
      people: [{ name: 'mario rossi', context: '', evidence: 'x' }],
      places: [{ name: 'ristorante ', evidence: 'x' }],
    }
    const suggestions = toSuggestions(analysis, ctx)
    expect(suggestions[0].duplicate).toBe(true)
    expect(suggestions[1].duplicate).toBe(true)
    expect(suggestions[2].duplicate).toBe(true)
    expect(suggestions[3].duplicate).toBe(true)
    expect(suggestions[4].duplicate).toBe(true)
  })
})

describe('planApply', () => {
  it('maps preferences to partner fields', () => {
    const ctx = emptyCtx()
    const analysis = {
      summary: undefined,
      preferences: [
        { category: 'cibo' as const, text: 'Sushi', evidence: 'x' },
        { category: 'hobby' as const, text: 'Fotografia', evidence: 'x' },
        { category: 'luoghi' as const, text: 'Montagna', evidence: 'x' },
      ],
      wishlist: [],
      dates: [],
      people: [],
      places: [],
    }
    const selected = new Set(['preference:0', 'preference:1', 'preference:2'])
    const plan = planApply(analysis, ctx, selected, '2024-01-01')
    expect(plan.partnerPatch).not.toBeNull()
    expect(plan.partnerPatch!.favorite_dish).toBe('Sushi')
    expect(plan.partnerPatch!.notes).toContain('Hobby: Fotografia')
    expect(plan.partnerPatch!.notes).toContain('Luoghi: Montagna')
  })

  it('does not include evidence in saved rows', () => {
    const ctx = emptyCtx()
    const analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [{ title: 'Libro', note: 'Regalo', evidence: 'non deve finire nei dati' }],
      dates: [],
      people: [],
      places: [],
    }
    const plan = planApply(analysis, ctx, new Set(['wish:0']), '2024-01-01')
    expect(plan.wishlist).toHaveLength(1)
    expect(JSON.stringify(plan.wishlist[0])).not.toContain('non deve finire nei dati')
  })

  it('does not add duplicate rows within the same plan', () => {
    const ctx = emptyCtx()
    const analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [
        { title: 'Anello', evidence: 'x' },
        { title: 'anello ', evidence: 'x' },
      ],
      dates: [],
      people: [],
      places: [],
    }
    const plan = planApply(analysis, ctx, new Set(['wish:0', 'wish:1']), '2024-01-01')
    expect(plan.wishlist).toHaveLength(1)
  })

  it('skips dates that resolve to null and selected duplicates', () => {
    const ctx = emptyCtx()
    const analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [],
      dates: [
        { kind: 'birthday' as const, label: 'Compleanno', date: '02-29', evidence: 'x' },
        { kind: 'birthday' as const, label: 'Compleanno', date: '02-29', evidence: 'x' },
        { kind: 'birthday' as const, label: 'Compleanno', date: '99-99', evidence: 'x' },
      ],
      people: [],
      places: [],
    }
    const plan = planApply(analysis, ctx, new Set(['date:0', 'date:1', 'date:2']), '2023-01-01')
    expect(plan.dates).toHaveLength(1)
    expect(plan.dates[0].date).toBe('2024-02-29')
  })

  it('returns null partnerPatch if no preference changes', () => {
    const ctx = emptyCtx()
    const analysis = EMPTY_ANALYSIS
    const plan = planApply(analysis, ctx, new Set(), '2024-01-01')
    expect(plan.partnerPatch).toBeNull()
  })
})

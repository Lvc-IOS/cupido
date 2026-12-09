import { describe, it, expect } from 'vitest'
import {
  itemKey,
  analysisToInboxRows,
  inboxItemToAnalysis,
  pendingCount,
} from './inbox'
import type { Analysis } from './analysis'
import type { ApplyContext } from './applyAnalysis'
import { planApply } from './applyAnalysis'
import type { InboxItem } from '../types'

function makeContext(overrides: Partial<ApplyContext> = {}): ApplyContext {
  return {
    partner: {
      id: 'p1',
      user_id: 'u1',
      name: 'Giulia',
      favorite_dish: 'Pasta alla carbonara',
      favorite_flowers: null,
      notes: null,
      archived_at: null,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    dates: [],
    wishlist: [],
    places: [],
    people: [],
    ...overrides,
  }
}

describe('itemKey', () => {
  it('normalizes accents, case and punctuation', () => {
    expect(itemKey('wish', { title: '  Zaino da Trekking!  ' })).toBe('zaino da trekking')
    expect(itemKey('place', { name: 'Caffè della Posta' })).toBe('caffe della posta')
  })

  it('builds category|text for preferences and kind|label for dates', () => {
    expect(itemKey('preference', { category: 'cibo', text: 'Sushi del giovedì' })).toBe('cibo|sushi del giovedi')
    expect(itemKey('date', { kind: 'custom', label: 'Concerto' })).toBe('custom|concerto')
  })
})

describe('analysisToInboxRows', () => {
  it('skips duplicates of existing partner data', () => {
    const a: Analysis = {
      summary: undefined,
      preferences: [{ category: 'cibo', text: 'pasta alla carbonara', evidence: 'lo dice' }],
      wishlist: [],
      dates: [],
      people: [],
      places: [],
    }
    const ctx = makeContext()
    const rows = analysisToInboxRows(a, ctx, [], 'import')
    expect(rows).toHaveLength(0)
  })

  it('skips existing keys regardless of status', () => {
    const a: Analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [{ title: 'Zaino da trekking', evidence: 'per aprile' }],
      dates: [],
      people: [],
      places: [],
    }
    const ctx = makeContext()
    const existing: InboxItem[] = [
      {
        id: 's1',
        user_id: 'u1',
        partner_id: 'p1',
        created_at: '2026-01-01T00:00:00.000Z',
        kind: 'wish',
        payload: { title: 'Zaino da trekking' },
        evidence: null,
        source: 'import',
        status: 'dismissed',
        key: itemKey('wish', { title: 'Zaino da trekking' }),
      },
    ]
    const rows = analysisToInboxRows(a, ctx, existing, 'import')
    expect(rows).toHaveLength(0)
  })

  it('deduplicates within the batch', () => {
    const a: Analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [
        { title: 'Zaino da trekking', evidence: 'per aprile' },
        { title: 'zaino da TREKKING', note: 'stesso', evidence: 'duplicato' },
      ],
      dates: [],
      people: [],
      places: [],
    }
    const rows = analysisToInboxRows(a, makeContext(), [], 'import')
    expect(rows).toHaveLength(1)
    expect(rows[0].payload.title).toBe('Zaino da trekking')
  })

  it('roundtrips through planApply', () => {
    const a: Analysis = {
      summary: undefined,
      preferences: [],
      wishlist: [{ title: 'Zaino da trekking', note: 'resistente', evidence: 'per aprile' }],
      dates: [],
      people: [],
      places: [],
    }
    const ctx = makeContext()
    const rows = analysisToInboxRows(a, ctx, [], 'import')
    expect(rows).toHaveLength(1)

    const fullItem: InboxItem = {
      id: 's1',
      user_id: 'u1',
      partner_id: 'p1',
      created_at: '2026-01-01T00:00:00.000Z',
      ...rows[0],
    }

    const analysis = inboxItemToAnalysis(fullItem)
    const plan = planApply(analysis, ctx, new Set(['wish:0']), '2026-01-01')
    expect(plan.wishlist).toHaveLength(1)
    expect(plan.wishlist[0].title).toBe('Zaino da trekking')
  })
})

describe('pendingCount', () => {
  it('counts only pending items for active partners', () => {
    const items: InboxItem[] = [
      {
        id: '1',
        user_id: 'u1',
        partner_id: 'p1',
        created_at: '2026-01-01T00:00:00.000Z',
        kind: 'wish',
        payload: { title: 'A' },
        evidence: null,
        source: 'quick',
        status: 'pending',
        key: 'a',
      },
      {
        id: '2',
        user_id: 'u1',
        partner_id: 'p2',
        created_at: '2026-01-01T00:00:00.000Z',
        kind: 'wish',
        payload: { title: 'B' },
        evidence: null,
        source: 'quick',
        status: 'pending',
        key: 'b',
      },
      {
        id: '3',
        user_id: 'u1',
        partner_id: 'p1',
        created_at: '2026-01-01T00:00:00.000Z',
        kind: 'wish',
        payload: { title: 'C' },
        evidence: null,
        source: 'quick',
        status: 'accepted',
        key: 'c',
      },
    ]
    expect(pendingCount(items, new Set(['p1']))).toBe(1)
  })
})

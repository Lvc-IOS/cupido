import { describe, it, expect } from 'vitest'
import { pickDateNight, randomFlowerInterval, topWishlist, isDateNear } from './suggest'
import type { Place, WishlistItem, ImportantDate } from '../types'

function makePlace(id: string, overrides: Partial<Place> = {}): Place {
  return {
    id,
    user_id: 'u',
    partner_id: 'p',
    created_at: '2025-01-01',
    name: id,
    note: null,
    url: null,
    visited_at: null,
    ...overrides,
  }
}

function makeWish(overrides: Partial<WishlistItem> = {}): WishlistItem {
  return {
    id: 'w1',
    user_id: 'u',
    partner_id: 'p',
    created_at: '2025-01-01',
    title: 'item',
    note: null,
    url: null,
    price: null,
    starred: false,
    purchased: false,
    ...overrides,
  }
}

function makeDate(id: string, date: string): ImportantDate {
  return {
    id,
    user_id: 'u',
    partner_id: 'p',
    created_at: '2025-01-01',
    kind: 'custom',
    label: id,
    date,
  }
}

describe('topWishlist', () => {
  it('prefers starred items, excludes purchased, and returns max 3', () => {
    const items = [
      makeWish({ id: '1', created_at: '2025-01-01', starred: true }),
      makeWish({ id: '2', created_at: '2025-01-02', starred: true }),
      makeWish({ id: '3', created_at: '2025-01-03', starred: false }),
      makeWish({ id: '4', created_at: '2025-01-04', starred: false }),
      makeWish({ id: '5', created_at: '2025-01-05', starred: true, purchased: true }),
    ]
    expect(topWishlist(items).map((i) => i.id)).toEqual(['1', '2', '3'])
  })
})

describe('isDateNear', () => {
  it('finds the nearest important date within the 14-day window', () => {
    const dates = [
      makeDate('far', '2025-06-30'),
      makeDate('near', '2025-06-10'),
      makeDate('past', '2025-05-20'),
    ]
    const found = isDateNear(dates, '2025-06-01', 14)
    expect(found?.id).toBe('near')
  })
})

describe('randomFlowerInterval', () => {
  it('returns 42 to 56 inclusive based on injected random', () => {
    expect(randomFlowerInterval(() => 0)).toBe(42)
    expect(randomFlowerInterval(() => 0.999)).toBe(56)
  })
})

describe('pickDateNight', () => {
  it('ignores already visited places', () => {
    const places = [
      makePlace('visited', { visited_at: '2025-01-01' }),
      makePlace('unvisited', { visited_at: null }),
    ]
    const picked = pickDateNight(places, () => 0)
    expect(picked?.id).toBe('unvisited')
  })

  it('returns null when there are no unvisited places', () => {
    const places = [makePlace('visited', { visited_at: '2025-01-01' })]
    expect(pickDateNight(places, () => 0)).toBeNull()
  })
})

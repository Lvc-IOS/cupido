import type { Place, WishlistItem, ImportantDate } from '../types'
import { daysUntil, nextOccurrence } from './dates'

export function pickDateNight(places: Place[], rand: () => number = Math.random): Place | null {
  const candidates = places.filter((p) => p.visited_at == null)
  if (candidates.length === 0) return null
  const idx = Math.floor(rand() * candidates.length)
  return candidates[idx]
}

export function randomFlowerInterval(rand: () => number = Math.random): number {
  return Math.floor(rand() * 15) + 42
}

export function topWishlist(items: WishlistItem[], n = 3): WishlistItem[] {
  return items
    .filter((item) => !item.purchased)
    .sort((a, b) => {
      const starDiff = (b.starred ? 1 : 0) - (a.starred ? 1 : 0)
      if (starDiff !== 0) return starDiff
      return a.created_at.localeCompare(b.created_at)
    })
    .slice(0, n)
}

export function isDateNear(
  dates: ImportantDate[],
  todayISO: string,
  withinDays = 14,
): ImportantDate | null {
  let best: ImportantDate | null = null
  let bestDays = Infinity

  for (const d of dates) {
    const occ = nextOccurrence(d.date, todayISO)
    const days = daysUntil(occ, todayISO)
    if (days >= 0 && days <= withinDays && days < bestDays) {
      best = d
      bestDays = days
    }
  }

  return best
}

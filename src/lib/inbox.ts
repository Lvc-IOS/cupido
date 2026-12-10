import type { Analysis, AnalysisPreference } from './analysis'
import { normalize, EMPTY_ANALYSIS } from './analysis'
import type { ApplyContext } from './applyAnalysis'
import { toSuggestions } from './applyAnalysis'
import type { InboxItem, NewRow, SuggestionKindDb } from '../types'

export function itemKey(kind: SuggestionKindDb, payload: Record<string, unknown>): string {
  switch (kind) {
    case 'wish':
      return normalize(String(payload.title ?? ''))
    case 'place':
      return normalize(String(payload.name ?? ''))
    case 'person':
      return normalize(String(payload.name ?? ''))
    case 'date': {
      const dateKind = String(payload.kind ?? '')
      const label = String(payload.label ?? '')
      return `${normalize(dateKind)}|${normalize(label)}`
    }
    case 'preference': {
      const category = String(payload.category ?? '')
      const text = String(payload.text ?? '')
      return `${normalize(category)}|${normalize(text)}`
    }
    default:
      return ''
  }
}

export function analysisToInboxRows(
  a: Analysis,
  ctx: ApplyContext,
  existing: InboxItem[],
  source: InboxItem['source'],
): NewRow<InboxItem>[] {
  const suggestions = toSuggestions(a, ctx)
  const duplicateMap = new Map(suggestions.map((s) => [s.id, s.duplicate]))
  const seenKeys = new Set<string>()
  const rows: NewRow<InboxItem>[] = []

  const push = (kind: SuggestionKindDb, payload: Record<string, unknown>, evidence: string, index: number) => {
    const duplicateOfData = duplicateMap.get(`${kind}:${index}`) ?? false
    if (duplicateOfData) return

    const key = itemKey(kind, payload)
    if (!key) return
    const existingKey = existing.some(
      (item) => item.partner_id === ctx.partner.id && item.key === key,
    )
    if (existingKey) return
    if (seenKeys.has(key)) return

    seenKeys.add(key)
    rows.push({
      partner_id: ctx.partner.id,
      kind,
      payload,
      evidence,
      source,
      status: 'pending',
      key,
    })
  }

  a.preferences.forEach((pref, index) => {
    const payload: Record<string, unknown> = { category: pref.category, text: pref.text }
    push('preference', payload, pref.evidence, index)
  })

  a.wishlist.forEach((wish, index) => {
    const payload: Record<string, unknown> = { title: wish.title }
    if (wish.note !== undefined) payload.note = wish.note
    push('wish', payload, wish.evidence, index)
  })

  a.dates.forEach((date, index) => {
    const payload: Record<string, unknown> = {
      kind: date.kind,
      label: date.label,
      date: date.date,
    }
    push('date', payload, date.evidence, index)
  })

  a.people.forEach((person, index) => {
    const payload: Record<string, unknown> = { name: person.name }
    if (person.relation !== undefined) payload.relation = person.relation
    if (person.context !== undefined) payload.context = person.context
    push('person', payload, person.evidence, index)
  })

  a.places.forEach((place, index) => {
    const payload: Record<string, unknown> = { name: place.name }
    if (place.note !== undefined) payload.note = place.note
    push('place', payload, place.evidence, index)
  })

  return rows
}

export function inboxItemToAnalysis(item: InboxItem): Analysis {
  const payload = item.payload ?? {}
  const evidence = item.evidence ?? ''

  switch (item.kind) {
    case 'preference': {
      const preference: AnalysisPreference = {
        category: String(payload.category ?? '') as AnalysisPreference['category'],
        text: String(payload.text ?? ''),
        evidence,
      }
      return { ...EMPTY_ANALYSIS, preferences: [preference] }
    }
    case 'wish': {
      const title = String(payload.title ?? '')
      const wish: Analysis['wishlist'][number] = { title, evidence }
      if (typeof payload.note === 'string') wish.note = payload.note
      return { ...EMPTY_ANALYSIS, wishlist: [wish] }
    }
    case 'date': {
      const date = {
        kind: String(payload.kind ?? '') as Analysis['dates'][number]['kind'],
        label: String(payload.label ?? ''),
        date: String(payload.date ?? ''),
        evidence,
      }
      return { ...EMPTY_ANALYSIS, dates: [date] }
    }
    case 'person': {
      const person: Analysis['people'][number] = {
        name: String(payload.name ?? ''),
        context: String(payload.context ?? ''),
        evidence,
      }
      if (typeof payload.relation === 'string') person.relation = payload.relation
      return { ...EMPTY_ANALYSIS, people: [person] }
    }
    case 'place': {
      const place: Analysis['places'][number] = {
        name: String(payload.name ?? ''),
        evidence,
      }
      if (typeof payload.note === 'string') place.note = payload.note
      return { ...EMPTY_ANALYSIS, places: [place] }
    }
    default:
      return { ...EMPTY_ANALYSIS }
  }
}

export function pendingCount(items: InboxItem[], activePartnerIds: Set<string>): number {
  return items.filter((item) => item.status === 'pending' && activePartnerIds.has(item.partner_id))
    .length
}

import type { Partner, ImportantDate, WishlistItem, Place, Person, NewRow } from '../types'
import type { Analysis, AnalysisPreference, AnalysisWish, AnalysisDate, AnalysisPerson, AnalysisPlace } from './analysis'
import { normalize } from './analysis'
import { resolveDate } from './analysis'

export interface ApplyContext {
  partner: Partner
  dates: ImportantDate[]
  wishlist: WishlistItem[]
  places: Place[]
  people: Person[]
}

export type SuggestionKind = 'preference' | 'wish' | 'date' | 'person' | 'place'

export interface Suggestion {
  id: string
  kind: SuggestionKind
  title: string
  detail?: string
  evidence: string
  duplicate: boolean
}

export interface ApplyPlan {
  partnerPatch: Partial<NewRow<Partner>> | null
  wishlist: NewRow<WishlistItem>[]
  dates: NewRow<ImportantDate>[]
  people: NewRow<Person>[]
  places: NewRow<Place>[]
}

function partnerFieldForCategory(category: AnalysisPreference['category'], partner: Partner): string | null {
  if (category === 'cibo') return partner.favorite_dish ?? null
  if (category === 'fiori') return partner.favorite_flowers ?? null
  return partner.notes ?? null
}

function preferenceLineLabel(category: AnalysisPreference['category']): string | null {
  if (category === 'luoghi') return 'Luoghi'
  if (category === 'hobby') return 'Hobby'
  if (category === 'non_gradisce') return 'Non gradisce'
  return null
}

function isContainedOrContains(a: string, b: string): boolean {
  const na = normalize(a)
  const nb = normalize(b)
  if (!na || !nb) return false
  return na === nb || (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na)))
}

function isDuplicatePreference(pref: AnalysisPreference, partner: Partner): boolean {
  const field = partnerFieldForCategory(pref.category, partner)
  if (!field) return false
  return isContainedOrContains(field, pref.text)
}

function isDuplicateWish(w: AnalysisWish, existing: WishlistItem[]): boolean {
  return existing.some((item) => isContainedOrContains(item.title, w.title))
}

function isDuplicatePlace(p: AnalysisPlace, existing: Place[]): boolean {
  return existing.some((place) => isContainedOrContains(place.name, p.name))
}

function isDuplicatePerson(p: AnalysisPerson, existing: Person[]): boolean {
  const np = normalize(p.name)
  const firstName = np.split(' ')[0]
  return existing.some((person) => {
    const existingName = normalize(person.name)
    const existingFirstName = existingName.split(' ')[0]
    return np === existingName || (firstName && firstName === existingFirstName)
  })
}

function isDuplicateDate(d: AnalysisDate, existing: ImportantDate[]): boolean {
  const normalizedLabel = normalize(d.label)
  const monthDay = d.date.split('-').slice(-2).join('-')
  return existing.some((existingDate) => {
    const existingMonthDay = existingDate.date.split('-').slice(-2).join('-')
    return (d.kind === existingDate.kind && d.date.length >= 5 && existingMonthDay === monthDay) || normalize(existingDate.label) === normalizedLabel
  })
}

export function toSuggestions(a: Analysis, ctx: ApplyContext): Suggestion[] {
  const suggestions: Suggestion[] = []

  a.preferences.forEach((pref, index) => {
    suggestions.push({
      id: `preference:${index}`,
      kind: 'preference',
      title: `${pref.category}: ${pref.text}`,
      detail: pref.text,
      evidence: pref.evidence,
      duplicate: isDuplicatePreference(pref, ctx.partner),
    })
  })

  a.wishlist.forEach((wish, index) => {
    suggestions.push({
      id: `wish:${index}`,
      kind: 'wish',
      title: wish.title,
      detail: wish.note,
      evidence: wish.evidence,
      duplicate: isDuplicateWish(wish, ctx.wishlist),
    })
  })

  a.dates.forEach((date, index) => {
    suggestions.push({
      id: `date:${index}`,
      kind: 'date',
      title: `${date.kind} - ${date.label} (${date.date})`,
      detail: date.date,
      evidence: date.evidence,
      duplicate: isDuplicateDate(date, ctx.dates),
    })
  })

  a.people.forEach((person, index) => {
    suggestions.push({
      id: `person:${index}`,
      kind: 'person',
      title: person.name,
      detail: person.relation,
      evidence: person.evidence,
      duplicate: isDuplicatePerson(person, ctx.people),
    })
  })

  a.places.forEach((place, index) => {
    suggestions.push({
      id: `place:${index}`,
      kind: 'place',
      title: place.name,
      detail: place.note,
      evidence: place.evidence,
      duplicate: isDuplicatePlace(place, ctx.places),
    })
  })

  return suggestions
}

export function planApply(a: Analysis, ctx: ApplyContext, selected: Set<string>, todayISO: string): ApplyPlan {
  const partnerPatch: Partial<NewRow<Partner>> = {}
  const wishlist: NewRow<WishlistItem>[] = []
  const dates: NewRow<ImportantDate>[] = []
  const people: NewRow<Person>[] = []
  const places: NewRow<Place>[] = []

  const wishKeys = new Set<string>()
  const dateKeys = new Set<string>()
  const personKeys = new Set<string>()
  const placeKeys = new Set<string>()

  const has = (kind: SuggestionKind, index: number) => selected.has(`${kind}:${index}`)

  let currentDish = ctx.partner.favorite_dish?.trim() ?? ''
  let currentFlowers = ctx.partner.favorite_flowers?.trim() ?? ''
  let currentNotes = ctx.partner.notes?.trim() ?? ''

  a.preferences.forEach((pref, index) => {
    if (!has('preference', index)) return
    if (isDuplicatePreference(pref, ctx.partner)) return

    if (pref.category === 'cibo') {
      currentDish = currentDish ? `${currentDish}, ${pref.text}` : pref.text
    } else if (pref.category === 'fiori') {
      currentFlowers = currentFlowers ? `${currentFlowers}, ${pref.text}` : pref.text
    } else {
      const label = preferenceLineLabel(pref.category)
      if (label) {
        const line = `${label}: ${pref.text}`
        currentNotes = currentNotes ? `${currentNotes.replace(/\n$/, '')}\n${line}` : line
      }
    }
  })

  if (currentDish && currentDish !== (ctx.partner.favorite_dish?.trim() ?? '')) {
    partnerPatch.favorite_dish = currentDish
  }
  if (currentFlowers && currentFlowers !== (ctx.partner.favorite_flowers?.trim() ?? '')) {
    partnerPatch.favorite_flowers = currentFlowers
  }
  if (currentNotes && currentNotes !== (ctx.partner.notes?.trim() ?? '')) {
    partnerPatch.notes = currentNotes
  }

  a.wishlist.forEach((wish, index) => {
    if (!has('wish', index)) return
    if (isDuplicateWish(wish, ctx.wishlist)) return
    const key = normalize(wish.title)
    if (wishKeys.has(key)) return
    wishKeys.add(key)
    wishlist.push({
      partner_id: ctx.partner.id,
      title: wish.title,
      note: wish.note ?? null,
      url: null,
      price: null,
      purchased: false,
      starred: false,
    })
  })

  a.dates.forEach((date, index) => {
    if (!has('date', index)) return
    if (isDuplicateDate(date, ctx.dates)) return
    const full = resolveDate(date.date, todayISO)
    if (!full) return
    const key = `${date.kind}|${normalize(full)}`
    if (dateKeys.has(key)) return
    dateKeys.add(key)
    dates.push({
      partner_id: ctx.partner.id,
      kind: date.kind as 'birthday' | 'anniversary' | 'custom',
      label: date.label,
      date: full,
    })
  })

  a.people.forEach((person, index) => {
    if (!has('person', index)) return
    if (isDuplicatePerson(person, ctx.people)) return
    const key = normalize(person.name)
    if (personKeys.has(key)) return
    personKeys.add(key)
    people.push({
      partner_id: ctx.partner.id,
      name: person.name,
      relation: person.relation ?? null,
      notes: person.context,
      birthday: null,
    })
  })

  a.places.forEach((place, index) => {
    if (!has('place', index)) return
    if (isDuplicatePlace(place, ctx.places)) return
    const key = normalize(place.name)
    if (placeKeys.has(key)) return
    placeKeys.add(key)
    places.push({
      partner_id: ctx.partner.id,
      name: place.name,
      note: place.note ?? null,
      url: null,
      visited_at: null,
    })
  })

  return {
    partnerPatch: Object.keys(partnerPatch).length > 0 ? partnerPatch : null,
    wishlist,
    dates,
    people,
    places,
  }
}

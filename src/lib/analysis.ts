import { toISO, parseISO, nextOccurrence } from './dates'

export type PrefCategory = 'cibo' | 'fiori' | 'luoghi' | 'hobby' | 'non_gradisce'

export interface AnalysisPreference {
  category: PrefCategory
  text: string
  evidence: string
}

export interface AnalysisWish {
  title: string
  note?: string
  evidence: string
}

export interface AnalysisDate {
  kind: 'birthday' | 'anniversary' | 'custom'
  label: string
  date: string /* 'YYYY-MM-DD' or 'MM-DD' */
  evidence: string
}

export interface AnalysisPerson {
  name: string
  relation?: string
  context: string
  evidence: string
}

export interface AnalysisPlace {
  name: string
  note?: string
  evidence: string
}

export interface Analysis {
  summary?: string
  preferences: AnalysisPreference[]
  wishlist: AnalysisWish[]
  dates: AnalysisDate[]
  people: AnalysisPerson[]
  places: AnalysisPlace[]
}

export const EMPTY_ANALYSIS: Analysis = {
  preferences: [],
  wishlist: [],
  dates: [],
  people: [],
  places: [],
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function validCategory(v: unknown): v is PrefCategory {
  return v === 'cibo' || v === 'fiori' || v === 'luoghi' || v === 'hobby' || v === 'non_gradisce'
}

function validKind(v: unknown): v is 'birthday' | 'anniversary' | 'custom' {
  return v === 'birthday' || v === 'anniversary' || v === 'custom'
}

function safeString(v: unknown, maxLength: number): string | null {
  if (typeof v !== 'string') return null
  const value = v.trim()
  if (!value) return null
  return value.slice(0, maxLength)
}

function isValidDatePart(month: number, day: number, year: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  const lastDay = new Date(year, month, 0).getDate()
  return day <= lastDay
}

function isValidDateString(s: string): boolean {
  const full = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (full) {
    const year = Number(full[1])
    const month = Number(full[2])
    const day = Number(full[3])
    return isValidDatePart(month, day, year)
  }
  const short = /^(\d{2})-(\d{2})$/.exec(s)
  if (!short) return false
  const month = Number(short[1])
  const day = Number(short[2])
  // Use a leap year so Feb 29 is accepted for MM-DD.
  return isValidDatePart(month, day, 2000)
}

export function validateAnalysis(input: unknown): Analysis {
  const obj = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const summary = safeString(obj.summary, 400) ?? undefined

  const preferenceList = Array.isArray(obj.preferences) ? obj.preferences : []
  const preferences: AnalysisPreference[] = preferenceList
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const category = item.category
      const text = safeString(item.text, 120)
      const evidence = safeString(item.evidence, 220)
      if (!validCategory(category) || !text || !evidence) return null
      return { category, text, evidence }
    })
    .filter((x): x is AnalysisPreference => x !== null)
    .slice(0, 20)

  const wishList = Array.isArray(obj.wishlist) ? obj.wishlist : []
  const wishlist: AnalysisWish[] = wishList
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const title = safeString(item.title, 120)
      const note = safeString(item.note, 200) ?? undefined
      const evidence = safeString(item.evidence, 220)
      if (!title || !evidence) return null
      return note ? { title, note, evidence } : { title, evidence }
    })
    .filter((x): x is AnalysisWish => x !== null)
    .slice(0, 20)

  const dateList = Array.isArray(obj.dates) ? obj.dates : []
  const dates: AnalysisDate[] = dateList
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const kind = item.kind
      const label = safeString(item.label, 120)
      const date = safeString(item.date, 20)
      const evidence = safeString(item.evidence, 220)
      if (!validKind(kind) || !label || !date || !evidence || !isValidDateString(date)) return null
      return { kind, label, date, evidence }
    })
    .filter((x): x is AnalysisDate => x !== null)
    .slice(0, 20)

  const personList = Array.isArray(obj.people) ? obj.people : []
  const people: AnalysisPerson[] = personList
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const name = safeString(item.name, 120)
      const relation = safeString(item.relation, 200) ?? undefined
      const context = safeString(item.context, 200) ?? ''
      const evidence = safeString(item.evidence, 220)
      if (!name || !evidence) return null
      return relation ? { name, relation, context, evidence } : { name, context, evidence }
    })
    .filter((x): x is AnalysisPerson => x !== null)
    .slice(0, 20)

  const placeList = Array.isArray(obj.places) ? obj.places : []
  const places: AnalysisPlace[] = placeList
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const name = safeString(item.name, 120)
      const note = safeString(item.note, 200) ?? undefined
      const evidence = safeString(item.evidence, 220)
      if (!name || !evidence) return null
      return note ? { name, note, evidence } : { name, evidence }
    })
    .filter((x): x is AnalysisPlace => x !== null)
    .slice(0, 20)

  return { summary, preferences, wishlist, dates, people, places }
}

export function resolveDate(date: string, todayISO: string): string | null {
  if (!date) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    // Full date is already resolved; verify and return.
    return isValidDateString(date) ? date : null
  }

  const short = /^(\d{2})-(\d{2})$/.exec(date)
  if (!short) return null
  const month = Number(short[1])
  const day = Number(short[2])

  if (!isValidDatePart(month, day, 2000)) return null

  // Find next occurrence on or after today, handling Feb 29 correctly.
  const today = parseISO(todayISO)
  let year = today.getFullYear()
  for (let i = 0; i < 8; i++) {
    if (isValidDatePart(month, day, year)) {
      const candidate = toISO(new Date(year, month - 1, day))
      if (candidate >= todayISO) return candidate
    }
    year += 1
  }
  return null
}

export function mergeAnalyses(list: Analysis[]): Analysis {
  const result: Analysis = {
    summary: undefined,
    preferences: [],
    wishlist: [],
    dates: [],
    people: [],
    places: [],
  }

  for (const a of list) {
    if (!result.summary && a.summary?.trim()) result.summary = a.summary.trim()
    result.preferences.push(...a.preferences)
    result.wishlist.push(...a.wishlist)
    result.dates.push(...a.dates)
    result.people.push(...a.people)
    result.places.push(...a.places)
  }

  const prefMap = new Map<string, AnalysisPreference>()
  for (const p of result.preferences) {
    const key = `${p.category}|${normalize(p.text)}`
    if (!prefMap.has(key)) prefMap.set(key, p)
  }
  result.preferences = [...prefMap.values()]

  const wishMap = new Map<string, AnalysisWish>()
  for (const w of result.wishlist) {
    const key = normalize(w.title)
    if (!wishMap.has(key)) wishMap.set(key, w)
  }
  result.wishlist = [...wishMap.values()]

  const dateMap = new Map<string, AnalysisDate>()
  for (const d of result.dates) {
    const key = `${d.kind}|${normalize(d.date)}`
    if (!dateMap.has(key)) dateMap.set(key, d)
  }
  result.dates = [...dateMap.values()]

  const personMap = new Map<string, AnalysisPerson>()
  for (const p of result.people) {
    const key = normalize(p.name)
    if (!personMap.has(key)) personMap.set(key, p)
  }
  result.people = [...personMap.values()]

  const placeMap = new Map<string, AnalysisPlace>()
  for (const p of result.places) {
    const key = normalize(p.name)
    if (!placeMap.has(key)) placeMap.set(key, p)
  }
  result.places = [...placeMap.values()]

  return result
}

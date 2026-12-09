import type {
  Analysis,
  AnalysisPreference,
  AnalysisWish,
  AnalysisDate,
  AnalysisPerson,
  AnalysisPlace,
} from './analysis'
import { normalize } from './analysis'

const MONTH_ALIASES: Array<[string, number]> = [
  ['gen', 1],
  ['gennaio', 1],
  ['feb', 2],
  ['febbraio', 2],
  ['mar', 3],
  ['marzo', 3],
  ['apr', 4],
  ['aprile', 4],
  ['mag', 5],
  ['maggio', 5],
  ['giu', 6],
  ['giugno', 6],
  ['lug', 7],
  ['luglio', 7],
  ['ago', 8],
  ['agosto', 8],
  ['set', 9],
  ['settembre', 9],
  ['ott', 10],
  ['ottobre', 10],
  ['nov', 11],
  ['novembre', 11],
  ['dic', 12],
  ['dicembre', 12],
]

function monthNumber(raw: string): number | null {
  const key = normalize(raw).toLowerCase()
  const direct = MONTH_ALIASES.find(([alias]) => normalize(alias) === key)
  if (direct) return direct[1]
  for (const [alias, n] of MONTH_ALIASES) {
    const a = normalize(alias)
    if (a.startsWith(key) || key.startsWith(a)) return n
  }
  return null
}

function capitalizeFirst(raw: string): string {
  if (!raw) return ''
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function stripLeadingArticle(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:il|lo|la|i|gli|le|un|una|dei|delle)\s+/i, '')
    .trim()
}

function titleize(raw: string): string {
  return capitalizeFirst(stripLeadingArticle(raw))
}

const ABBR_MONTH = '(?:gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-zàèéìòù]*'
const FULL_MONTH =
  '(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)'

interface ExtractedDate {
  day: number
  month: number
  year?: number
  raw: string
}

function extractDateInfo(text: string): ExtractedDate | null {
  const slash = /(^|[^\d])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(text)
  if (slash) {
    const day = Number(slash[2])
    const month = Number(slash[3])
    const yearStr = slash[4]
    const year = yearStr ? (yearStr.length === 2 ? 2000 + Number(yearStr) : Number(yearStr)) : undefined
    return { day, month, year, raw: slash[0].trim() }
  }

  const monthWordRe1 = new RegExp(
    `(?:^|[^\\d])(\\d{1,2})\\s+(${ABBR_MONTH})(?:\\s+(\\d{4}))?`,
    'i',
  )
  const m1 = monthWordRe1.exec(text)
  if (m1) {
    const month = monthNumber(m1[2])
    if (month) {
      const yearStr = m1[3]
      const year = yearStr ? (yearStr.length === 2 ? 2000 + Number(yearStr) : Number(yearStr)) : undefined
      return { day: Number(m1[1]), month, year, raw: m1[0].trim() }
    }
  }

  const monthWordRe2 = new RegExp(
    `(?:^|[^\\d])(\\d{1,2})\\s+(${FULL_MONTH})(?:\\s+(\\d{4}))?`,
    'i',
  )
  const m2 = monthWordRe2.exec(text)
  if (m2) {
    const month = monthNumber(m2[2])
    if (month) {
      const yearStr = m2[3]
      const year = yearStr ? (yearStr.length === 2 ? 2000 + Number(yearStr) : Number(yearStr)) : undefined
      return { day: Number(m2[1]), month, year, raw: m2[0].trim() }
    }
  }

  return null
}

function formatMonthDay(day: number, month: number, year?: number): string {
  const dd = String(day).padStart(2, '0')
  const mm = String(month).padStart(2, '0')
  if (year !== undefined) {
    return `${String(year).padStart(4, '0')}-${mm}-${dd}`
  }
  return `${mm}-${dd}`
}

function dateAnalysis(text: string): AnalysisDate | null {
  const extracted = extractDateInfo(text)
  if (!extracted) return null

  const date = formatMonthDay(extracted.day, extracted.month, extracted.year)

  let kind: AnalysisDate['kind']
  let label: string

  if (/\bcompleanno\b/i.test(text)) {
    kind = 'birthday'
    label = 'Compleanno'
  } else if (/\banniversario\b/i.test(text)) {
    kind = 'anniversary'
    label = 'Anniversario'
  } else if (/\bricorrenza\b/i.test(text)) {
    kind = 'custom'
    label = 'Ricorrenza'
  } else if (/\bdata\b/i.test(text) || /\bricordati\b/i.test(text)) {
    kind = 'custom'
    label = 'Data'
  } else {
    kind = 'custom'
    const start = text.indexOf(extracted.raw)
    const prefix = start >= 0 ? text.slice(0, start).trim() : ''
    label = prefix ? capitalizeFirst(prefix) : 'Data'
  }

  return { kind, label, date, evidence: text.trim() }
}

function personAnalysis(text: string): AnalysisPerson | null {
  const relPatterns: Array<[string, string]> = [
    ['la\\s+mamma', 'mamma'],
    ['il\\s+pap[aà]', 'papà'],
    ['la\\s+sorella', 'sorella'],
    ['il\\s+fratello', 'fratello'],
    ["l'?amica|amica", 'amica'],
    ["l'?amico|amico", 'amico'],
    ['la\\s+nonna', 'nonna'],
    ['collega', 'collega'],
  ]

  for (const [relationPart, relationLabel] of relPatterns) {
    const re = new RegExp(
      `(?:${relationPart})\\s*(?:si\\s+chiama|è|:)\\s*(.+)`,
      'i',
    )
    const m = text.match(re)
    if (m && m[1].trim()) {
      return {
        name: m[1].trim(),
        relation: relationLabel,
        context: '',
        evidence: text.trim(),
      }
    }
  }

  return null
}

function preferenceAnalysis(text: string): AnalysisPreference | null {
  const negative = /(?:non\s+(?:le\s+)?piace|non\s+sopporta|odia|detesta)\s+(.+)/i.exec(text)
  if (negative && negative[1].trim()) {
    return {
      category: 'non_gradisce',
      text: negative[1].trim(),
      evidence: text.trim(),
    }
  }

  const positive = /(?:le\s+piacciono|le\s+piace|piacciono|ama|adora)\s+(.+)/i.exec(text)
  if (positive && positive[1].trim()) {
    const obj = positive[1].trim()
    const flower = /fiori|peonie|rose|tulipani|girasoli|orchidee/i.test(obj)
    const food = /piatto|pasta|sushi|pizza|cena|cucina|gelato|cioccolato/i.test(obj)
    return {
      category: flower ? 'fiori' : food ? 'cibo' : 'hobby',
      text: obj,
      evidence: text.trim(),
    }
  }

  return null
}

function wishAnalysis(text: string): AnalysisWish | null {
  const re = /(?:vuole|vorrebbe|desidera|sogna|le\s+servirebbe|regalo:?)\s+(.+)/i.exec(text)
  if (re && re[1].trim()) {
    return {
      title: titleize(re[1].trim()),
      evidence: text.trim(),
    }
  }
  return null
}

function placeAnalysis(text: string): AnalysisPlace | null {
  const normalizedLower = normalize(text).toLowerCase()
  const triggers = ['andare a', 'provare', 'voglio portarla a', 'ristorante', 'bar', 'locale', 'posto']
  if (triggers.some((trigger) => normalizedLower.includes(trigger))) {
    return {
      name: titleize(text),
      evidence: text.trim(),
    }
  }
  return null
}

export function quickParse(text: string, _todayISO: string): Analysis {
  const cleaned = text.trim()
  const evidence = cleaned

  const date = dateAnalysis(cleaned)
  if (date) {
    return { preferences: [], wishlist: [], dates: [date], people: [], places: [] }
  }

  const person = personAnalysis(cleaned)
  if (person) {
    return { preferences: [], wishlist: [], dates: [], people: [person], places: [] }
  }

  const preference = preferenceAnalysis(cleaned)
  if (preference) {
    return { preferences: [preference], wishlist: [], dates: [], people: [], places: [] }
  }

  const wish = wishAnalysis(cleaned)
  if (wish) {
    return { preferences: [], wishlist: [wish], dates: [], people: [], places: [] }
  }

  const place = placeAnalysis(cleaned)
  if (place) {
    return { preferences: [], wishlist: [], dates: [], people: [], places: [place] }
  }

  return {
    preferences: [],
    wishlist: [{ title: titleize(cleaned), evidence }],
    dates: [],
    people: [],
    places: [],
  }
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function todayISO(): string {
  return toISO(new Date())
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function adjustedMonthDay(month: number, day: number, year: number): { month: number; day: number } {
  if (month === 2 && day === 29 && !isLeapYear(year)) {
    return { month: 2, day: 28 }
  }
  return { month, day }
}

function dateKey(month: number, day: number): string {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function compareMonthDay(a: { month: number; day: number }, b: { month: number; day: number }): number {
  const ka = dateKey(a.month, a.day)
  const kb = dateKey(b.month, b.day)
  return ka.localeCompare(kb)
}

export function nextOccurrence(dateISO: string, todayISO: string): string {
  const target = parseISO(dateISO)
  const today = parseISO(todayISO)

  const targetMnth = target.getMonth() + 1
  const targetDay = target.getDate()

  let candidateYear = today.getFullYear()
  let candidate = adjustedMonthDay(targetMnth, targetDay, candidateYear)

  const candidateISO = `${candidateYear}-${dateKey(candidate.month, candidate.day)}`
  if (candidateISO < todayISO) {
    candidateYear += 1
    candidate = adjustedMonthDay(targetMnth, targetDay, candidateYear)
  }

  return `${candidateYear}-${dateKey(candidate.month, candidate.day)}`
}

export function daysUntil(targetISO: string, fromISO: string): number {
  const target = parseISO(targetISO)
  const from = parseISO(fromISO)
  const msDay = 24 * 60 * 60 * 1000
  return Math.round(
    (Date.UTC(target.getFullYear(), target.getMonth(), target.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      msDay,
  )
}

export function daysSince(pastISO: string, fromISO: string): number {
  return -daysUntil(pastISO, fromISO)
}

export const formatDay = (iso: string): string => {
  const d = parseISO(iso)
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(d)
}

export function formatRelativeDays(n: number): string {
  if (n === 0) return 'oggi'
  if (n === 1) return 'domani'
  if (n > 1) return `tra ${n} giorni`
  if (n === -1) return 'ieri'
  if (n < -1) return `${Math.abs(n)} giorni fa`
  return ''
}

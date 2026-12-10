export interface ChatMessage {
  date: string /* YYYY-MM-DD */
  time: string /* HH:MM */
  author: string
  text: string
}

export interface ParsedChat {
  messages: ChatMessage[]
  authors: { name: string; count: number }[] /* sorted by count desc */
  skippedLines: number
}

type TimestampInfo = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  rest: string
}

const DROPPABLE_TEXTS = [
  '<media omessi>',
  '<media omitted>',
  'immagine omessa',
  'image omitted',
  'sticker omesso',
  'audio omesso',
  'gif omessa',
  'questo messaggio è stato eliminato',
  'hai eliminato questo messaggio',
  '(file allegato)',
  'file allegato',
]

const STRIPPED_CHARS_RE = /[\uFEFF\u200E\u200F\u202A-\u202E]/g
const NBSP_RE = /[\u202F\u00A0]/g

function normalizeInput(raw: string): string {
  return raw.replace(STRIPPED_CHARS_RE, '').replace(NBSP_RE, ' ').replace(/\r\n?/g, '\n')
}

function isDroppableText(text: string): boolean {
  const t = text.toLowerCase().replace(/\s+/g, ' ').trim()
  return DROPPABLE_TEXTS.some((d) => {
    const dn = d.toLowerCase()
    return t === dn || t.startsWith(dn + ' ') || t.includes(dn)
  })
}

function isValidMonthDay(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  const lastDay = new Date(year, month, 0).getDate()
  return day <= lastDay
}

function makeIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function extractTimestamp(line: string, swapDayMonth: boolean): TimestampInfo | null {
  const androidMatch =
    /^(\d{1,2})\/(\d{1,2})\/(\d{2}(?:\d{2})?)[\t ]*,[\t ]*(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[\t ]*([AaPp]\.?[Mm]\.?))?[\t ]*-[\t ]*(.*)$/.exec(line)
  if (androidMatch) {
    const [, firstNumStr, secondNumStr, rawYear, hourStr, minuteStr, secondsStr, meridiemStr, rest] = androidMatch
    const firstNum = Number(firstNumStr)
    const secondNum = Number(secondNumStr)
    const hour = Number(hourStr)
    const minute = Number(minuteStr)
    const seconds = secondsStr ? Number(secondsStr) : 0

    let adjustedHour = hour
    const meridiem = meridiemStr?.toLowerCase()
    if (meridiem) {
      const isPM = meridiem.includes('p')
      if (isPM && hour !== 12) adjustedHour += 12
      if (!isPM && hour === 12) adjustedHour = 0
    }

    if (adjustedHour < 0 || adjustedHour > 23 || minute < 0 || minute > 59 || seconds < 0 || seconds > 59) {
      return null
    }

    const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)

    let month: number
    let day: number
    if (swapDayMonth) {
      month = firstNum
      day = secondNum
    } else {
      day = firstNum
      month = secondNum
    }

    if (!isValidMonthDay(year, month, day)) return null

    return {
      year,
      month,
      day,
      hour: adjustedHour,
      minute,
      rest: rest ?? '',
    }
  }

  const iosMatch =
    /^\[(\d{1,2})\/(\d{1,2})\/(\d{2}(?:\d{2})?)[\t ]*,[\t ]*(\d{1,2}):(\d{2})(?::(\d{2}))?\][\t ]*(.*)$/.exec(line)
  if (iosMatch) {
    const [, firstNumStr, secondNumStr, rawYear, hourStr, minuteStr, secondsStr, rest] = iosMatch
    const firstNum = Number(firstNumStr)
    const secondNum = Number(secondNumStr)
    const hour = Number(hourStr)
    const minute = Number(minuteStr)
    const seconds = secondsStr ? Number(secondsStr) : 0

    let adjustedHour = hour

    if (adjustedHour < 0 || adjustedHour > 23 || minute < 0 || minute > 59 || seconds < 0 || seconds > 59) {
      return null
    }

    const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)

    let month: number
    let day: number
    if (swapDayMonth) {
      month = firstNum
      day = secondNum
    } else {
      day = firstNum
      month = secondNum
    }

    if (!isValidMonthDay(year, month, day)) return null

    return {
      year,
      month,
      day,
      hour: adjustedHour,
      minute,
      rest: rest ?? '',
    }
  }

  return null
}

export function parseChat(raw: string): ParsedChat {
  const normalized = normalizeInput(raw)
  if (!normalized.trim()) {
    return { messages: [], authors: [], skippedLines: 0 }
  }

  const lines = normalized.split('\n')

  // First pass: inspect numbers on every line that looks like a timestamp
  let sawFirstGT12 = false
  let sawSecondGT12 = false
  for (const line of lines) {
    const m =
      /^(\d{1,2})\/(\d{1,2})\/(\d{2}(?:\d{2})?)[\t ]*,[\t ]*(\d{1,2}):(\d{2})/.exec(line) ??
      /^\[(\d{1,2})\/(\d{1,2})\/(\d{2}(?:\d{2})?)[\t ]*,[\t ]*(\d{1,2}):(\d{2})/.exec(line)
    if (!m) continue
    const first = Number(m[1])
    const second = Number(m[2])
    if (Number.isFinite(first)) {
      if (first > 12) sawFirstGT12 = true
    }
    if (Number.isFinite(second)) {
      if (second > 12) sawSecondGT12 = true
    }
  }

  const swapDayMonth = sawSecondGT12 && !sawFirstGT12

  const messages: ChatMessage[] = []
  const authorCounts = new Map<string, number>()
  let skippedLines = 0
  let validTimestampCount = 0
  let previousIndex: number | null = null

  for (const line of lines) {
    const info = extractTimestamp(line, swapDayMonth)
    if (!info) {
      const trimmed = line.trim()
      // Skip system notices (e.g., end-to-end encryption lines).
      if (trimmed && /crittografia end-to-end/i.test(trimmed)) {
        skippedLines += 1
        continue
      }
      // continuation line; attach to the previous message if one exists
      if (previousIndex !== null && previousIndex < messages.length) {
        const prev = messages[previousIndex]
        const appendText = line.trim()
        if (appendText) {
          const newText = prev.text ? `${prev.text}\n${appendText}` : appendText
          messages[previousIndex] = { ...prev, text: newText }
        }
      } else if (line.trim()) {
        skippedLines += 1
      }
      continue
    }

    validTimestampCount += 1
    const { rest, month, day, year, hour, minute } = info
    let author = ''
    let text = ''

    const colonIdx = rest.indexOf(':')
    if (colonIdx > 0 && rest.slice(0, colonIdx).trim()) {
      author = rest.slice(0, colonIdx).trim()
      text = rest.slice(colonIdx + 1).trimStart()
    } else {
      // system line without author
      skippedLines += 1
      previousIndex = null
      continue
    }

    if (!author || isDroppableText(text)) {
      skippedLines += 1
      previousIndex = null
      continue
    }

    const dateStr = makeIsoDate(year, month, day)
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    const msg: ChatMessage = {
      date: dateStr,
      time: timeStr,
      author,
      text,
    }
    messages.push(msg)
    previousIndex = messages.length - 1
    authorCounts.set(author, (authorCounts.get(author) ?? 0) + 1)
  }

  // Pasted plain text: when fewer than 3 lines had a valid timestamp,
  // build one message per non-empty paragraph using the pasted-text author.
  if (validTimestampCount === 0) {
    const paragraphs = normalized
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
    const pastedMessages: ChatMessage[] = paragraphs.map((text) => ({
      date: '',
      time: '',
      author: 'Testo incollato',
      text,
    }))
    const authors = [{ name: 'Testo incollato', count: pastedMessages.length }]
    return { messages: pastedMessages, authors, skippedLines: 0 }
  }

  const authors = [...authorCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

  return { messages, authors, skippedLines }
}

export function buildChunks(
  messages: ChatMessage[],
  opts: { partnerAuthor: string; maxChars?: number; maxChunks?: number },
): string[] {
  const maxChars = opts.maxChars ?? 12000
  const maxChunks = opts.maxChunks ?? 6
  const partnerAuthor = opts.partnerAuthor

  const lines: string[] = []
  let lastLine: string | null = null

  for (const msg of messages) {
    const text = msg.text.replace(/\s+/g, ' ').trim()
    if (text.length < 3) continue

    const truncated = text.slice(0, 400)
    const datePrefix = msg.date ? `${msg.date} ` : ''
    const role =
      msg.author === '' || msg.author === 'Testo incollato' || msg.author === partnerAuthor
        ? 'LEI'
        : 'LUI'
    const line = `${datePrefix}${role}: ${truncated}`

    if (line === lastLine) continue
    lastLine = line
    lines.push(line)
  }

  if (lines.length === 0) return []

  const chunks: string[] = []
  let current = ''
  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line
    if (candidate.length > maxChars && current) {
      chunks.push(current)
      current = line
    } else {
      current = candidate
    }
  }
  if (current) chunks.push(current)

  // Keep only the most recent chunks when there are too many.
  if (chunks.length > maxChunks) {
    return chunks.slice(chunks.length - maxChunks)
  }
  return chunks
}

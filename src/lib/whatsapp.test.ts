import { describe, it, expect } from 'vitest'
import { parseChat, buildChunks } from './whatsapp'

describe('parseChat', () => {
  it('parses Android 24h lines', () => {
    const raw = '15/04/23, 10:30 - Mario: Ciao\n16/04/23, 09:05 - Anna: Buongiorno'
    const parsed = parseChat(raw)
    expect(parsed.messages).toHaveLength(2)
    expect(parsed.messages[0]).toMatchObject({
      date: '2023-04-15',
      time: '10:30',
      author: 'Mario',
      text: 'Ciao',
    })
    expect(parsed.authors.map((a) => a.name)).toContain('Mario')
    expect(parsed.authors[0].count).toBeGreaterThan(0)
    expect(parsed.skippedLines).toBe(0)
  })

  it('handles 12-hour time with PM', () => {
    const raw = '15/04/23, 11:30 PM - Mario: Ciao'
    const parsed = parseChat(raw)
    expect(parsed.messages[0].time).toBe('23:30')
  })

  it('parses iOS bracket format', () => {
    const raw = '[15/04/23, 10:30:45] Mario: Ciao'
    const parsed = parseChat(raw)
    expect(parsed.messages[0]).toMatchObject({
      date: '2023-04-15',
      time: '10:30',
      author: 'Mario',
      text: 'Ciao',
    })
  })

  it('accepts 4-digit years', () => {
    const raw = '15/04/2024, 10:30 - Mario: Ciao'
    expect(parseChat(raw).messages[0].date).toBe('2024-04-15')
  })

  it('detects mm/dd order from second number > 12', () => {
    const raw = '12/13/23, 08:00 - Anna: Ciao'
    const parsed = parseChat(raw)
    expect(parsed.messages[0].date).toBe('2023-12-13')
  })

  it('attaches multi-line messages to the previous message', () => {
    const raw = '15/04/23, 10:30 - Mario: Prima riga\nseconda riga'
    const parsed = parseChat(raw)
    expect(parsed.messages).toHaveLength(1)
    expect(parsed.messages[0].text).toBe('Prima riga\nseconda riga')
  })

  it('skips system lines and counts them', () => {
    const raw =
      '15/04/23, 10:30 - Mario: Ciao\nI messaggi e le chiamate sono protetti con crittografia end-to-end'
    const parsed = parseChat(raw)
    expect(parsed.messages).toHaveLength(1)
    expect(parsed.skippedLines).toBe(1)
  })

  it('drops media placeholders', () => {
    const raw = '15/04/23, 10:30 - Mario: Ciao\n16/04/23, 11:00 - Mario: <Media omessi>'
    const parsed = parseChat(raw)
    expect(parsed.messages).toHaveLength(1)
    expect(parsed.skippedLines).toBe(1)
  })

  it('strips invisible characters', () => {
    const raw = '\uFEFF15/04/23, 10:30\u200E - Mario:\u200FCiao'
    const parsed = parseChat(raw)
    expect(parsed.messages[0]).toMatchObject({
      date: '2023-04-15',
      time: '10:30',
      author: 'Mario',
      text: 'Ciao',
    })
  })

  it('returns pasted-text paragraphs when few timestamps are present', () => {
    const raw = 'Prima frase\n\nSeconda frase'
    const parsed = parseChat(raw)
    expect(parsed.messages).toHaveLength(2)
    expect(parsed.messages[0].author).toBe('Testo incollato')
    expect(parsed.messages[0].date).toBe('')
    expect(parsed.messages[0].time).toBe('')
  })

  it('returns empty result for empty input', () => {
    const parsed = parseChat('')
    expect(parsed.messages).toHaveLength(0)
    expect(parsed.authors).toHaveLength(0)
    expect(parsed.skippedLines).toBe(0)
  })
})

describe('buildChunks', () => {
  const messages = [
    { date: '2023-04-15', time: '10:30', author: 'Mario', text: 'Ciao' },
    { date: '2023-04-16', time: '09:05', author: 'Anna', text: 'Come stai?' },
    { date: '', time: '', author: 'Testo incollato', text: 'Messaggio incollato' },
    { date: '2023-04-17', time: '12:00', author: 'Anna', text: 'Va bene' },
  ]

  it('keeps messages in order and maps roles', () => {
    const chunks = buildChunks(messages, { partnerAuthor: 'Anna', maxChars: 500 })
    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toContain('2023-04-15 LUI: Ciao')
    expect(chunks[0]).toContain('2023-04-16 LEI: Come stai?')
  })

  it('omits date for pasted text and treats it as LEI', () => {
    const chunks = buildChunks([messages[2]], { partnerAuthor: 'Anna', maxChars: 500 })
    expect(chunks[0]).toContain('LEI: Messaggio incollato')
    expect(chunks[0].startsWith('20')).toBe(false)
  })

  it('drops short messages', () => {
    const short = [{ date: '2023-04-15', time: '10:30', author: 'Mario', text: 'OK' }]
    expect(buildChunks(short, { partnerAuthor: 'Anna', maxChars: 500 })).toHaveLength(0)
  })

  it('truncates messages to 400 chars', () => {
    const long = [{ date: '2023-04-15', time: '10:30', author: 'Mario', text: 'x'.repeat(500) }]
    const chunks = buildChunks(long, { partnerAuthor: 'Anna', maxChars: 500 })
    expect(chunks[0].length).toBeLessThanOrEqual(500)
    expect(chunks[0].split(': ')[1].length).toBeLessThanOrEqual(400)
  })

  it('keeps only most recent chunks when maxChunks is exceeded', () => {
    const msgs = Array.from({ length: 20 }, (_, i) => ({
      date: `2023-04-${String(i + 1).padStart(2, '0')}`,
      time: '10:00',
      author: 'Mario',
      text: `Messaggio numero ${i}`,
    }))
    const chunks = buildChunks(msgs, { partnerAuthor: 'Anna', maxChars: 80, maxChunks: 2 })
    expect(chunks).toHaveLength(2)
    // Ensure we kept later messages rather than earlier ones
    expect(chunks[0]).toContain('Messaggio numero 14')
    expect(chunks[1]).toContain('Messaggio numero 19')
  })
})

import { describe, it, expect } from 'vitest'
import { matchPartner, nameFromFileName } from './matchPartner'
import type { Partner } from '../types'

const partner = (id: string, name: string): Partner => ({
  id,
  user_id: 'u1',
  name,
  favorite_dish: null,
  favorite_flowers: null,
  notes: null,
  archived_at: null,
  created_at: '2024-01-01',
})

describe('nameFromFileName', () => {
  it('parses Chat WhatsApp con Giulia.txt', () => {
    expect(nameFromFileName('Chat WhatsApp con Giulia.txt')).toBe('Giulia')
  })
  it('parses WhatsApp Chat - Giulia Rossi.txt', () => {
    expect(nameFromFileName('WhatsApp Chat - Giulia Rossi.txt')).toBe('Giulia Rossi')
  })
  it('parses Chat di WhatsApp con Giulia (1).txt', () => {
    expect(nameFromFileName('Chat di WhatsApp con Giulia (1).txt')).toBe('Giulia')
  })
  it('returns null for _chat.txt', () => {
    expect(nameFromFileName('_chat.txt')).toBeNull()
  })
})

describe('matchPartner', () => {
  const giulia = partner('1', 'Giulia')
  const giuliaRossi = partner('2', 'Giulia Rossi')
  const anna = partner('3', 'Anna')

  it('matches one partner from filename', () => {
    const result = matchPartner([giulia, anna], { fileName: 'Chat WhatsApp con Giulia.txt', authors: [] })
    expect(result).toEqual({ kind: 'one', partner: giulia })
  })

  it('returns ambiguous when multiple candidates', () => {
    const result = matchPartner([giulia, giuliaRossi], { fileName: 'Chat WhatsApp con Giulia.txt', authors: [] })
    expect(result.kind).toBe('ambiguous')
    if (result.kind === 'ambiguous') {
      expect(result.partners).toHaveLength(2)
    }
  })

  it('returns none with suggestedName from author', () => {
    const result = matchPartner([anna], { fileName: undefined, authors: ['Marta', 'Tu'] })
    expect(result).toEqual({ kind: 'none', suggestedName: 'Marta' })
  })

  it('returns none with null suggestedName when no authors', () => {
    const result = matchPartner([anna], { fileName: undefined, authors: [] })
    expect(result).toEqual({ kind: 'none', suggestedName: null })
  })
})

import { describe, it, expect } from 'vitest'
import { quickParse } from './quickParse'

const today = '2024-12-09'

describe('quickParse date rules', () => {
  it('parses compleanno 18 dic as birthday', () => {
    const a = quickParse('compleanno 18 dic', today)
    expect(a.dates).toHaveLength(1)
    expect(a.dates[0].kind).toBe('birthday')
    expect(a.dates[0].label).toBe('Compleanno')
    expect(a.dates[0].evidence).toBe('compleanno 18 dic')
  })

  it('parses anniversario 12 marzo as anniversary', () => {
    const a = quickParse('anniversario 12 marzo', today)
    expect(a.dates[0].kind).toBe('anniversary')
    expect(a.dates[0].date).toBe('03-12')
  })

  it('parses concerto 12 marzo as custom date', () => {
    const a = quickParse('concerto 12 marzo', today)
    expect(a.dates[0].kind).toBe('custom')
    expect(a.dates[0].label).toBe('Concerto')
  })

  it('parses 18/12/2024 full date', () => {
    const a = quickParse('ricorrenza 18/12/2024', today)
    expect(a.dates[0].date).toBe('2024-12-18')
    expect(a.dates[0].kind).toBe('custom')
  })

  it('parses 7 febbraio 2024', () => {
    const a = quickParse('7 febbraio 2024', today)
    expect(a.dates[0].date).toBe('2024-02-07')
  })
})

describe('quickParse preferences', () => {
  it('detects non gradire', () => {
    const a = quickParse('non le piace il caffè', today)
    expect(a.preferences).toHaveLength(1)
    expect(a.preferences[0].category).toBe('non_gradisce')
  })

  it('detects fiori like rose', () => {
    const a = quickParse('le piacciono le rose', today)
    expect(a.preferences[0].category).toBe('fiori')
  })

  it('detects cibo like sushi', () => {
    const a = quickParse('adora il sushi', today)
    expect(a.preferences[0].category).toBe('cibo')
  })

  it('detects hobby from positive like', () => {
    const a = quickParse('le piace camminare in montagna', today)
    expect(a.preferences[0].category).toBe('hobby')
  })
})

describe('quickParse wishlist', () => {
  it('parses vuole le Nike 38', () => {
    const a = quickParse('vuole le Nike 38', today)
    expect(a.wishlist).toHaveLength(1)
    expect(a.wishlist[0].title).toBe('Nike 38')
  })

  it('parses desidera un profumo', () => {
    const a = quickParse('desidera un profumo', today)
    expect(a.wishlist[0].title).toBe('Profumo')
  })
})

describe('quickParse places', () => {
  it('parses ristorante giapponese ai Navigli', () => {
    const a = quickParse('ristorante giapponese ai Navigli', today)
    expect(a.places).toHaveLength(1)
    expect(a.places[0].name).toBe('Ristorante giapponese ai Navigli')
  })

  it('parses andare a un bar', () => {
    const a = quickParse('andare a un bar', today)
    expect(a.places).toHaveLength(1)
  })
})

describe('quickParse people', () => {
  it('parses la mamma si chiama Anna', () => {
    const a = quickParse('la mamma si chiama Anna', today)
    expect(a.people).toHaveLength(1)
    expect(a.people[0].relation).toBe('mamma')
    expect(a.people[0].name).toBe('Anna')
  })

  it('parses il papà è Paolo', () => {
    const a = quickParse('il papà è Paolo', today)
    expect(a.people[0].name).toBe('Paolo')
  })
})

describe('fallback', () => {
  it('falls back to wishlist for arbitrary text', () => {
    const a = quickParse('maglione blu', today)
    expect(a.wishlist).toHaveLength(1)
    expect(a.wishlist[0].title).toBe('Maglione blu')
  })
})

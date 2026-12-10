import { describe, it, expect } from 'vitest'
import { buildReminders } from './reminders'
import type {
  Data,
  Partner,
  ImportantDate,
  FlowerLog,
  Place,
} from '../types'

function makePartner(id: string, overrides: Partial<Partner> = {}): Partner {
  return {
    id,
    user_id: 'u',
    name: id,
    favorite_dish: null,
    favorite_flowers: null,
    notes: null,
    archived_at: null,
    created_at: '2025-01-01',
    ...overrides,
  }
}

function makeDate(
  id: string,
  date: string,
  partnerId = 'p1',
  overrides: Partial<ImportantDate> = {},
): ImportantDate {
  return {
    id,
    user_id: 'u',
    partner_id: partnerId,
    created_at: '2025-01-01',
    kind: 'custom',
    label: id,
    date,
    ...overrides,
  }
}

function makeLog(
  id: string,
  partnerId: string,
  nextDueOn: string,
  overrides: Partial<FlowerLog> = {},
): FlowerLog {
  return {
    id,
    user_id: 'u',
    partner_id: partnerId,
    created_at: '2025-01-01',
    sent_on: '2025-01-01',
    note: null,
    next_due_on: nextDueOn,
    ...overrides,
  }
}

function makePlace(
  id: string,
  partnerId: string,
  visitedAt: string | null = null,
): Place {
  return {
    id,
    user_id: 'u',
    partner_id: partnerId,
    created_at: '2025-01-01',
    name: id,
    note: null,
    url: null,
    visited_at: visitedAt,
  }
}

function makeData(overrides: Partial<Data> = {}): Data {
  return {
    partners: [],
    important_dates: [],
    wishlist_items: [],
    places: [],
    people: [],
    date_nights: [],
    flower_logs: [],
    apologies: [],
    suggestions: [],
    chat_links: [],
    ...overrides,
  }
}

describe('buildReminders', () => {
  it('creates a date reminder when an important date is within 30 days', () => {
    const partner = makePartner('p1')
    const date = makeDate('d1', '2025-04-25', 'p1', { label: 'Anniversario' })
    const farLog = makeLog('f1', 'p1', '2025-08-01')
    const data = makeData({
      partners: [partner],
      important_dates: [date],
      flower_logs: [farLog],
    })

    const reminders = buildReminders(data, 'all', '2025-04-10')
    const dateReminder = reminders.find((r) => r.kind === 'date')
    expect(dateReminder).toMatchObject({
      partnerId: 'p1',
      kind: 'date',
      title: 'Anniversario di p1',
      dueISO: '2025-04-25',
      daysLeft: 15,
    })
  })

  it('creates a flowers reminder when there is no previous flower log', () => {
    const partner = makePartner('p1')
    const data = makeData({ partners: [partner] })
    const today = '2025-04-10'
    const reminders = buildReminders(data, 'all', today)
    const flower = reminders.find((r) => r.kind === 'flowers')
    expect(flower).toMatchObject({
      partnerId: 'p1',
      kind: 'flowers',
      title: 'Porta dei fiori a p1',
      dueISO: today,
      daysLeft: 0,
    })
  })

  it('does not create a flowers reminder when next_due_on is far away', () => {
    const partner = makePartner('p1')
    const log = makeLog('f1', 'p1', '2025-08-01')
    const data = makeData({
      partners: [partner],
      flower_logs: [log],
    })

    const reminders = buildReminders(data, 'all', '2025-04-10')
    expect(reminders.some((r) => r.kind === 'flowers')).toBe(false)
  })

  it('ignores archived partners', () => {
    const archived = makePartner('p1', { archived_at: '2025-01-01' })
    const date = makeDate('d1', '2025-04-25', 'p1')
    const data = makeData({
      partners: [archived],
      important_dates: [date],
    })

    const reminders = buildReminders(data, 'all', '2025-04-10')
    expect(reminders).toHaveLength(0)
  })

  it('returns reminders for all active partners or only the selected one', () => {
    const p1 = makePartner('p1')
    const p2 = makePartner('p2')
    const d1 = makeDate('d1', '2025-04-20', 'p1')
    const d2 = makeDate('d2', '2025-04-22', 'p2')
    const log1 = makeLog('f1', 'p1', '2025-08-01')
    const log2 = makeLog('f2', 'p2', '2025-08-01')
    const data = makeData({
      partners: [p1, p2],
      important_dates: [d1, d2],
      flower_logs: [log1, log2],
    })

    const all = buildReminders(data, 'all', '2025-04-10')
    expect(all.map((r) => r.partnerId).sort()).toEqual(['p1', 'p2'])

    const onlyP1 = buildReminders(data, ['p1'], '2025-04-10')
    expect(onlyP1.map((r) => r.partnerId)).toEqual(['p1'])
  })

  it('creates a dateNight reminder only on Friday, Saturday, or Sunday when there are unvisited places', () => {
    const partner = makePartner('p1')
    const place = makePlace('place1', 'p1', null)
    const farLog = makeLog('f1', 'p1', '2025-08-01')
    const data = makeData({
      partners: [partner],
      places: [place],
      flower_logs: [farLog],
      important_dates: [],
    })

    const friday = '2025-04-11'
    expect(buildReminders(data, 'all', friday).some((r) => r.kind === 'dateNight')).toBe(true)
    const saturday = '2025-04-12'
    expect(buildReminders(data, 'all', saturday).some((r) => r.kind === 'dateNight')).toBe(true)
    const sunday = '2025-04-13'
    expect(buildReminders(data, 'all', sunday).some((r) => r.kind === 'dateNight')).toBe(true)
    const monday = '2025-04-14'
    expect(buildReminders(data, 'all', monday).some((r) => r.kind === 'dateNight')).toBe(false)
  })
})

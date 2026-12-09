import type { Data, Partner, ImportantDate, FlowerLog, DateNight } from '../types'
import { daysUntil, nextOccurrence, parseISO } from './dates'

export type ReminderKind = 'date' | 'flowers' | 'dateNight'

export interface Reminder {
  id: string
  partnerId: string
  kind: ReminderKind
  title: string
  dueISO: string
  daysLeft: number
}

function activePartners(data: Data, partnerIds: string[] | 'all'): Partner[] {
  if (partnerIds === 'all') {
    return data.partners.filter((p) => !p.archived_at)
  }
  const ids = new Set(partnerIds)
  return data.partners.filter((p) => !p.archived_at && ids.has(p.id))
}

function latestFlowerLog(logs: FlowerLog[], partnerId: string): FlowerLog | undefined {
  return logs
    .filter((log) => log.partner_id === partnerId)
    .sort((a, b) => b.sent_on.localeCompare(a.sent_on))[0]
}

function hasLastWeekDateNight(nights: DateNight[], partnerId: string, todayISO: string): boolean {
  const cutoff = parseISO(todayISO)
  cutoff.setDate(cutoff.getDate() - 7)
  return nights.some((n) => {
    if (n.partner_id !== partnerId) return false
    const happened = parseISO(n.happened_on)
    return happened >= cutoff
  })
}

export function buildReminders(
  data: Data,
  partnerIds: string[] | 'all',
  todayISO: string,
): Reminder[] {
  const reminders: Reminder[] = []
  const todayDate = parseISO(todayISO)
  const dayOfWeek = todayDate.getDay()
  const isWeekend = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0

  for (const partner of activePartners(data, partnerIds)) {
    // Important dates
    const dates: ImportantDate[] = data.important_dates.filter((d) => d.partner_id === partner.id)
    for (const date of dates) {
      const due = nextOccurrence(date.date, todayISO)
      const daysLeft = daysUntil(due, todayISO)
      if (daysLeft >= 0 && daysLeft <= 30) {
        reminders.push({
          id: `${partner.id}:date:${date.id}`,
          partnerId: partner.id,
          kind: 'date',
          title: `${date.label} di ${partner.name}`,
          dueISO: due,
          daysLeft,
        })
      }
    }

    // Flowers
    const latest = latestFlowerLog(data.flower_logs, partner.id)
    const flowerDue = latest?.next_due_on ?? todayISO
    const flowerDays = daysUntil(flowerDue, todayISO)
    if (flowerDays <= 7) {
      reminders.push({
        id: `${partner.id}:flowers:${latest?.id ?? 'none'}`,
        partnerId: partner.id,
        kind: 'flowers',
        title: `Porta dei fiori a ${partner.name}`,
        dueISO: flowerDue,
        daysLeft: flowerDays,
      })
    }

    // Date night
    const unvisitedPlaces = data.places.some(
      (place) => place.partner_id === partner.id && !place.visited_at,
    )
    if (
      isWeekend &&
      unvisitedPlaces &&
      !hasLastWeekDateNight(data.date_nights, partner.id, todayISO)
    ) {
      reminders.push({
        id: `${partner.id}:dateNight`,
        partnerId: partner.id,
        kind: 'dateNight',
        title: `Organizza l'uscita della settimana con ${partner.name}`,
        dueISO: todayISO,
        daysLeft: 0,
      })
    }
  }

  return reminders.sort((a, b) => a.daysLeft - b.daysLeft)
}

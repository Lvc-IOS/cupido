import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Card, EmptyState, SectionTitle } from '../ui'
import { buildReminders } from '../lib/reminders'
import { formatRelativeDays, todayISO } from '../lib/dates'
import { logFlowers } from '../lib/actions'
import { HeartIcon, FlowerIcon, MapPinIcon } from '../icons'
import type { ReminderKind } from '../lib/reminders'

const iconFor = (kind: ReminderKind) => {
  if (kind === 'date') return HeartIcon
  if (kind === 'flowers') return FlowerIcon
  return MapPinIcon
}

export default function RemindersPage() {
  const { data, add } = useData()
  const { selection, activePartners } = usePartner()
  const today = todayISO()

  const reminders = useMemo(() => {
    const ids = selection === 'all' ? 'all' : [selection]
    return buildReminders(data, ids, today)
  }, [data, selection, today])

  const overdue = reminders.filter((r) => r.daysLeft <= 0).sort((a, b) => a.daysLeft - b.daysLeft)
  const upcoming = reminders.filter((r) => r.daysLeft > 0).sort((a, b) => a.daysLeft - b.daysLeft)

  const partnerName = (partnerId: string) =>
    activePartners.find((p) => p.id === partnerId)?.name ?? 'Partner'

  return (
    <div className="space-y-6">
      <SectionTitle>Promemoria</SectionTitle>

      {reminders.length === 0 ? (
        <EmptyState title="Tutto in ordine" hint="Non ci sono promemoria in questo momento." />
      ) : (
        <>
          {overdue.length > 0 && (
            <section>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted">Da fare ora</h2>
              <div className="mt-2 space-y-2">
                {overdue.map((reminder) => {
                  const Icon = iconFor(reminder.kind)
                  return (
                    <Card key={reminder.id} className="flex items-center gap-3">
                      <Icon className="h-6 w-6 text-accent" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">{reminder.title}</p>
                        <p className="text-sm text-muted">
                          {selection === 'all' ? `${partnerName(reminder.partnerId)} · ` : ''}
                          <span className={reminder.daysLeft < 0 ? 'text-warn font-medium' : ''}>
                            {reminder.daysLeft < 0 ? `${Math.abs(reminder.daysLeft)} giorni fa` : `Scade oggi`}
                          </span>
                        </p>
                      </div>
                      {reminder.kind === 'flowers' ? (
                        <Button
                          variant="soft"
                          size="sm"
                          onClick={() => void logFlowers(add, reminder.partnerId)}
                        >
                          Fatto
                        </Button>
                      ) : reminder.kind === 'dateNight' ? (
                        <Link
                          to="/uscite"
                          className="text-sm font-medium text-accent hover:underline"
                        >
                          Vai
                        </Link>
                      ) : null}
                    </Card>
                  )
                })}
              </div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted">In arrivo</h2>
              <div className="mt-2 space-y-2">
                {upcoming.map((reminder) => {
                  const Icon = iconFor(reminder.kind)
                  return (
                    <Card key={reminder.id} className="flex items-center gap-3">
                      <Icon className="h-6 w-6 text-accent" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">{reminder.title}</p>
                        <p className="text-sm text-muted">
                          {selection === 'all' ? `${partnerName(reminder.partnerId)} · ` : ''}
                          {formatRelativeDays(reminder.daysLeft)}
                        </p>
                      </div>
                      {reminder.kind === 'flowers' ? (
                        <Button
                          variant="soft"
                          size="sm"
                          onClick={() => void logFlowers(add, reminder.partnerId)}
                        >
                          Fatto
                        </Button>
                      ) : reminder.kind === 'dateNight' ? (
                        <Link
                          to="/uscite"
                          className="text-sm font-medium text-accent hover:underline"
                        >
                          Vai
                        </Link>
                      ) : null}
                    </Card>
                  )
                })}
              </div>
            </section>
          )}
        </>
      )}

      <p className="text-center text-xs text-muted">
        I promemoria compaiono qui dentro l'app; le notifiche push arriveranno in una versione successiva.
      </p>
    </div>
  )
}

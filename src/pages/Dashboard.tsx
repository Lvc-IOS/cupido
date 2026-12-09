import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Card, EmptyState } from '../ui'
import { todayISO, daysSince, daysUntil, nextOccurrence, parseISO } from '../lib/dates'
import { formatRelativeDays } from '../lib/dates'
import { buildReminders } from '../lib/reminders'
import { isDateNear, topWishlist } from '../lib/suggest'
import { kindLabel } from '../lib/labels'
import { logFlowers } from '../lib/actions'
import { pendingCount } from '../lib/inbox'
import { HeartIcon, FlowerIcon, MapPinIcon, ChevronLeftIcon } from '../icons'
import { QuickAdd } from '../components/QuickAdd'

const dateFmtShort = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })
const dateFmtLong = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

function formatDay(iso: string): string {
  return dateFmtShort.format(parseISO(iso))
}

function formatLongToday(todayISO: string): string {
  return dateFmtLong.format(parseISO(todayISO))
}

function formatPastDays(days: number): string {
  if (days === 0) return 'oggi'
  if (days === 1) return 'ieri'
  return `${days} giorni fa`
}

export default function DashboardPage() {
  const { data, add } = useData()
  const { selection, activePartners } = usePartner()
  const navigate = useNavigate()
  const today = todayISO()

  const partner = selection === 'all' ? null : activePartners.find((p) => p.id === selection)

  const activeIds = new Set(activePartners.map((p) => p.id))
  const partnersById = new Map(activePartners.map((p) => [p.id, p]))
  const pendingCountAll = pendingCount(data.suggestions, activeIds)

  const nextGlobalDates = useMemo(() => {
    if (data.important_dates.length === 0) return []
    return data.important_dates
      .filter((d) => activeIds.has(d.partner_id))
      .map((d) => {
        const occ = nextOccurrence(d.date, today)
        return { date: d, occ, days: daysUntil(occ, today), partner: partnersById.get(d.partner_id) }
      })
      .filter((item) => item.partner && item.days >= 0 && item.days <= 45)
      .sort((a, b) => a.days - b.days)
  }, [data.important_dates, activePartners, today])

  const partnerCards = useMemo(() => {
    return activePartners.map((p) => {
      const flowers = data.flower_logs.filter((f) => f.partner_id === p.id)
      const lastFlower = flowers.sort((a, b) => b.sent_on.localeCompare(a.sent_on))[0]
      const nights = data.date_nights.filter((n) => n.partner_id === p.id)
      const lastNight = nights.sort((a, b) => b.happened_on.localeCompare(a.happened_on))[0]
      const wishCount = data.wishlist_items.filter((w) => w.partner_id === p.id && !w.purchased).length
      const dates = data.important_dates.filter((d) => d.partner_id === p.id)
      const upcoming = dates
        .map((d) => {
          const occ = nextOccurrence(d.date, today)
          return { date: d, occ, days: daysUntil(occ, today) }
        })
        .filter((x) => x.days >= 0)
        .sort((a, b) => a.days - b.days)[0]
      return { partner: p, lastFlower, lastNight, wishCount, upcoming }
    })
  }, [activePartners, data, today])

  const overviewReminders = useMemo(
    () => buildReminders(data, 'all', today).slice(0, 3),
    [data, today],
  )

  const partnerData = partner ? partnerCards.find((x) => x.partner.id === partner.id) : null

  const partnerDates = useMemo(() => {
    if (!partner) return []
    return data.important_dates
      .filter((d) => d.partner_id === partner.id)
      .map((d) => {
        const occ = nextOccurrence(d.date, today)
        return { date: d, occ, days: daysUntil(occ, today) }
      })
      .filter((x) => x.days >= 0 && x.days <= 60)
      .sort((a, b) => a.days - b.days)
  }, [partner, data.important_dates, today])

  const nearDate = useMemo(
    () => (partner ? isDateNear(data.important_dates.filter((d) => d.partner_id === partner.id), today, 14) : null),
    [partner, data.important_dates, today],
  )

  const wishlistForPartner = useMemo(
    () => (partner ? topWishlist(data.wishlist_items.filter((w) => w.partner_id === partner.id), 3) : []),
    [partner, data.wishlist_items],
  )

  if (!partner && selection === 'all' && activePartners.length > 1) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="font-display text-3xl leading-tight text-ink">Oggi</h1>
          <p className="text-sm text-muted">{formatLongToday(today)}</p>
        </header>

        {pendingCountAll > 0 && (
          <Link
            to="/novita"
            className="block rounded-2xl border border-accent-soft bg-accent-soft px-4 py-3 text-accent"
          >
            {pendingCountAll} novità da vedere
          </Link>
        )}

        <QuickAdd partner={null} />

        <Card>
          <h2 className="font-display text-xl text-ink">Prossime date</h2>
          {nextGlobalDates.length === 0 ? (
            <EmptyState title="Nessuna data in arrivo" />
          ) : (
            <div className="mt-3 space-y-2">
              {nextGlobalDates.map((item) => (
                <div key={item.date.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-ink">{item.partner?.name}</p>
                    <p className="text-muted">{item.date.label}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-ink">{formatDay(item.occ)}</p>
                    <p className="text-muted">{formatRelativeDays(item.days)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {partnerCards.map(({ partner: p, lastFlower, lastNight, wishCount, upcoming }) => {
          const lastFlowerDays = lastFlower ? daysSince(lastFlower.sent_on, today) : null
          const lastNightDays = lastNight ? daysSince(lastNight.happened_on, today) : null
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => navigate(`/p/${p.id}`)}
              className="block w-full rounded-2xl border border-line bg-card p-4 text-left"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-ink">{p.name}</h2>
                {upcoming && <span className="text-sm text-muted">{formatRelativeDays(upcoming.days)}</span>}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-muted">Ultimi fiori</p>
                  <p className="font-medium text-ink">{lastFlowerDays === null ? 'Mai' : formatPastDays(lastFlowerDays)}</p>
                </div>
                <div>
                  <p className="text-muted">Ultima uscita</p>
                  <p className="font-medium text-ink">
                    {lastNight ? lastNight.title : 'Nessuna uscita'}
                    {lastNightDays !== null ? ` · ${formatPastDays(lastNightDays)}` : ''}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-sm text-muted">{wishCount} regali da comprare</p>
            </button>
          )
        })}

        <Card>
          <h2 className="font-display text-xl text-ink">Promemoria</h2>
          {overviewReminders.length === 0 ? (
            <EmptyState title="Tutto in ordine" />
          ) : (
            <div className="mt-3 space-y-2">
              {overviewReminders.map((r) => (
                <Link
                  key={r.id}
                  to="/promemoria"
                  className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-line/40"
                >
                  {r.kind === 'date' ? (
                    <HeartIcon className="h-5 w-5 text-accent" />
                  ) : r.kind === 'flowers' ? (
                    <FlowerIcon className="h-5 w-5 text-accent" />
                  ) : (
                    <MapPinIcon className="h-5 w-5 text-accent" />
                  )}
                  <div className="flex-1 text-sm">
                    <p className="font-medium text-ink">{r.title}</p>
                    <p className="text-muted">
                      {partnersById.get(r.partnerId)?.name ?? 'Partner'} · {formatRelativeDays(r.daysLeft)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    )
  }

  // Per partner view (selection is a partner id)
  if (!partner || !partnerData) return null

  return (
    <div className="space-y-6">
      {activePartners.length >= 2 ? (
        <Link
          to="/"
          className="flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          <ChevronLeftIcon className="h-5 w-5" />
          Panoramica
        </Link>
      ) : null}
      <header>
        <h1 className="font-display text-3xl leading-tight text-ink">Oggi</h1>
        <p className="text-sm text-muted">{formatLongToday(today)}</p>
      </header>

      {pendingCountAll > 0 && (
        <Link
          to="/novita"
          className="block rounded-2xl border border-accent-soft bg-accent-soft px-4 py-3 text-accent"
        >
          {pendingCountAll} novità da vedere
        </Link>
      )}

      <QuickAdd partner={partner} />

      {nearDate && (
        <div className="rounded-2xl bg-accent-soft p-4 text-accent">
          <p className="text-sm font-medium">
            {nearDate.label} di {partner.name} è {formatRelativeDays(daysUntil(nextOccurrence(nearDate.date, today), today))} — ecco le idee regalo
          </p>
        </div>
      )}

      <Card>
        <h2 className="font-display text-xl text-ink">{nearDate ? 'Idee regalo' : 'In lista'}</h2>
        {wishlistForPartner.length === 0 ? (
          <EmptyState title="Nessun regalo da comprare" />
        ) : (
          <div className="mt-3 space-y-3">
            {wishlistForPartner.map((item) => (
              <div key={item.id} className="rounded-xl border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{item.title}</p>
                    {item.note && <p className="text-sm text-muted">{item.note}</p>}
                  </div>
                  {typeof item.price === 'number' && (
                    <span className="text-sm font-medium text-ink">
                      {item.price.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}
                    </span>
                  )}
                </div>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm font-medium text-accent hover:underline"
                  >
                    Apri link
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="font-display text-xl text-ink">Prossime date</h2>
        {partnerDates.length === 0 ? (
          <EmptyState title="Nessuna data in arrivo" />
        ) : (
          <div className="mt-3 space-y-2">
            {partnerDates.map((item) => {
              const kind = kindLabel(item.date.kind)
              return (
                <div key={item.date.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-ink">{item.date.label}</p>
                    <p className="text-muted">{item.date.label === kind ? partner.name : kind}</p>
                  </div>
                  <div className="text-right">
                    <p>{formatDay(item.occ)}</p>
                    <p className="text-muted">{formatRelativeDays(item.days)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-muted">Ultimi fiori</p>
          <p className="mt-1 text-2xl font-display text-ink">
            {partnerData.lastFlower
              ? formatPastDays(daysSince(partnerData.lastFlower.sent_on, today))
              : 'Mai'}
          </p>
          <Button
            variant="soft"
            size="sm"
            className="mt-3 w-full"
            onClick={() => void logFlowers(add, partner.id)}
          >
            Fatto oggi
          </Button>
        </Card>
        <Card>
          <p className="text-muted">Ultima uscita</p>
          <p className="mt-1 text-lg font-display text-ink">
            {partnerData.lastNight ? partnerData.lastNight.title : 'Nessuna uscita'}
          </p>
          {partnerData.lastNight && (
            <p className="text-sm text-muted">
              {formatPastDays(daysSince(partnerData.lastNight.happened_on, today))}
            </p>
          )}
        </Card>
      </div>

      <Link to="/scusa" className="block">
        <Button variant="ghost" className="w-full">
          Mi serve fare pace
        </Button>
      </Link>
    </div>
  )
}

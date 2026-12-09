import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ImportantDate, Partner } from '../types'
import { useData, usePartnerData } from '../state/data'
import { Badge, Button, Card, Sheet } from '../ui'
import { PencilIcon, PlusIcon } from '../icons'
import {
  daysUntil,
  formatDay,
  formatRelativeDays,
  nextOccurrence,
  parseISO,
  todayISO,
} from '../lib/dates'
import { ConfirmButton } from '../components/ConfirmButton'
import { ImportantDateForm } from '../components/ImportantDateForm'
import { PreferencesForm } from '../components/PreferencesForm'
import { kindLabel } from '../lib/labels'

const LINKS = [
  { to: '/novita', label: 'Novità' },
  { to: '/promemoria', label: 'Promemoria' },
  { to: '/importa', label: 'Importa chat' },
  { to: '/collega', label: 'Collega Telegram / WhatsApp' },
  { to: '/collega', label: 'Collega Telegram / WhatsApp' },
  { to: '/scusa', label: 'Fare pace' },
  { to: '/persone', label: 'Persone' },
]

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className={`mt-0.5 whitespace-pre-wrap text-sm ${value ? 'text-ink' : 'text-muted'}`}>
        {value || 'Non indicato'}
      </dd>
    </div>
  )
}

export default function ProfilePage({ partner }: { partner: Partner }) {
  const { importantDates } = usePartnerData(partner.id)
  const { data, del } = useData()
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [editingDate, setEditingDate] = useState<ImportantDate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const today = todayISO()
  const partnerLinks = data.chat_links.filter((link) => link.partner_id === partner.id)
  const partnerLinks = data.chat_links.filter((link) => link.partner_id === partner.id)

  const rows = useMemo(() => {
    return importantDates
      .map((date) => {
        const next = nextOccurrence(date.date, today)
        const originalYear = parseISO(date.date).getFullYear()
        const nextYear = parseISO(next).getFullYear()
        const years =
          date.kind === 'anniversary' && originalYear < nextYear ? nextYear - originalYear : null
        return { date, next, days: daysUntil(next, today), originalYear, years }
      })
      .sort((a, b) => a.next.localeCompare(b.next))
  }, [importantDates, today])

  const hasBirthday = importantDates.some((date) => date.kind === 'birthday')

  const openNewDate = () => {
    setEditingDate(null)
    setDateOpen(true)
  }

  const openEditDate = (date: ImportantDate) => {
    setEditingDate(date)
    setDateOpen(true)
  }

  const removeDate = async (id: string) => {
    setError(null)
    try {
      await del('important_dates', id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a eliminare la data.')
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-3xl leading-tight text-ink">{partner.name}</h1>
        <p className="text-sm text-muted">Profilo e date importanti</p>
      </header>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-ink">Preferenze</h2>
          <Button variant="soft" size="sm" className="min-h-11" onClick={() => setPrefsOpen(true)}>
            <PencilIcon className="h-4 w-4" /> Modifica
          </Button>
        </div>
        <dl className="space-y-3">
          <InfoRow label="Piatto preferito" value={partner.favorite_dish} />
          <InfoRow label="Fiori preferiti" value={partner.favorite_flowers} />
          <InfoRow label="Note" value={partner.notes} />
        </dl>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-ink">Date importanti</h2>
          <Button size="sm" className="min-h-11" onClick={openNewDate}>
            <PlusIcon className="h-4 w-4" /> Aggiungi
          </Button>
        </div>

        {!hasBirthday ? (
          <p className="rounded-xl bg-accent-soft px-3 py-2 text-xs text-accent">
            Aggiungi il compleanno di {partner.name}: serve ai promemoria dei fiori.
          </p>
        ) : null}

        {rows.length === 0 ? (
          <p className="text-sm text-muted">Nessuna data salvata.</p>
        ) : (
          <div className="space-y-3">
            {rows.map(({ date, days, originalYear, years }) => (
              <div key={date.id} className="rounded-xl border border-line p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted">
                      {kindLabel(date.kind)}
                    </p>
                    <p className="mt-0.5 text-base font-medium text-ink">{date.label}</p>
                    <p className="text-xs text-muted">
                      {formatDay(date.date)} {originalYear}
                      {years ? ` · ${years} anni` : ''}
                    </p>
                  </div>
                  <Badge tone={days <= 14 ? 'accent' : 'neutral'}>{formatRelativeDays(days)}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    onClick={() => openEditDate(date)}
                  >
                    <PencilIcon className="h-4 w-4" /> Modifica
                  </Button>
                  <ConfirmButton onConfirm={() => removeDate(date.id)}>Elimina</ConfirmButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-ink">Fonti collegate</h2>
        </div>

        {partnerLinks.length === 0 ? (
          <p className="text-sm text-muted">Nessuna fonte collegata.</p>
        ) : (
          <div className="space-y-2">
            {partnerLinks.map((link) => (
              <Link
                key={link.id}
                to="/collega"
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-card px-3 text-sm text-ink hover:bg-line/30"
              >
                <span className="font-medium">
                  {link.source === 'telegram' ? 'Telegram' : 'WhatsApp'}
                </span>
                <span className="truncate text-muted">{link.chat_label ?? 'Chat'}</span>
                <span className="whitespace-nowrap text-muted">
                  {link.last_run_at ? new Date(link.last_run_at).toLocaleDateString() : 'Mai aggiornata'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-ink">Fonti collegate</h2>
        </div>

        {partnerLinks.length === 0 ? (
          <p className="text-sm text-muted">Nessuna fonte collegata.</p>
        ) : (
          <div className="space-y-2">
            {partnerLinks.map((link) => (
              <Link
                key={link.id}
                to="/collega"
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-card px-3 text-sm text-ink hover:bg-line/30"
              >
                <span className="font-medium">
                  {link.source === 'telegram' ? 'Telegram' : 'WhatsApp'}
                </span>
                <span className="truncate text-muted">{link.chat_label ?? 'Chat'}</span>
                <span className="whitespace-nowrap text-muted">
                  {link.last_run_at ? new Date(link.last_run_at).toLocaleDateString() : 'Mai aggiornata'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <section className="space-y-3">
        <h2 className="font-display text-xl text-ink">Collegamenti</h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex min-h-12 items-center justify-between border-b border-line px-4 py-3 text-sm font-medium text-ink last:border-b-0 hover:bg-line/30"
            >
              <span>{link.label}</span>
              <span className="text-muted">›</span>
            </Link>
          ))}
        </div>
      </section>

      <Sheet open={prefsOpen} onClose={() => setPrefsOpen(false)} title="Preferenze">
        <PreferencesForm
          key={partner.id}
          partner={partner}
          onSaved={() => setPrefsOpen(false)}
        />
      </Sheet>

      <Sheet
        open={dateOpen}
        onClose={() => setDateOpen(false)}
        title={editingDate ? 'Modifica data' : 'Nuova data'}
      >
        <ImportantDateForm
          key={editingDate?.id ?? 'new'}
          partnerId={partner.id}
          date={editingDate}
          onSaved={() => setDateOpen(false)}
        />
      </Sheet>
    </div>
  )
}

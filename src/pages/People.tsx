import { useMemo, useState, type CSSProperties } from 'react'
import type { Partner, Person } from '../types'
import { useData, usePartnerData } from '../state/data'
import { Badge, Button, Card, EmptyState, SectionTitle, Sheet } from '../ui'
import { PlusIcon } from '../icons'
import { ConfirmButton } from '../components/ConfirmButton'
import { PersonForm } from '../components/PersonForm'
import { daysUntil, formatRelativeDays, nextOccurrence, parseISO, todayISO } from '../lib/dates'

const CLAMP_STYLE: CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
}

function formatBirthday(iso: string): string {
  return parseISO(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
}

function firstLine(notes?: string | null): string {
  return notes?.trim().split('\n')[0]?.trim() ?? ''
}

interface NearEvent {
  label: string
  days: number
}

function PersonCard({
  person,
  today,
  onEdit,
  onDelete,
}: {
  person: Person
  today: string
  onEdit: (person: Person) => void
  onDelete: (id: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const notes = person.notes?.trim() ?? ''
  const birthdayDays = person.birthday ? daysUntil(nextOccurrence(person.birthday, today), today) : null

  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-ink">{person.name}</p>
        {person.relation ? <Badge tone="accent">{person.relation}</Badge> : null}
        {person.birthday ? (
          birthdayDays !== null && birthdayDays <= 30 ? (
            <Badge tone="ok">Compleanno {formatRelativeDays(birthdayDays)}</Badge>
          ) : (
            <span className="text-xs text-muted">
              Compleanno {formatBirthday(person.birthday)}
            </span>
          )
        ) : null}
      </div>
      {notes ? (
        <button
          type="button"
          className="block w-full text-left"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <span className="block text-sm text-muted" style={expanded ? undefined : CLAMP_STYLE}>
            {notes}
          </span>
        </button>
      ) : null}
      <div className="flex flex-wrap justify-end gap-1">
        <Button variant="ghost" size="sm" className="min-h-11" onClick={() => onEdit(person)}>
          Modifica
        </Button>
        <ConfirmButton onConfirm={() => onDelete(person.id)}>Elimina</ConfirmButton>
      </div>
    </Card>
  )
}

function RecapCard({ event, people }: { event: NearEvent | null; people: Person[] }) {
  const [manualOpen, setManualOpen] = useState(false)
  const open = event !== null || manualOpen

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-xl leading-tight text-ink">
          {event ? `Prima di ${event.label} — ${formatRelativeDays(event.days)}` : 'Ripasso rapido'}
        </p>
        {event ? null : (
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11 shrink-0"
            onClick={() => setManualOpen((v) => !v)}
            aria-expanded={open}
          >
            {manualOpen ? 'Chiudi' : 'Apri'}
          </Button>
        )}
      </div>
      {open ? (
        people.length === 0 ? (
          <p className="text-sm text-muted">Nessuna persona annotata per ora.</p>
        ) : (
          <ul className="space-y-2">
            {people.map((person) => (
              <li key={person.id} className="text-sm">
                <span className="font-medium text-ink">{person.name}</span>
                {person.relation ? <span className="text-muted"> · {person.relation}</span> : null}
                {firstLine(person.notes) ? (
                  <span className="block truncate text-muted">{firstLine(person.notes)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  )
}

export default function PeoplePage({ partner }: { partner: Partner }) {
  const { people: rawPeople, importantDates } = usePartnerData(partner.id)
  const { del } = useData()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [error, setError] = useState<string | null>(null)
  const today = todayISO()

  const people = useMemo(
    () => [...rawPeople].sort((a, b) => a.name.localeCompare(b.name, 'it')),
    [rawPeople],
  )

  const nearEvent = useMemo<NearEvent | null>(() => {
    let best: NearEvent | null = null
    for (const date of importantDates) {
      const days = daysUntil(nextOccurrence(date.date, today), today)
      if (!best || days < best.days) best = { label: date.label, days }
    }
    return best && best.days <= 30 ? best : null
  }, [importantDates, today])

  function openNew() {
    setEditing(null)
    setSheetOpen(true)
  }

  function openEdit(person: Person) {
    setEditing(person)
    setSheetOpen(true)
  }

  async function deletePerson(id: string) {
    setError(null)
    try {
      await del('people', id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a eliminare la persona.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <SectionTitle
          action={
            <Button size="sm" className="min-h-11" onClick={openNew}>
              <PlusIcon className="h-4 w-4" />
              Aggiungi
            </Button>
          }
        >
          Persone
        </SectionTitle>
        <p className="text-sm text-muted">Amici e famiglia di {partner.name}</p>
      </div>

      <RecapCard event={nearEvent} people={people} />

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {people.length === 0 ? (
        <EmptyState
          title="Nessuno per ora"
          hint="Annota chi è importante per lei e cosa ti serve ricordare."
          action={
            <Button onClick={openNew}>
              <PlusIcon className="h-4 w-4" />
              Aggiungi
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2">
          {people.map((person) => (
            <li key={person.id}>
              <PersonCard
                person={person}
                today={today}
                onEdit={openEdit}
                onDelete={deletePerson}
              />
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Modifica persona' : 'Nuova persona'}
      >
        <PersonForm
          key={editing?.id ?? 'new'}
          partnerId={partner.id}
          person={editing}
          onSaved={() => setSheetOpen(false)}
        />
      </Sheet>
    </div>
  )
}

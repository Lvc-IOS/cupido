import { useMemo, useState } from 'react'
import type { Partner, Place } from '../types'
import { useData, usePartnerData } from '../state/data'
import { Badge, Button, Card, EmptyState, SectionTitle, Sheet } from '../ui'
import { ChevronDownIcon, PlusIcon, SparklesIcon } from '../icons'
import { daysUntil, formatRelativeDays, parseISO, todayISO } from '../lib/dates'
import { pickDateNight } from '../lib/suggest'
import { LinkChip, PlaceRow } from '../components/PlaceRow'
import { PlaceForm } from '../components/PlaceForm'
import { OutingForm } from '../components/OutingForm'
import { ConfirmButton } from '../components/ConfirmButton'

function formatDay(iso: string): string {
  return parseISO(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
}

export default function OutingsPage({ partner }: { partner: Partner }) {
  const { places, dateNights } = usePartnerData(partner.id)
  const { add, edit, del } = useData()
  const today = todayISO()

  const unvisited = useMemo(() => places.filter((p) => !p.visited_at), [places])
  const visited = useMemo(() => places.filter((p) => p.visited_at), [places])

  // Teniamo l'idea scelta per id: resta stabile tra i render e cambia solo se
  // i luoghi cambiano o se l'utente chiede un'altra idea.
  const [ideaId, setIdeaId] = useState<string | null>(null)
  const idea = useMemo(
    () => unvisited.find((p) => p.id === ideaId) ?? pickDateNight(unvisited),
    [unvisited, ideaId],
  )

  const [placeSheetOpen, setPlaceSheetOpen] = useState(false)
  const [editingPlace, setEditingPlace] = useState<Place | null>(null)
  const [outingSheetOpen, setOutingSheetOpen] = useState(false)
  const [showVisited, setShowVisited] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recentNights = useMemo(
    () =>
      [...dateNights]
        .sort(
          (a, b) =>
            b.happened_on.localeCompare(a.happened_on) ||
            b.created_at.localeCompare(a.created_at),
        )
        .slice(0, 5),
    [dateNights],
  )

  function anotherIdea() {
    const others = unvisited.filter((p) => p.id !== idea?.id)
    if (others.length === 0) return
    setIdeaId(others[Math.floor(Math.random() * others.length)].id)
  }

  async function run(action: () => Promise<void>, message: string) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : message)
    }
  }

  async function markDone(place: Place) {
    if (busyId) return
    setBusyId(place.id)
    setError(null)
    try {
      await add('date_nights', {
        partner_id: partner.id,
        place_id: place.id,
        title: place.name,
        happened_on: today,
        notes: null,
      })
      await edit('places', place.id, { visited_at: today })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Non sono riuscito a segnare l'uscita.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <SectionTitle>Uscite</SectionTitle>
        <p className="text-sm text-muted">Con {partner.name}</p>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-xl leading-tight text-ink">
            L'uscita della settimana
          </p>
          <SparklesIcon className="h-5 w-5 shrink-0 text-accent" />
        </div>
        {idea ? (
          <>
            <div className="space-y-1">
              <p className="font-medium text-ink">{idea.name}</p>
              {idea.note ? <p className="text-sm text-muted">{idea.note}</p> : null}
              {idea.url ? <LinkChip url={idea.url} /> : null}
            </div>
            <p className="text-xs text-muted">Prenota tu: qui scegliamo solo dove andare.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void markDone(idea)} disabled={busyId !== null}>
                {busyId === idea.id ? 'Segno…' : 'Fatta'}
              </Button>
              {unvisited.length > 1 ? (
                <Button variant="soft" onClick={anotherIdea} disabled={busyId !== null}>
                  Un'altra idea
                </Button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">
            Nessun luogo da provare: aggiungine uno qui sotto e ti proponiamo dove andare.
          </p>
        )}
      </Card>

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium text-ink">Segna un'uscita</p>
          <p className="text-sm text-muted">Già stata, ma non era in lista.</p>
        </div>
        <Button
          variant="soft"
          className="min-h-11 shrink-0"
          onClick={() => setOutingSheetOpen(true)}
        >
          Segna
        </Button>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-ink">Luoghi da provare</h2>
          <Button
            size="sm"
            className="min-h-11"
            onClick={() => {
              setEditingPlace(null)
              setPlaceSheetOpen(true)
            }}
          >
            <PlusIcon className="h-4 w-4" />
            Aggiungi
          </Button>
        </div>
        {unvisited.length === 0 ? (
          <EmptyState
            title="Nessun luogo"
            hint="Aggiungi un posto che vorresti provare con lei."
          />
        ) : (
          <ul className="space-y-2">
            {unvisited.map((place) => (
              <li key={place.id}>
                <PlaceRow
                  place={place}
                  busy={busyId === place.id}
                  onEdit={(p) => {
                    setEditingPlace(p)
                    setPlaceSheetOpen(true)
                  }}
                  onDelete={(id) => void run(() => del('places', id), 'Non riesco a eliminare il luogo.')}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {visited.length > 0 ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowVisited((v) => !v)}
            aria-expanded={showVisited}
            className="flex min-h-11 w-full items-center gap-2 text-left"
          >
            <span className="font-display text-2xl text-ink">Già visti</span>
            <Badge>{visited.length}</Badge>
            <ChevronDownIcon
              className={`ml-auto h-5 w-5 text-muted transition-transform ${
                showVisited ? 'rotate-180' : ''
              }`}
            />
          </button>
          {showVisited ? (
            <ul className="space-y-2">
              {visited.map((place) => (
                <li key={place.id}>
                  <PlaceRow
                    place={place}
                    visited
                    onEdit={(p) => {
                      setEditingPlace(p)
                      setPlaceSheetOpen(true)
                    }}
                    onDelete={(id) =>
                      void run(() => del('places', id), 'Non riesco a eliminare il luogo.')
                    }
                    onRestore={(p) =>
                      void run(
                        async () => {
                          await edit('places', p.id, { visited_at: null })
                        },
                        'Non riesco a rimettere in lista il luogo.',
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3">
        <h2 className="font-display text-2xl text-ink">Ultime uscite</h2>
        {recentNights.length === 0 ? (
          <p className="text-sm text-muted">Ancora nessuna uscita segnata.</p>
        ) : (
          <ul className="space-y-2">
            {recentNights.map((night) => (
              <li key={night.id}>
                <Card className="space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{night.title}</p>
                      <p className="text-xs text-muted">
                        {formatDay(night.happened_on)} ·{' '}
                        {formatRelativeDays(daysUntil(night.happened_on, today))}
                      </p>
                      {night.notes ? (
                        <p className="mt-1 text-sm text-muted">{night.notes}</p>
                      ) : null}
                    </div>
                    <ConfirmButton
                      onConfirm={() =>
                        run(() => del('date_nights', night.id), "Non riesco a eliminare l'uscita.")
                      }
                    >
                      Elimina
                    </ConfirmButton>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet
        open={placeSheetOpen}
        onClose={() => setPlaceSheetOpen(false)}
        title={editingPlace ? 'Modifica luogo' : 'Nuovo luogo'}
      >
        <PlaceForm
          key={editingPlace?.id ?? 'new'}
          partnerId={partner.id}
          place={editingPlace}
          onSaved={() => setPlaceSheetOpen(false)}
        />
      </Sheet>

      <Sheet
        open={outingSheetOpen}
        onClose={() => setOutingSheetOpen(false)}
        title="Segna un'uscita"
      >
        <OutingForm partnerId={partner.id} onSaved={() => setOutingSheetOpen(false)} />
      </Sheet>
    </div>
  )
}

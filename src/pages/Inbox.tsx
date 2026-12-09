import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { InboxCard } from '../components/InboxCard'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Card } from '../ui'
import { ConfirmButton } from '../components/ConfirmButton'
import { QuickAdd } from '../components/QuickAdd'
import { ChevronLeftIcon } from '../icons'
import {
  acceptItem,
  dismissItem,
  ctxFor,
  type Appliers,
} from '../lib/inboxActions'
import type { InboxItem } from '../types'

export default function InboxPage() {
  const { data, add, edit } = useData()
  const { selection, activePartners, select } = usePartner()
  const navigate = useNavigate()

  const activeIds = useMemo(
    () => new Set(activePartners.map((p) => p.id)),
    [activePartners],
  )
  const sortedItems = useMemo(() => {
    return data.suggestions
      .filter((s) => s.status === 'pending' && activeIds.has(s.partner_id))
      .filter((s) => selection === 'all' || s.partner_id === selection)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [data.suggestions, activeIds, selection])

  const selectedPartner =
    selection !== 'all'
      ? activePartners.find((p) => p.id === selection) ?? null
      : null

  const partnerName = selectedPartner?.name

  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set())
  const [errorMap, setErrorMap] = useState<Record<string, string>>({})
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set())

  const visible = sortedItems.filter((item) => !hiddenIds.has(item.id))

  const appliers: Appliers = { add, edit }

  async function handleAccept(item: InboxItem) {
    setBusyIds((prev) => new Set(prev).add(item.id))
    setErrorMap((prev) => {
      const next = { ...prev }
      delete next[item.id]
      return next
    })
    setHiddenIds((prev) => {
      const next = new Set(prev)
      next.add(item.id)
      return next
    })
    try {
      const ctx = ctxFor(data, item.partner_id)
      await acceptItem(item, ctx, appliers)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Non sono riuscito a completare l\'azione'
      setErrorMap((prev) => ({ ...prev, [item.id]: message }))
      setHiddenIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    }
  }

  async function handleDismiss(item: InboxItem) {
    setBusyIds((prev) => new Set(prev).add(item.id))
    setErrorMap((prev) => {
      const next = { ...prev }
      delete next[item.id]
      return next
    })
    setHiddenIds((prev) => {
      const next = new Set(prev)
      next.add(item.id)
      return next
    })
    try {
      await dismissItem(item, { edit })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Non sono riuscito a scartare il suggerimento'
      setErrorMap((prev) => ({ ...prev, [item.id]: message }))
      setHiddenIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id)
        return next
      })
    }
  }

  async function handleAcceptAll() {
    for (const item of visible) {
      await handleAccept(item)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6 pb-28">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-ink">Novità</h1>
          <p className="text-sm text-muted">
            Cose che ho capito dai messaggi: conferma solo quelle giuste
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (window.history.length > 1) navigate(-1)
            else navigate('/')
          }}
        >
          <ChevronLeftIcon className="h-4 w-4" />
          Indietro
        </Button>
      </div>

      {selection !== 'all' && partnerName ? (
        <div className="flex items-center gap-2">
          <Button variant="soft" size="sm" onClick={() => select(selection!)}>
            Solo {partnerName}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => select('all')}>
            Tutte
          </Button>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <ConfirmButton onConfirm={handleAcceptAll}>
          Accetta tutto ({visible.length})
        </ConfirmButton>
        {busyIds.size > 0 && <p className="text-xs text-muted">Salvataggio in corso…</p>}
      </div>

      <QuickAdd partner={selectedPartner} />

      {Object.entries(errorMap).map(([id, message]) => {
        const item = sortedItems.find((it) => it.id === id)
        if (!item) return null
        return (
          <Card key={id} className="flex items-center justify-between gap-3 bg-red-500/10 p-3">
            <p className="text-sm text-red-600">{message}</p>
            <Button variant="ghost" size="sm" onClick={() => void handleAccept(item)}>
              Riprova
            </Button>
          </Card>
        )
      })}

      {visible.length === 0 ? (
        <Card className="text-center">
          <p className="font-display text-xl text-ink">Tutto in ordine — nessuna novità</p>
          <p className="mt-2 text-sm text-muted">
            Importa una chat per vedere i suggerimenti, oppure usa il campo di aggiunta rapida.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={() => navigate('/importa')}>Importa una chat</Button>
            <Button variant="ghost" onClick={() => navigate('/')}>
              Vai alla home
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <InboxCard
              key={item.id}
              item={item}
              showPartner={selection === 'all'}
              partnerName={
                selection === 'all'
                  ? activePartners.find((p) => p.id === item.partner_id)?.name
                  : undefined
              }
              onAccept={() => void handleAccept(item)}
              onDismiss={() => void handleDismiss(item)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

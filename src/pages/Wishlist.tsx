import { useMemo, useState } from 'react'
import type { Partner, WishlistItem } from '../types'
import { useData, usePartnerData } from '../state/data'
import { Badge, Button, Card, EmptyState, SectionTitle, Sheet } from '../ui'
import { ChevronDownIcon, PencilIcon, PlusIcon } from '../icons'
import { daysUntil, formatRelativeDays, nextOccurrence, todayISO } from '../lib/dates'
import { isDateNear } from '../lib/suggest'
import { hostnameOf } from '../lib/url'
import { ConfirmButton } from '../components/ConfirmButton'
import { WishlistItemForm } from '../components/WishlistItemForm'

const priceFmt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })

function byNewest(a: WishlistItem, b: WishlistItem): number {
  return b.created_at.localeCompare(a.created_at)
}

export default function WishlistPage({ partner }: { partner: Partner }) {
  const { wishlistItems, importantDates } = usePartnerData(partner.id)
  const { edit, del } = useData()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<WishlistItem | null>(null)
  const [showPurchased, setShowPurchased] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const today = todayISO()

  const { unpurchased, purchased, total } = useMemo(() => {
    const open = wishlistItems
      .filter((item) => !item.purchased)
      .sort((a, b) => {
        const starDiff = (b.starred ? 1 : 0) - (a.starred ? 1 : 0)
        return starDiff !== 0 ? starDiff : byNewest(a, b)
      })
    const taken = wishlistItems.filter((item) => item.purchased).sort(byNewest)
    return {
      unpurchased: open,
      purchased: taken,
      total: open.reduce((sum, item) => sum + (item.price ?? 0), 0),
    }
  }, [wishlistItems])

  const nearest = useMemo(() => {
    return (
      importantDates
        .map((date) => ({ date, days: daysUntil(nextOccurrence(date.date, today), today) }))
        .filter((entry) => entry.days <= 14)
        .sort((a, b) => a.days - b.days)[0] ?? null
    )
  }, [importantDates, today])

  const openNew = () => {
    setEditing(null)
    setSheetOpen(true)
  }

  const openEdit = (item: WishlistItem) => {
    setEditing(item)
    setSheetOpen(true)
  }

  const patchItem = async (
    item: WishlistItem,
    patch: { starred?: boolean; purchased?: boolean },
  ) => {
    setError(null)
    try {
      await edit('wishlist_items', item.id, patch)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito ad aggiornare il desiderio.')
    }
  }

  const removeItem = async (item: WishlistItem) => {
    setError(null)
    try {
      await del('wishlist_items', item.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a eliminare il desiderio.')
    }
  }

  const renderItem = (item: WishlistItem) => (
    <Card key={item.id} className="space-y-3">
      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-pressed={item.starred}
          aria-label={item.starred ? 'Togli da in evidenza' : 'Metti in evidenza'}
          onClick={() => void patchItem(item, { starred: !item.starred })}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl leading-none transition-colors ${
            item.starred
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-line bg-card text-muted hover:text-accent'
          }`}
        >
          {item.starred ? '★' : '☆'}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={`text-base font-medium ${
              item.purchased ? 'text-muted line-through' : 'text-ink'
            }`}
          >
            {item.title}
          </p>
          {item.note ? (
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{item.note}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {item.price != null ? <Badge tone="neutral">{priceFmt.format(item.price)}</Badge> : null}
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-line/40 px-3 text-xs font-medium text-ink underline-offset-4 hover:underline"
              >
                {hostnameOf(item.url)}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={item.purchased ? 'soft' : 'ghost'}
          size="sm"
          className="min-h-11"
          onClick={() => void patchItem(item, { purchased: !item.purchased })}
        >
          {item.purchased ? 'Da prendere' : 'Preso'}
        </Button>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={() => openEdit(item)}>
          <PencilIcon className="h-4 w-4" /> Modifica
        </Button>
        <ConfirmButton onConfirm={() => removeItem(item)}>Elimina</ConfirmButton>
      </div>
    </Card>
  )

  return (
    <div className="space-y-5">
      <div>
        <SectionTitle
          action={
            <Button className="min-h-11" onClick={openNew}>
              <PlusIcon className="h-4 w-4" /> Aggiungi
            </Button>
          }
        >
          Lista desideri
        </SectionTitle>
        <p className="mt-1 text-sm text-muted">Di {partner.name}</p>
        <p className="mt-1 text-xs text-muted">
          {unpurchased.length} {unpurchased.length === 1 ? 'desiderio' : 'desideri'} ·{' '}
          {priceFmt.format(total)}
        </p>
      </div>

      <p className="text-xs text-muted">
        Le voci con la stella sono quelle in evidenza nella schermata Oggi.
      </p>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {isDateNear(importantDates, today, 14) && nearest ? (
        <div className="rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent">
          Si avvicina: {nearest.date.label} {formatRelativeDays(nearest.days)}
        </div>
      ) : null}

      {wishlistItems.length === 0 ? (
        <EmptyState
          title="Ancora nessun desiderio"
          hint="Quando lei dice «mi piacerebbe…», scrivilo qui."
          action={<Button onClick={openNew}>Aggiungi il primo</Button>}
        />
      ) : (
        <div className="space-y-3">
          {unpurchased.length === 0 ? (
            <p className="text-sm text-muted">Nessun desiderio ancora da prendere.</p>
          ) : (
            unpurchased.map(renderItem)
          )}

          {purchased.length > 0 ? (
            <section className="space-y-3">
              <button
                type="button"
                onClick={() => setShowPurchased((value) => !value)}
                className="flex min-h-11 w-full items-center justify-between rounded-xl bg-line/30 px-3 text-sm font-medium text-muted"
              >
                <span>Già presi ({purchased.length})</span>
                <ChevronDownIcon
                  className={`h-4 w-4 transition-transform ${showPurchased ? 'rotate-180' : ''}`}
                />
              </button>
              {showPurchased ? purchased.map(renderItem) : null}
            </section>
          ) : null}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Modifica desiderio' : 'Nuovo desiderio'}
      >
        <WishlistItemForm
          key={editing?.id ?? 'new'}
          partnerId={partner.id}
          item={editing}
          onSaved={() => setSheetOpen(false)}
        />
      </Sheet>
    </div>
  )
}

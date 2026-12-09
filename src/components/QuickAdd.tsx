import { useState } from 'react'
import type { Partner, TableName } from '../types'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Card } from '../ui'
import { quickParseSmart } from '../lib/quickAdd'
import { planApply } from '../lib/applyAnalysis'
import { ctxFor } from '../lib/inboxActions'
import { todayISO } from '../lib/dates'
import type { Analysis } from '../lib/analysis'

interface QuickAddProps {
  partner: Partner | null
}

function findFirstKind(a: Analysis): string | null {
  if (a.wishlist.length) return 'wish'
  if (a.preferences.length) return 'preference'
  if (a.dates.length) return 'date'
  if (a.people.length) return 'person'
  if (a.places.length) return 'place'
  return null
}

function kindLabel(kind: string): string {
  if (kind === 'wish') return 'Desiderio'
  if (kind === 'preference') return 'Preferenza'
  if (kind === 'date') return 'Data'
  if (kind === 'person') return 'Persona'
  if (kind === 'place') return 'Posto'
  return 'Elemento'
}

function previewOf(
  a: Analysis,
): { kind: string; label: string; title: string; detail?: string } | null {
  const priorities: Array<'wish' | 'preference' | 'date' | 'person' | 'place'> = [
    'wish',
    'preference',
    'date',
    'person',
    'place',
  ]

  for (const kind of priorities) {
    let items: any[]
    if (kind === 'wish') items = a.wishlist
    else if (kind === 'preference') items = a.preferences
    else if (kind === 'date') items = a.dates
    else if (kind === 'person') items = a.people
    else items = a.places
    if (items.length === 0) continue
    const item = items[0]
    return {
      kind,
      label: kindLabel(kind),
      title: item.title ?? item.text ?? item.name ?? item.label ?? '',
      detail: item.note ?? item.relation ?? item.evidence ?? '',
    }
  }
  return null
}

export function QuickAdd({ partner }: QuickAddProps) {
  const { data, add, edit, del } = useData()
  const { activePartners } = usePartner()
  const [text, setText] = useState('')
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(partner?.id ?? null)
  const [pendingAnalysis, setPendingAnalysis] = useState<Analysis | null>(null)
  const [showChips, setShowChips] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ undoRows: Array<{ table: TableName; id: string }> } | null>(null)

  const currentPartner =
    selectedPartnerId ? activePartners.find((p) => p.id === selectedPartnerId) ?? null : null

  const handleSubmit = async () => {
    const value = text.trim()
    if (!value) return

    setSaving(true)
    try {
      const analysis = await quickParseSmart(value, currentPartner?.name ?? '')

      if (!currentPartner) {
        setPendingAnalysis(analysis)
        setShowChips(true)
        return
      }

      setPendingAnalysis(analysis)
      setShowChips(false)
    } finally {
      setSaving(false)
    }
  }

  const persist = async (analysis: Analysis, p: Partner) => {
    const ctx = ctxFor(data, p.id)
    const kind = findFirstKind(analysis)
    if (!kind) return
    const plan = planApply(analysis, ctx, new Set([`${kind}:0`]), todayISO())

    if (plan.partnerPatch) {
      await edit('partners', p.id, plan.partnerPatch)
    }

    const undoRows: Array<{ table: TableName; id: string }> = []

    for (const row of plan.wishlist) {
      const inserted = await add('wishlist_items', row)
      undoRows.push({ table: 'wishlist_items', id: inserted.id })
    }
    for (const row of plan.dates) {
      const inserted = await add('important_dates', row)
      undoRows.push({ table: 'important_dates', id: inserted.id })
    }
    for (const row of plan.people) {
      const inserted = await add('people', row)
      undoRows.push({ table: 'people', id: inserted.id })
    }
    for (const row of plan.places) {
      const inserted = await add('places', row)
      undoRows.push({ table: 'places', id: inserted.id })
    }

    setToast({ undoRows })
    setPendingAnalysis(null)
    setShowChips(false)
    setText('')
  }

  const undo = async () => {
    if (!toast) return
    for (const { table, id } of toast.undoRows) {
      await del(table, id)
    }
    setToast(null)
  }

  const choosePartner = (id: string) => {
    setSelectedPartnerId(id)
    setShowChips(false)
  }

  const placeholder = 'Aggiungi veloce: «vuole le Nike 38»'

  const preview = pendingAnalysis ? previewOf(pendingAnalysis) : null

  return (
    <Card className="space-y-3">
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void handleSubmit()
            }
          }}
          placeholder={placeholder}
          className="min-h-11 flex-1 rounded-xl border border-line bg-card px-3 text-ink placeholder:text-muted"
        />
        <Button type="button" onClick={() => void handleSubmit()} disabled={saving}>
          +
        </Button>
      </div>

      {showChips && activePartners.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {activePartners.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => choosePartner(p.id)}
              className="rounded-full border border-line px-3 py-1 text-sm text-ink hover:bg-line/40"
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {preview && currentPartner && !toast && (
        <div className="rounded-xl border border-line bg-line/20 p-3">
          <p className="text-sm text-muted">
            Ho capito: {preview.label} — {preview.title} ({currentPartner.name})
          </p>
          {preview.detail && text.trim() !== preview.detail && (
            <p className="mt-1 text-xs text-muted">{preview.detail}</p>
          )}
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" onClick={() => void persist(pendingAnalysis!, currentPartner)}>
              Salva
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setPendingAnalysis(null)
                setShowChips(false)
                setText('')
              }}
            >
              Annulla
            </Button>
          </div>
        </div>
      )}

      {toast && (
        <div className="flex items-center justify-between rounded-xl bg-accent-soft p-3 text-accent">
          <span className="text-sm font-medium">Salvato</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => void undo()}>
            Annulla
          </Button>
        </div>
      )}
    </Card>
  )
}

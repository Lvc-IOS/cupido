import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { InboxItem, ImportantDate } from '../types'
import { Badge, Card } from '../ui'
import { kindLabel } from '../lib/labels'
import { formatDay } from '../lib/dates'

interface InboxCardProps {
  item: InboxItem
  partnerName?: string
  showPartner?: boolean
  onAccept?: (item: InboxItem) => void
  onDismiss?: (item: InboxItem) => void
}

function suggestionKindLabel(kind: InboxItem['kind']): string {
  switch (kind) {
    case 'wish':
      return 'Desiderio'
    case 'preference':
      return 'Preferenza'
    case 'date':
      return 'Data'
    case 'person':
      return 'Persona'
    case 'place':
      return 'Posto'
    default:
      return 'Suggerimento'
  }
}

function preferenceLabel(category: string): string {
  switch (category) {
    case 'cibo':
      return 'Piatto preferito'
    case 'fiori':
      return 'Fiori preferiti'
    case 'luoghi':
      return 'Luoghi preferiti'
    case 'hobby':
      return 'Hobby'
    case 'non_gradisce':
      return 'Non gradisce'
    default:
      return category || 'Preferenza'
  }
}

function sourceLabel(source: InboxItem['source']): string {
  switch (source) {
    case 'import':
      return 'da chat importata'
    case 'telegram':
      return 'Telegram'
    case 'whatsapp':
      return 'WhatsApp'
    default:
      return source
  }
}

function titleFor(item: InboxItem): string {
  const p = item.payload ?? {}
  switch (item.kind) {
    case 'preference':
      return `${preferenceLabel(String(p.category ?? ''))}: ${String(p.text ?? '')}`
    case 'wish':
      return String(p.title ?? '')
    case 'date': {
      const rawKind: ImportantDate['kind'] =
        p.kind === 'birthday' || p.kind === 'anniversary' || p.kind === 'custom'
          ? p.kind
          : 'custom'
      const kindText = kindLabel(rawKind)
      const label = String(p.label ?? '')
      if (!label) return kindText
      if (label === kindText) return label
      return `${kindText} · ${label}`
    }
    case 'person':
      return String(p.name ?? '')
    case 'place':
      return String(p.name ?? '')
    default:
      return ''
  }
}

function detailFor(item: InboxItem): string | null {
  const p = item.payload ?? {}
  switch (item.kind) {
    case 'wish':
      return typeof p.note === 'string' ? p.note : null
    case 'date': {
      const date = p.date
      if (!date) return null
      return formatDay(String(date))
    }
    case 'person':
      return typeof p.relation === 'string' ? p.relation : null
    case 'place':
      return typeof p.note === 'string' ? p.note : null
    default:
      return null
  }
}

export function InboxCard({
  item,
  partnerName,
  showPartner = false,
  onAccept,
  onDismiss,
}: InboxCardProps) {
  const [offset, setOffset] = useState(0)
  const [hint, setHint] = useState<'accept' | 'dismiss' | null>(null)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const resetDrag = () => {
    start.current = null
    setDragging(false)
    setOffset(0)
    setHint(null)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as HTMLElement
    if (target.closest('button')) return
    start.current = { x: e.clientX, y: e.clientY }
    setDragging(true)
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start.current || !dragging) return
    const dx = e.clientX - start.current.x
    const dy = e.clientY - start.current.y
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
    if (Math.abs(dy) > Math.abs(dx) * 1.2 && Math.abs(dy) > 10) {
      resetDrag()
      return
    }
    setOffset(dx)
    setHint(dx > 10 ? 'accept' : dx < -10 ? 'dismiss' : null)
    e.preventDefault()
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start.current) return
    const dx = e.clientX - start.current.x
    if (dx > 80) onAccept?.(item)
    else if (dx < -80) onDismiss?.(item)
    resetDrag()
  }

  const onPointerCancel = () => resetDrag()

  return (
    <Card className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-between px-3"
        style={{ opacity: hint ? 1 : 0, transition: 'opacity 150ms' }}
      >
        <span
          className={`rounded-xl px-3 py-1 text-sm font-medium ${
            hint === 'accept' ? 'bg-ok/20 text-ok' : 'bg-transparent'
          }`}
        >
          ✓ Accetta
        </span>
        <span
          className={`rounded-xl px-3 py-1 text-sm font-medium ${
            hint === 'dismiss' ? 'bg-red-500/20 text-red-600' : 'bg-transparent'
          }`}
        >
          ✕ Scarta
        </span>
      </div>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        className="relative p-3"
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? 'none' : 'transform 150ms ease',
          touchAction: 'pan-y',
        }}
      >
        <div className="flex items-center gap-2">
          {showPartner && partnerName ? (
            <Badge tone="accent">{partnerName}</Badge>
          ) : null}
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{suggestionKindLabel(item.kind)}</p>
        </div>

        <div className="mt-2 space-y-0.5">
          <p className="text-base font-medium text-ink">{titleFor(item)}</p>
          {detailFor(item) ? <p className="text-xs text-muted">{detailFor(item)}</p> : null}
          {item.evidence ? <p className="mt-1 text-xs italic text-muted">«{item.evidence}»</p> : null}
          <p className="mt-1 text-[11px] text-muted/70">{sourceLabel(item.source)}</p>
        </div>

        <div className="mt-3 flex justify-end gap-2">
          {onAccept ? (
            <button
              type="button"
              onClick={() => onAccept(item)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-ink hover:bg-accent/90"
              aria-label="Accetta"
            >
              ✓
            </button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              onClick={() => onDismiss(item)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-red-600 hover:bg-red-500/10"
              aria-label="Scarta"
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

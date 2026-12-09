import type { InboxItem } from '../types'
import { Button, Card } from '../ui'

interface InboxCardProps {
  item: InboxItem
  onAccept?: (item: InboxItem) => void
  onDismiss?: (item: InboxItem) => void
}

function kindLabel(kind: InboxItem['kind']): string {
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

export function InboxCard({ item, onAccept, onDismiss }: InboxCardProps) {
  return (
    <Card className="flex items-start justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{kindLabel(item.kind)}</p>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{item.evidence ?? '...'}</p>
      </div>
      {onAccept || onDismiss ? (
        <div className="flex gap-2">
          {onAccept ? (
            <Button size="sm" onClick={() => onAccept(item)}>
              Accetta
            </Button>
          ) : null}
          {onDismiss ? (
            <Button variant="ghost" size="sm" onClick={() => onDismiss(item)}>
              Ignora
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

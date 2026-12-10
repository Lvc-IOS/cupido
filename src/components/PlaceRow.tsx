import type { Place } from '../types'
import { hostnameOf } from '../lib/url'
import { Badge, Button, Card } from '../ui'
import { ConfirmButton } from './ConfirmButton'

export function LinkChip({ url, className = '' }: { url: string; className?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex min-h-11 items-center rounded-full bg-accent-soft px-3 text-sm text-accent hover:bg-accent-soft/70 ${className}`}
    >
      {hostnameOf(url)}
    </a>
  )
}

interface PlaceRowProps {
  place: Place
  visited?: boolean
  busy?: boolean
  onEdit: (place: Place) => void
  onDelete: (id: string) => void
  onRestore?: (place: Place) => void
}

export function PlaceRow({
  place,
  visited = false,
  busy = false,
  onEdit,
  onDelete,
  onRestore,
}: PlaceRowProps) {
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-ink">{place.name}</p>
        {visited ? <Badge>Già visto</Badge> : null}
      </div>
      {place.note ? <p className="text-sm text-muted">{place.note}</p> : null}
      {place.url ? <LinkChip url={place.url} /> : null}
      <div className="flex flex-wrap justify-end gap-1">
        {visited && onRestore ? (
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11"
            onClick={() => onRestore(place)}
            disabled={busy}
          >
            Rimetti in lista
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11"
          onClick={() => onEdit(place)}
          disabled={busy}
        >
          Modifica
        </Button>
        <ConfirmButton onConfirm={() => onDelete(place.id)}>
          Elimina
        </ConfirmButton>
      </div>
    </Card>
  )
}

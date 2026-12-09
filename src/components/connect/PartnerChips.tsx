import type { Partner } from '../../types'

interface PartnerChipsProps {
  partners: Partner[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function PartnerChips({ partners, selectedId, onSelect }: PartnerChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {partners.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onSelect(p.id)}
          className={`min-h-11 rounded-full px-4 text-sm font-medium ${
            p.id === selectedId
              ? 'bg-accent text-accent-ink'
              : 'bg-line/40 text-ink hover:bg-line/60'
          }`}
        >
          {p.name}
        </button>
      ))}
    </div>
  )
}
import type { Partner } from '../../types'

interface PartnerChipsProps {
  partners: Partner[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function PartnerChips({ partners, selectedId, onSelect }: PartnerChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {partners.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onSelect(p.id)}
          className={`min-h-11 rounded-full px-4 text-sm font-medium ${
            p.id === selectedId
              ? 'bg-accent text-accent-ink'
              : 'bg-line/40 text-ink hover:bg-line/60'
          }`}
        >
          {p.name}
        </button>
      ))}
    </div>
  )
}

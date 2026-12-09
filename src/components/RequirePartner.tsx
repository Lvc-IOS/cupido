import type { ReactNode } from 'react'
import type { Partner } from '../types'
import { usePartner } from '../state/partner'
import { Card } from '../ui'

export function RequirePartner({
  children,
}: {
  children: (partner: Partner) => ReactNode
}) {
  const { selection, activePartners, select } = usePartner()

  if (selection === 'all') {
    return (
      <Card className="mx-auto max-w-md text-center">
        <h2 className="font-display text-2xl text-ink">Scegli una persona</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {activePartners.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => select(p.id)}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink hover:bg-accent-soft hover:text-accent"
            >
              {p.name}
            </button>
          ))}
        </div>
      </Card>
    )
  }

  const partner = activePartners.find((p) => p.id === selection)
  if (!partner) return null

  return <>{children(partner)}</>
}

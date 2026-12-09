import { useEffect, useRef } from 'react'
import { usePartner } from '../state/partner'
import { useGoToPartner } from '../lib/nav'

export function PartnerTabs() {
  const { activePartners, selection } = usePartner()
  const goToPartner = useGoToPartner()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const activeEl = containerRef.current?.querySelector('[data-active="true"]')
    activeEl?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [selection, activePartners])

  if (activePartners.length < 2) return null

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label="Persone"
      className="flex gap-2 overflow-x-auto px-4 pb-2"
      style={{ scrollbarWidth: 'none' }}
    >
      <button
        type="button"
        role="tab"
        aria-selected={selection === 'all'}
        data-active={selection === 'all'}
        onClick={() => goToPartner('all')}
        className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm font-medium ${
          selection === 'all'
            ? 'bg-accent text-accent-ink'
            : 'bg-card text-ink border border-line'
        }`}
      >
        Panoramica
      </button>

      {activePartners.map((p) => {
        const active = selection === p.id
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-active={active}
            onClick={() => goToPartner(p.id)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm font-medium ${
              active
                ? 'bg-accent text-accent-ink'
                : 'bg-card text-ink border border-line'
            }`}
          >
            {p.name}
          </button>
        )
      })}
    </div>
  )
}

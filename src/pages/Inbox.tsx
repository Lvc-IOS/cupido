import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { InboxCard } from '../components/InboxCard'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Card } from '../ui'

export default function InboxPage() {
  const { data, edit } = useData()
  const { selection } = usePartner()
  const navigate = useNavigate()

  const items = useMemo(() => {
    return data.suggestions.filter((s) => {
      if (s.status !== 'pending') return false
      if (selection === 'all') return true
      return s.partner_id === selection
    })
  }, [data.suggestions, selection])

  const accept = (id: string) => {
    void edit('suggestions', id, { status: 'accepted' })
  }

  const dismiss = (id: string) => {
    void edit('suggestions', id, { status: 'dismissed' })
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl text-ink">Novità</h1>
        <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
          Indietro
        </Button>
      </div>

      {items.length === 0 ? (
        <Card className="text-center">
          <p className="font-display text-xl text-ink">Nessuna novità</p>
          <p className="mt-2 text-sm text-muted">Importa o collega una chat per vedere i suggerimenti.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <InboxCard
              key={item.id}
              item={item}
              onAccept={() => accept(item.id)}
              onDismiss={() => dismiss(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

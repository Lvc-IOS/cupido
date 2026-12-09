import { useEffect, useMemo, useState } from 'react'
import type { Partner } from '../types'
import { useData } from '../state/data'
import { textareaClass, Button, Card, Spinner, EmptyState } from '../ui'
import { getStatus, suggest } from '../lib/apologize'
import { isDemo } from '../lib/supabase'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function ApologizePage({ partner }: { partner: Partner }) {
  const { data, add, del } = useData()
  const [status, setStatus] = useState<boolean | null>(null)
  const [situation, setSituation] = useState('')
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [loadingSuggest, setLoadingSuggest] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const previous = useMemo(() => {
    return data.apologies
      .filter((a) => a.partner_id === partner.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [data.apologies, partner.id])

  useEffect(() => {
    let cancelled = false
    getStatus().then((value) => {
      if (!cancelled) setStatus(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const disabledControls = status === false || status === null || loadingSuggest

  const handleAsk = async () => {
    if (!situation.trim() || disabledControls) return
    setLoadingSuggest(true)
    setSuggestion(null)
    try {
      const text = await suggest(situation.trim(), partner.name)
      setSuggestion(text)
      await add('apologies', {
        partner_id: partner.id,
        situation: situation.trim(),
        suggestion: text,
      })
      setSituation('')
    } catch (error) {
      if (error instanceof Error) setSuggestion(error.message)
    } finally {
      setLoadingSuggest(false)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl leading-tight text-ink">Fare pace</h1>
        <p className="text-sm text-muted">Con {partner.name}</p>
        <p className="mt-1 text-xs text-muted">
          Il consiglio è solo uno spunto: parla con lei, senza copiare e incollare.
        </p>
      </header>

      {status === false && (
        <Card className="bg-accent-soft text-accent">
          {isDemo
            ? "Nella modalità demo l'assistente è disattivato."
            : 'Il suggerimento non è attivo: manca la chiave DeepSeek sul server (vedi README).'}
        </Card>
      )}

      <Card>
        <div className="space-y-3">
          <textarea
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            maxLength={2000}
            placeholder="Cosa è successo?"
            className={textareaClass}
            disabled={disabledControls}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">{situation.length}/2000</span>
            <Button onClick={handleAsk} disabled={disabledControls || !situation.trim()}>
              {loadingSuggest ? <Spinner className="h-4 w-4" /> : 'Chiedi un consiglio'}
            </Button>
          </div>
        </div>
      </Card>

      {suggestion && (
        <Card>
          <div className="whitespace-pre-wrap text-ink">{suggestion}</div>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted">Storico</h2>
        {previous.length === 0 ? (
          <EmptyState title="Nessun episodio precedente" hint="I consigli che chiederai appariranno qui." />
        ) : (
          previous.map((entry) => {
            const expanded = expandedId === entry.id
            return (
              <Card key={entry.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : entry.id)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-muted">{formatDate(entry.created_at)}</p>
                    <p className="mt-1 text-sm font-medium text-ink">
                      {expanded ? entry.situation : `${entry.situation.slice(0, 80)}${entry.situation.length > 80 ? '…' : ''}`}
                    </p>
                  </div>
                  <span className="ml-auto text-xs text-accent">{expanded ? 'Chiudi' : 'Apri'}</span>
                </button>
                {expanded && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="whitespace-pre-wrap text-sm text-ink">{entry.suggestion}</p>
                    <Button
                      variant="danger"
                      size="sm"
                      className="mt-3"
                      onClick={() => void del('apologies', entry.id)}
                    >
                      Elimina
                    </Button>
                  </div>
                )}
              </Card>
            )
          })
        )}
      </section>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { connectorsAvailable, getConnectors, type StatusResponse } from '../lib/connectors'
import { Button, Card, Spinner } from '../ui'
import { TelegramConnectCard } from '../components/connect/TelegramConnectCard'
import { WhatsAppConnectCard } from '../components/connect/WhatsAppConnectCard'
import { PartnerChips } from '../components/connect/PartnerChips'
import { isDemo } from '../lib/supabase'
import { ctxFor } from '../lib/inboxActions'
import { analysisToInboxRows } from '../lib/inbox'
import { DEMO_ANALYSIS } from '../lib/demoChat'

export default function ConnectPage() {
  const { data, add } = useData()
  const { activePartners } = usePartner()
  const [status, setStatus] = useState<StatusResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [targetId, setTargetId] = useState<string | null>(() => activePartners[0]?.id ?? null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const next = await getConnectors().getStatus()
        if (!cancelled) setStatus(next)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Errore nel caricamento delle fonti')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!targetId && activePartners[0]) setTargetId(activePartners[0].id)
  }, [activePartners, targetId])

  const selectedPartner = activePartners.find((p) => p.id === targetId) ?? activePartners[0] ?? null

  const refreshStatus = async () => {
    setError(null)
    try {
      const next = await getConnectors().getStatus()
      setStatus(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore nel ricaricamento delle fonti')
    }
  }

  const insertDemoSuggestions = async (source: 'telegram' | 'whatsapp', partnerId: string) => {
    if (!isDemo) return
    const ctx = ctxFor(data, partnerId)
    const rows = analysisToInboxRows(DEMO_ANALYSIS, ctx, data.suggestions, source).slice(0, 3)
    for (const row of rows) await add('suggestions', row)
  }

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <header className="mb-5">
        <h1 className="font-display text-3xl leading-tight text-ink">Collega</h1>
        <p className="mt-1 text-sm text-muted">Telegram e WhatsApp (prototipo)</p>
      </header>

      {error ? (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {activePartners.length > 0 ? (
        <div className="mb-5">
          <p className="mb-2 text-sm font-medium text-muted">Per:</p>
          <PartnerChips
            partners={activePartners}
            selectedId={selectedPartner?.id ?? null}
            onSelect={(id) => setTargetId(id)}
          />
        </div>
      ) : (
        <Card className="mb-5">
          <p className="text-sm text-muted">Crea prima un partner per collegare una fonte.</p>
        </Card>
      )}

      {!connectorsAvailable ? (
        <Card>
          <p className="text-sm text-muted">Server non configurato (vedi README).</p>
        </Card>
      ) : (
        <div className="space-y-5">
          {status?.telegram.enabled === false ? (
            <Card>
              <p className="text-sm text-muted">Telegram non è configurato sul server (vedi README).</p>
            </Card>
          ) : (
            <TelegramConnectCard
              partner={selectedPartner}
              status={status?.telegram}
              activePartners={activePartners}
              onStatusChanged={() => void refreshStatus()}
              onDemoSync={insertDemoSuggestions}
            />
          )}

          {status?.whatsapp.enabled === true ? (
            <WhatsAppConnectCard
              partner={selectedPartner}
              status={status.whatsapp}
              activePartners={activePartners}
              onStatusChanged={() => void refreshStatus()}
              onDemoSync={insertDemoSuggestions}
            />
          ) : null}
        </div>
      )}

      <div className="mt-8">
        <Link
          to="/importa"
          className="flex min-h-11 items-center justify-center rounded-2xl border border-line bg-card px-4 text-sm font-medium text-ink hover:bg-line/30"
        >
          Preferisci non collegare niente?
        </Link>
      </div>
    </div>
  )
}

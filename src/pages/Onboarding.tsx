import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Partner } from '../types'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import ImportChatPage from './ImportChat'
import { QuickAdd } from '../components/QuickAdd'
import { InboxCard } from '../components/InboxCard'
import { Button, Card, Field, inputClass } from '../ui'

export default function Onboarding() {
  const { data, edit } = useData()
  const { activePartners, create } = usePartner()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [createdPartner, setCreatedPartner] = useState<Partner | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const partner = createdPartner ?? activePartners[0] ?? null

  const pendingItems = useMemo(() => {
    if (!partner) return []
    return data.suggestions.filter((s) => s.status === 'pending' && s.partner_id === partner.id)
  }, [data.suggestions, partner])

  const goNext = () => setStep((s) => Math.min(s + 1, 3))

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setError(null)
    try {
      await create(trimmed)
      // Wait a moment for the partner provider state to update.
      for (let i = 0; i < 20; i++) {
        const found = activePartners.find((p) => p.name.trim().toLowerCase() === trimmed.toLowerCase())
        if (found) {
          setCreatedPartner(found)
          break
        }
        await new Promise((r) => setTimeout(r, 50))
      }
      setStep(2)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore durante la creazione')
    }
  }

  const acceptAll = async () => {
    if (!partner) return
    for (const item of pendingItems) {
      await edit('suggestions', item.id, { status: 'accepted' })
    }
  }

  const dismissItem = (id: string) => {
    void edit('suggestions', id, { status: 'dismissed' })
  }

  return (
    <div className="flex min-h-svh flex-col bg-paper px-4 py-6">
      <div className="mx-auto w-full max-w-md">
        {/* Progress indicator */}
        <div className="mb-6 flex items-center gap-2 text-sm text-muted">
          <span className="font-medium text-accent">
            {step}/3
          </span>
          <div className="h-1 flex-1 rounded-full bg-line">
            <div
              className="h-1 rounded-full bg-accent transition-all"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-3xl text-ink">Chi è lei?</h1>
              <p className="mt-2 text-sm text-muted">
                Aggiungi la prima persona a cui vuoi dedicare Cupido.
              </p>
            </div>

            <div className="space-y-3">
              <Field label="Nome">
                <input
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome"
                  autoFocus
                />
              </Field>
              <Button className="w-full" onClick={() => void handleCreate()}>
                Avanti
              </Button>
              <button
                type="button"
                className="text-sm text-accent underline"
                onClick={() => {
                  setStep(2)
                }}
              >
                Ho già una chat da importare
              </button>
            </div>

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-display text-2xl text-ink">Come la conosci meglio?</h2>

            {importOpen ? (
              <ImportChatPage
                compact
                onFinished={(chosen) => {
                  setCreatedPartner(chosen)
                  setStep(3)
                }}
              />
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  className="w-full rounded-2xl border border-line bg-card p-4 text-left text-ink hover:bg-line/30"
                  onClick={() => setImportOpen(true)}
                >
                  <span className="block font-medium">Importa una chat WhatsApp</span>
                  <span className="mt-1 block text-sm text-muted">
                    Usa il file .txt esportato da WhatsApp.
                  </span>
                </button>

                <div className="w-full rounded-2xl border border-line bg-card p-4 text-left opacity-60">
                  <span className="block font-medium">Collega Telegram</span>
                  <span className="mt-1 block text-sm text-muted">Presto</span>
                </div>

                <div className="w-full rounded-2xl border border-line bg-card p-4 text-left opacity-60">
                  <span className="block font-medium">Collega WhatsApp (prototipo)</span>
                  <span className="mt-1 block text-sm text-muted">Presto</span>
                </div>

                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => setStep(3)}
                >
                  Salta, lo faccio dopo
                </Button>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="font-display text-2xl text-ink">Le prime novità</h2>

            {pendingItems.length > 0 ? (
              <>
                <div className="space-y-3">
                  {pendingItems.map((item) => (
                    <InboxCard
                      key={item.id}
                      item={item}
                      onAccept={(accepted) => {
                        void edit('suggestions', accepted.id, { status: 'accepted' })
                      }}
                      onDismiss={(dismissed) => dismissItem(dismissed.id)}
                    />
                  ))}
                </div>
                <Button className="w-full" onClick={() => void acceptAll()}>
                  Accetta tutto
                </Button>
              </>
            ) : (
              <>
                {partner ? <QuickAdd partner={partner} /> : null}
                <p className="text-sm text-muted">
                  Appena importi o colleghi una chat, le novità compaiono qui.
                </p>
              </>
            )}

            <Button className="w-full" onClick={() => navigate('/')}>
              Vai a Oggi
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

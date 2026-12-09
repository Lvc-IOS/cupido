import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Partner } from '../../types'
import { matchPartner } from '../../lib/matchPartner'
import { getConnectors, italianMessage, type ConnectorStatus, type ChatOption } from '../../lib/connectors'
import { Button, Card, Field, inputClass, Badge, Spinner } from '../../ui'
import { ConfirmButton } from '../ConfirmButton'
import { isDemo } from '../../lib/supabase'

interface WhatsAppConnectCardProps {
  partner: Partner | null
  status?: ConnectorStatus
  activePartners: Partner[]
  onStatusChanged: () => void | Promise<void>
  onDemoSync: (source: 'whatsapp', partnerId: string) => Promise<void> | void
}

export function WhatsAppConnectCard({
  partner,
  status,
  activePartners,
  onStatusChanged,
  onDemoSync,
}: WhatsAppConnectCardProps) {
  const [mode, setMode] = useState<'qr' | 'code'>('qr')
  const [phone, setPhone] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [qr, setQr] = useState<string | undefined>(undefined)
  const [pairingCode, setPairingCode] = useState<string | undefined>(undefined)
  const [chats, setChats] = useState<ChatOption[]>([])
  const [query, setQuery] = useState('')
  const [loadingChats, setLoadingChats] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncAdded, setSyncAdded] = useState<number | null>(null)

  const connected = status?.connected ?? false
  const linked = status?.links.find((l) => l.partnerId === partner?.id) ?? null

  useEffect(() => {
    if (connecting && status && status.state !== 'connected') {
      const interval = window.setInterval(async () => {
        try {
          const s = await getConnectors().whatsappState()
          if (s.state === 'connected') {
            window.clearInterval(interval)
            setConnecting(false)
            setQr(undefined)
            setPairingCode(undefined)
            await onStatusChanged()
          } else {
            setQr(s.qr)
            setPairingCode(s.pairingCode)
          }
        } catch {
          // keep polling; the next interval will retry silently
        }
      }, 2000)
      return () => window.clearInterval(interval)
    }
  }, [connecting, status, onStatusChanged])

  useEffect(() => {
    if (connected && !linked && partner) {
      let cancelled = false
      setLoadingChats(true)
      setError(null)
      getConnectors()
        .whatsappChats(query)
        .then((list) => {
          if (!cancelled) setChats(list)
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Errore caricamento chat')
        })
        .finally(() => {
          if (!cancelled) setLoadingChats(false)
        })
      return () => {
        cancelled = true
      }
    }
  }, [connected, linked, partner, query])

  if (!partner) {
    return (
      <Card>
        <p className="text-sm text-muted">Seleziona un partner per collegare WhatsApp.</p>
      </Card>
    )
  }

  const startConnect = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await getConnectors().whatsappConnect(mode, mode === 'code' ? phone.trim() : undefined)
      setQr(res.qr)
      setPairingCode(res.pairingCode)
      setConnecting(true)
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const linkChat = async (chat: ChatOption) => {
    if (!partner) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().whatsappLink(partner.id, chat.ref, chat.label)
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const runSync = async () => {
    if (!partner) return
    setBusy(true)
    setError(null)
    setSyncAdded(null)
    try {
      const res = await getConnectors().whatsappSync(partner.id)
      if (res.added > 0) {
        setSyncAdded(res.added)
        if (isDemo) await onDemoSync('whatsapp', partner.id)
      }
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    setBusy(true)
    setError(null)
    try {
      await getConnectors().whatsappDisconnect()
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const recommendationFor = (chatLabel: string) => {
    const match = matchPartner(activePartners, { authors: [chatLabel] })
    return match.kind === 'one' && match.partner.id === partner.id
  }

  if (linked) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">WhatsApp</h2>
            <p className="text-sm text-muted">Collegata a {linked.chatLabel ?? 'Chat'}</p>
          </div>
          <Badge tone="warn">Prototipo</Badge>
        </div>

        <div className="space-y-1 text-sm">
          <p>
            <span className="text-muted">Ultimo aggiornamento:</span>{' '}
            {linked.lastRunAt ? new Date(linked.lastRunAt).toLocaleString() : 'Mai'}
          </p>
          <p>
            <span className="text-muted">Stato:</span> {linked.lastStatus ?? 'Nessuno'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void runSync()} disabled={busy} className="min-h-11">
            {busy ? <Spinner className="h-4 w-4" /> : null}
            Aggiorna
          </Button>
          <ConfirmButton onConfirm={disconnect}>Scollega</ConfirmButton>
        </div>

        {syncAdded !== null ? (
          <p className="text-sm text-accent">
            {syncAdded} novità{' '}
            <Link to="/novita" className="underline">
              Vai alle novità
            </Link>
          </p>
        ) : null}

        <p className="text-xs text-muted">
          La cronologia arriva dalla sincronizzazione del dispositivo collegato e dai nuovi messaggi.
        </p>
      </Card>
    )
  }

  return (
    <Card className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">WhatsApp</h2>
            <p className="mt-1 text-sm text-muted">Prototipo privato e non ufficiale</p>
            <p className="mt-2 rounded-xl bg-accent-soft px-3 py-2 text-xs text-accent">
              Usa un protocollo non autorizzato da WhatsApp, c'è il rischio di ban del numero. Usalo solo per provare.
            </p>
          </div>
          <Badge tone="warn">Prototipo</Badge>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        {connecting ? (
          <div className="space-y-4">
            {qr ? <img src={qr} alt="QR WhatsApp" className="mx-auto h-48 w-48 rounded-2xl border border-line" /> : null}
            {pairingCode ? (
              <p className="text-center font-mono text-2xl tracking-[0.2em] text-ink">{pairingCode}</p>
            ) : null}
            <p className="text-center text-sm text-muted">In attesa della connessione…</p>
          </div>
        ) : connected ? (
          <div className="space-y-3">
            <Field label="Cerca chat WhatsApp">
              <input
                className={inputClass}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca per nome"
              />
            </Field>
            {loadingChats ? (
              <div className="flex justify-center py-6">
                <Spinner className="h-6 w-6" />
              </div>
            ) : (
              <div className="space-y-2">
                {chats.map((chat) => (
                  <button
                    key={chat.ref}
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 text-left text-sm text-ink hover:bg-line/30"
                    onClick={() => void linkChat(chat)}
                  >
                    <span className="truncate">{chat.label}</span>
                    {recommendationFor(chat.label) ? <Badge tone="accent">Consigliata</Badge> : null}
                  </button>
                ))}
                {chats.length === 0 ? <p className="text-sm text-muted">Nessuna chat trovata.</p> : null}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button variant={mode === 'qr' ? 'primary' : 'soft'} size="sm" onClick={() => setMode('qr')}>
                QR
              </Button>
              <Button variant={mode === 'code' ? 'primary' : 'soft'} size="sm" onClick={() => setMode('code')}>
                Codice
              </Button>
            </div>

            {mode === 'code' ? (
              <Field label="Numero con prefisso internazionale">
                <input
                  className={inputClass}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+39 123 456 7890"
                />
              </Field>
            ) : null}

            <Button className="w-full" onClick={() => void startConnect()} disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : null}
              Avvia collegamento
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Partner } from '../../types'
import { matchPartner } from '../../lib/matchPartner'
import { getConnectors, italianMessage, type ConnectorStatus, type ChatOption } from '../../lib/connectors'
import { Button, Card, Field, inputClass, Badge, Spinner } from '../../ui'
import { ConfirmButton } from '../ConfirmButton'
import { isDemo } from '../../lib/supabase'

interface WhatsAppConnectCardProps {
  partner: Partner | null
  status?: ConnectorStatus
  activePartners: Partner[]
  onStatusChanged: () => void | Promise<void>
  onDemoSync: (source: 'whatsapp', partnerId: string) => Promise<void> | void
}

export function WhatsAppConnectCard({
  partner,
  status,
  activePartners,
  onStatusChanged,
  onDemoSync,
}: WhatsAppConnectCardProps) {
  const [mode, setMode] = useState<'qr' | 'code'>('qr')
  const [phone, setPhone] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [qr, setQr] = useState<string | undefined>(undefined)
  const [pairingCode, setPairingCode] = useState<string | undefined>(undefined)
  const [chats, setChats] = useState<ChatOption[]>([])
  const [query, setQuery] = useState('')
  const [loadingChats, setLoadingChats] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncAdded, setSyncAdded] = useState<number | null>(null)

  const connected = status?.connected ?? false
  const linked = status?.links.find((l) => l.partnerId === partner?.id) ?? null

  useEffect(() => {
    if (connecting && status && status.state !== 'connected') {
      const interval = window.setInterval(async () => {
        try {
          const s = await getConnectors().whatsappState()
          if (s.state === 'connected') {
            window.clearInterval(interval)
            setConnecting(false)
            setQr(undefined)
            setPairingCode(undefined)
            await onStatusChanged()
          } else {
            setQr(s.qr)
            setPairingCode(s.pairingCode)
          }
        } catch {
          // keep polling; the next interval will retry silently
        }
      }, 2000)
      return () => window.clearInterval(interval)
    }
  }, [connecting, status, onStatusChanged])

  useEffect(() => {
    if (connected && !linked && partner) {
      let cancelled = false
      setLoadingChats(true)
      setError(null)
      getConnectors()
        .whatsappChats(query)
        .then((list) => {
          if (!cancelled) setChats(list)
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Errore caricamento chat')
        })
        .finally(() => {
          if (!cancelled) setLoadingChats(false)
        })
      return () => {
        cancelled = true
      }
    }
  }, [connected, linked, partner, query])

  if (!partner) {
    return (
      <Card>
        <p className="text-sm text-muted">Seleziona un partner per collegare WhatsApp.</p>
      </Card>
    )
  }

  const startConnect = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await getConnectors().whatsappConnect(mode, mode === 'code' ? phone.trim() : undefined)
      setQr(res.qr)
      setPairingCode(res.pairingCode)
      setConnecting(true)
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const linkChat = async (chat: ChatOption) => {
    if (!partner) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().whatsappLink(partner.id, chat.ref, chat.label)
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const runSync = async () => {
    if (!partner) return
    setBusy(true)
    setError(null)
    setSyncAdded(null)
    try {
      const res = await getConnectors().whatsappSync(partner.id)
      if (res.added > 0) {
        setSyncAdded(res.added)
        if (isDemo) await onDemoSync('whatsapp', partner.id)
      }
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    setBusy(true)
    setError(null)
    try {
      await getConnectors().whatsappDisconnect()
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const recommendationFor = (chatLabel: string) => {
    const match = matchPartner(activePartners, { authors: [chatLabel] })
    return match.kind === 'one' && match.partner.id === partner.id
  }

  if (linked) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">WhatsApp</h2>
            <p className="text-sm text-muted">Collegata a {linked.chatLabel ?? 'Chat'}</p>
          </div>
          <Badge tone="warn">Prototipo</Badge>
        </div>

        <div className="space-y-1 text-sm">
          <p>
            <span className="text-muted">Ultimo aggiornamento:</span>{' '}
            {linked.lastRunAt ? new Date(linked.lastRunAt).toLocaleString() : 'Mai'}
          </p>
          <p>
            <span className="text-muted">Stato:</span> {linked.lastStatus ?? 'Nessuno'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void runSync()} disabled={busy} className="min-h-11">
            {busy ? <Spinner className="h-4 w-4" /> : null}
            Aggiorna
          </Button>
          <ConfirmButton onConfirm={disconnect}>Scollega</ConfirmButton>
        </div>

        {syncAdded !== null ? (
          <p className="text-sm text-accent">
            {syncAdded} novità{' '}
            <Link to="/novita" className="underline">
              Vai alle novità
            </Link>
          </p>
        ) : null}

        <p className="text-xs text-muted">
          La cronologia arriva dalla sincronizzazione del dispositivo collegato e dai nuovi messaggi.
        </p>
      </Card>
    )
  }

  return (
    <Card className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">WhatsApp</h2>
            <p className="mt-1 text-sm text-muted">Prototipo privato e non ufficiale</p>
            <p className="mt-2 rounded-xl bg-accent-soft px-3 py-2 text-xs text-accent">
              Usa un protocollo non autorizzato da WhatsApp, c'è il rischio di ban del numero. Usalo solo per provare.
            </p>
          </div>
          <Badge tone="warn">Prototipo</Badge>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        {connecting ? (
          <div className="space-y-4">
            {qr ? <img src={qr} alt="QR WhatsApp" className="mx-auto h-48 w-48 rounded-2xl border border-line" /> : null}
            {pairingCode ? (
              <p className="text-center font-mono text-2xl tracking-[0.2em] text-ink">{pairingCode}</p>
            ) : null}
            <p className="text-center text-sm text-muted">In attesa della connessione…</p>
          </div>
        ) : connected ? (
          <div className="space-y-3">
            <Field label="Cerca chat WhatsApp">
              <input
                className={inputClass}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca per nome"
              />
            </Field>
            {loadingChats ? (
              <div className="flex justify-center py-6">
                <Spinner className="h-6 w-6" />
              </div>
            ) : (
              <div className="space-y-2">
                {chats.map((chat) => (
                  <button
                    key={chat.ref}
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 text-left text-sm text-ink hover:bg-line/30"
                    onClick={() => void linkChat(chat)}
                  >
                    <span className="truncate">{chat.label}</span>
                    {recommendationFor(chat.label) ? <Badge tone="accent">Consigliata</Badge> : null}
                  </button>
                ))}
                {chats.length === 0 ? <p className="text-sm text-muted">Nessuna chat trovata.</p> : null}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button variant={mode === 'qr' ? 'primary' : 'soft'} size="sm" onClick={() => setMode('qr')}>
                QR
              </Button>
              <Button variant={mode === 'code' ? 'primary' : 'soft'} size="sm" onClick={() => setMode('code')}>
                Codice
              </Button>
            </div>

            {mode === 'code' ? (
              <Field label="Numero con prefisso internazionale">
                <input
                  className={inputClass}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+39 123 456 7890"
                />
              </Field>
            ) : null}

            <Button className="w-full" onClick={() => void startConnect()} disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : null}
              Avvia collegamento
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}

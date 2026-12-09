import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Partner } from '../../types'
import { matchPartner } from '../../lib/matchPartner'
import { getConnectors, italianMessage, type ConnectorStatus, type ChatOption } from '../../lib/connectors'
import { Button, Card, Field, inputClass, Badge, Spinner } from '../../ui'
import { ConfirmButton } from '../ConfirmButton'
import { isDemo } from '../../lib/supabase'

interface TelegramConnectCardProps {
  partner: Partner | null
  status?: ConnectorStatus
  activePartners: Partner[]
  onStatusChanged: () => void | Promise<void>
  onDemoSync: (source: 'telegram', partnerId: string) => Promise<void> | void
}

export function TelegramConnectCard({
  partner,
  status,
  activePartners,
  onStatusChanged,
  onDemoSync,
}: TelegramConnectCardProps) {
  const [stage, setStage] = useState<'phone' | 'code' | 'password'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [chats, setChats] = useState<ChatOption[]>([])
  const [loadingChats, setLoadingChats] = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [limit, setLimit] = useState('500')
  const [sinceDate, setSinceDate] = useState('')
  const [syncAdded, setSyncAdded] = useState<number | null>(null)

  const connected = status?.connected ?? false
  const linked = status?.links.find((l) => l.partnerId === partner?.id) ?? null

  useEffect(() => {
    if (connected && !linked && partner) {
      let cancelled = false
      setLoadingChats(true)
      setError(null)
      getConnectors()
        .telegramChats(query)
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
        <p className="text-sm text-muted">Seleziona un partner per collegare Telegram.</p>
      </Card>
    )
  }

  const sendCode = async () => {
    if (!phone.trim()) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().telegramStart(phone.trim())
      setStage('code')
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : 'Errore telegram')
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async () => {
    if (!code.trim()) return
    setBusy(true)
    setError(null)
    try {
      const res = await getConnectors().telegramCode(code.trim())
      if (res.status === 'password_needed') {
        setStage('password')
      } else {
        await onStatusChanged()
      }
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = async () => {
    if (!password.trim()) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().telegramPassword(password.trim())
      await onStatusChanged()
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
      await getConnectors().telegramLink(partner.id, chat.ref, chat.label)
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
      const opts = {
        limit: Number(limit) || undefined,
        sinceDate: sinceDate || undefined,
      }
      const res = await getConnectors().telegramSync(partner.id, opts)
      if (res.added > 0) {
        setSyncAdded(res.added)
        if (isDemo) await onDemoSync('telegram', partner.id)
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
      await getConnectors().telegramDisconnect()
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  if (linked) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">Telegram</h2>
            <p className="text-sm text-muted">Collegata a {linked.chatLabel ?? 'Chat'}</p>
          </div>
          <Badge tone="ok">Ufficiale</Badge>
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

        <div>
          <button
            type="button"
            className="min-h-11 text-sm font-medium text-accent"
            onClick={() => setShowOptions((v) => !v)}
          >
            {showOptions ? 'Nascondi opzioni' : 'Altre opzioni'}
          </button>
          {showOptions ? (
            <div className="mt-2 space-y-3">
              <Field label="Ultimi N messaggi">
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </Field>
              <Field label="Da una data">
                <input
                  className={inputClass}
                  type="date"
                  value={sinceDate}
                  onChange={(e) => setSinceDate(e.target.value)}
                />
              </Field>
            </div>
          ) : null}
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
          Aggiornamento automatico ogni notte: nuovi messaggi analizzati, mai salvati.
        </p>
      </Card>
    )
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl text-ink">Telegram</h2>
        <Badge tone="ok">Ufficiale</Badge>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {connected ? (
        <div className="space-y-3">
          <Field label="Cerca chat Telegram">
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
              {chats.map((chat) => {
                const match = matchPartner(activePartners, { authors: [chat.label] })
                const recommended =
                  match.kind === 'one' && match.partner.id === partner.id
                return (
                  <button
                    key={chat.ref}
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 text-left text-sm text-ink hover:bg-line/30"
                    onClick={() => void linkChat(chat)}
                  >
                    <span className="truncate">{chat.label}</span>
                    {recommended ? <Badge tone="accent">Consigliata</Badge> : null}
                  </button>
                )
              })}
              {chats.length === 0 ? (
                <p className="text-sm text-muted">Nessuna chat trovata.</p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {stage === 'phone' ? (
            <>
              <Field label="Numero di telefono">
                <input
                  className={inputClass}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+39..."
                />
              </Field>
              <Button className="w-full" onClick={() => void sendCode()} disabled={busy || !phone.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Invia codice
              </Button>
            </>
          ) : null}

          {stage === 'code' ? (
            <>
              <Field label="Codice di verifica">
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="12345"
                />
              </Field>
              <Button className="w-full" onClick={() => void submitCode()} disabled={busy || !code.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Continua
              </Button>
            </>
          ) : null}

          {stage === 'password' ? (
            <>
              <Field label="Password 2FA">
                <input
                  className={inputClass}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password Telegram"
                />
              </Field>
              <Button className="w-full" onClick={() => void submitPassword()} disabled={busy || !password.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Continua
              </Button>
            </>
          ) : null}
        </div>
      )}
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

interface TelegramConnectCardProps {
  partner: Partner | null
  status?: ConnectorStatus
  activePartners: Partner[]
  onStatusChanged: () => void | Promise<void>
  onDemoSync: (source: 'telegram', partnerId: string) => Promise<void> | void
}

export function TelegramConnectCard({
  partner,
  status,
  activePartners,
  onStatusChanged,
  onDemoSync,
}: TelegramConnectCardProps) {
  const [stage, setStage] = useState<'phone' | 'code' | 'password'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [chats, setChats] = useState<ChatOption[]>([])
  const [loadingChats, setLoadingChats] = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [limit, setLimit] = useState('500')
  const [sinceDate, setSinceDate] = useState('')
  const [syncAdded, setSyncAdded] = useState<number | null>(null)

  const connected = status?.connected ?? false
  const linked = status?.links.find((l) => l.partnerId === partner?.id) ?? null

  useEffect(() => {
    if (connected && !linked && partner) {
      let cancelled = false
      setLoadingChats(true)
      setError(null)
      getConnectors()
        .telegramChats(query)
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
        <p className="text-sm text-muted">Seleziona un partner per collegare Telegram.</p>
      </Card>
    )
  }

  const sendCode = async () => {
    if (!phone.trim()) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().telegramStart(phone.trim())
      setStage('code')
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : 'Errore telegram')
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async () => {
    if (!code.trim()) return
    setBusy(true)
    setError(null)
    try {
      const res = await getConnectors().telegramCode(code.trim())
      if (res.status === 'password_needed') {
        setStage('password')
      } else {
        await onStatusChanged()
      }
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = async () => {
    if (!password.trim()) return
    setBusy(true)
    setError(null)
    try {
      await getConnectors().telegramPassword(password.trim())
      await onStatusChanged()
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
      await getConnectors().telegramLink(partner.id, chat.ref, chat.label)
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
      const opts = {
        limit: Number(limit) || undefined,
        sinceDate: sinceDate || undefined,
      }
      const res = await getConnectors().telegramSync(partner.id, opts)
      if (res.added > 0) {
        setSyncAdded(res.added)
        if (isDemo) await onDemoSync('telegram', partner.id)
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
      await getConnectors().telegramDisconnect()
      await onStatusChanged()
    } catch (e) {
      setError(e instanceof Error ? italianMessage((e as any).code) : (e as any).message)
    } finally {
      setBusy(false)
    }
  }

  if (linked) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">Telegram</h2>
            <p className="text-sm text-muted">Collegata a {linked.chatLabel ?? 'Chat'}</p>
          </div>
          <Badge tone="ok">Ufficiale</Badge>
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

        <div>
          <button
            type="button"
            className="min-h-11 text-sm font-medium text-accent"
            onClick={() => setShowOptions((v) => !v)}
          >
            {showOptions ? 'Nascondi opzioni' : 'Altre opzioni'}
          </button>
          {showOptions ? (
            <div className="mt-2 space-y-3">
              <Field label="Ultimi N messaggi">
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </Field>
              <Field label="Da una data">
                <input
                  className={inputClass}
                  type="date"
                  value={sinceDate}
                  onChange={(e) => setSinceDate(e.target.value)}
                />
              </Field>
            </div>
          ) : null}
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
          Aggiornamento automatico ogni notte: nuovi messaggi analizzati, mai salvati.
        </p>
      </Card>
    )
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl text-ink">Telegram</h2>
        <Badge tone="ok">Ufficiale</Badge>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {connected ? (
        <div className="space-y-3">
          <Field label="Cerca chat Telegram">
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
              {chats.map((chat) => {
                const match = matchPartner(activePartners, { authors: [chat.label] })
                const recommended =
                  match.kind === 'one' && match.partner.id === partner.id
                return (
                  <button
                    key={chat.ref}
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 text-left text-sm text-ink hover:bg-line/30"
                    onClick={() => void linkChat(chat)}
                  >
                    <span className="truncate">{chat.label}</span>
                    {recommended ? <Badge tone="accent">Consigliata</Badge> : null}
                  </button>
                )
              })}
              {chats.length === 0 ? (
                <p className="text-sm text-muted">Nessuna chat trovata.</p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {stage === 'phone' ? (
            <>
              <Field label="Numero di telefono">
                <input
                  className={inputClass}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+39..."
                />
              </Field>
              <Button className="w-full" onClick={() => void sendCode()} disabled={busy || !phone.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Invia codice
              </Button>
            </>
          ) : null}

          {stage === 'code' ? (
            <>
              <Field label="Codice di verifica">
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="12345"
                />
              </Field>
              <Button className="w-full" onClick={() => void submitCode()} disabled={busy || !code.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Continua
              </Button>
            </>
          ) : null}

          {stage === 'password' ? (
            <>
              <Field label="Password 2FA">
                <input
                  className={inputClass}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password Telegram"
                />
              </Field>
              <Button className="w-full" onClick={() => void submitPassword()} disabled={busy || !password.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : null}
                Continua
              </Button>
            </>
          ) : null}
        </div>
      )}
    </Card>
  )
}

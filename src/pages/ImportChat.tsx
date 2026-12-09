import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { parseChat, buildChunks } from '../lib/whatsapp'
import { analysisToInboxRows } from '../lib/inbox'
import { takeSharedChat } from '../lib/shareTarget'
import { analyzeChunks, getChatAnalysisStatus } from '../lib/analyzeChat'
import { matchPartner, type Match } from '../lib/matchPartner'
import { normalize } from '../lib/analysis'
import { DEMO_CHAT, DEMO_CHAT_NOTE, DEMO_FILE_NAME } from '../lib/demoChat'
import type { ApplyContext } from '../lib/applyAnalysis'
import type { Partner } from '../types'
import { Button, Card, Field, Spinner, inputClass, textareaClass } from '../ui'
import { useData, usePartnerData } from '../state/data'
import { usePartner } from '../state/partner'

function namesMatch(hint: string, name: string): boolean {
  const n1 = normalize(hint).trim().toLowerCase()
  const n2 = normalize(name).trim().toLowerCase()
  if (!n1 || !n2) return false
  if (n1 === n2) return true
  const f1 = n1.split(/\s+/)[0]
  const f2 = n2.split(/\s+/)[0]
  if (f1.length < 3 || f2.length < 3) return false
  return f1.startsWith(f2) || f2.startsWith(f1)
}

interface ImportChatProps {
  compact?: boolean
  onFinished?: (partner: Partner) => void
}

export default function ImportChatPage({ compact = false, onFinished }: ImportChatProps) {
  const { activePartners, create } = usePartner()
  const { data, add } = useData()
  const navigate = useNavigate()
  const location = useLocation()
  const isIOS = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent)

  const [text, setText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [parsed, setParsed] = useState<ReturnType<typeof parseChat> | null>(null)
  const [match, setMatch] = useState<Match | null>(null)
  const [partner, setPartner] = useState<Partner | null>(null)
  const [authors, setAuthors] = useState<string[]>([])
  const [partnerAuthor, setPartnerAuthor] = useState<string | null>(null)
  const [showAuthorSelect, setShowAuthorSelect] = useState(false)
  const [suggestedName, setSuggestedName] = useState('')
  const [editableName, setEditableName] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [resultCount, setResultCount] = useState<number | null>(null)
  const [statusEnabled, setStatusEnabled] = useState<boolean | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [showManualText, setShowManualText] = useState(false)
  const [changePartner, setChangePartner] = useState(false)
  const [analyzedPartnerName, setAnalyzedPartnerName] = useState<string | null>(null)

  const latestDataRef = useRef(data)
  const autoRunAllowedRef = useRef(false)
  const autoRunRef = useRef<string | null>(null)
  const handleAnalyzeRef = useRef<() => Promise<void>>(async () => {})
  useEffect(() => {
    latestDataRef.current = data
  }, [data])

  useEffect(() => {
    let cancelled = false
    getChatAnalysisStatus()
      .then((v) => {
        if (!cancelled) setStatusEnabled(v)
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const partnerData = usePartnerData(partner?.id ?? '')

  const isShared = new URLSearchParams(location.search).get('shared') === '1'

  useEffect(() => {
    if (!isShared) return
    let cancelled = false
    ;(async () => {
      try {
        const shared = await takeSharedChat()
        if (cancelled || !shared) return
        handleContent(shared.text, shared.fileName)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Impossibile leggere la chat condivisa.')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isShared])

  const autoPickAuthor = (p: Partner, auths: string[]) => {
    const matching = auths.filter((a) => namesMatch(a, p.name))
    if (matching.length === 1) {
      setPartnerAuthor(matching[0])
      setShowAuthorSelect(false)
    } else {
      setPartnerAuthor(null)
      setShowAuthorSelect(true)
    }
  }

  const handleContent = (content: string, name: string | null) => {
    setAnalyzedPartnerName(null)
    autoRunAllowedRef.current = false
    autoRunRef.current = null
    setText(content)
    setFileName(name)
    const parsedChat = parseChat(content)
    const auths = parsedChat.authors.map((a) => a.name)
    setParsed(parsedChat)
    setAuthors(auths)
    const m = matchPartner(activePartners, { fileName: name ?? undefined, authors: auths })
    setMatch(m)
    if (m.kind === 'one') {
      setPartner(m.partner)
      autoPickAuthor(m.partner, auths)
      setChangePartner(false)
      autoRunAllowedRef.current = true
    } else if (m.kind === 'none') {
      setSuggestedName(m.suggestedName ?? '')
      setEditableName(m.suggestedName ?? '')
      setPartner(null)
      setChangePartner(false)
    } else {
      setPartner(null)
      setShowAuthorSelect(false)
    }
  }

  const handleFile = async (file: File) => {
    setError(null)
    const content = await file.text()
    handleContent(content, file.name)
  }

  const handleDemo = () => {
    handleContent(DEMO_CHAT, DEMO_FILE_NAME)
  }

  const handleManualText = (value: string) => {
    handleContent(value, null)
  }

  const handleSelectPartner = (p: Partner) => {
    setPartner(p)
    setMatch({ kind: 'one', partner: p })
    autoPickAuthor(p, authors)
    setChangePartner(false)
  }

  const handleCreateAndContinue = async () => {
    const name = editableName.trim()
    if (!name) return
    setError(null)
    try {
      await create(name)
      const waitForPartner = async (): Promise<Partner> => {
        for (let i = 0; i < 20; i++) {
          const found = latestDataRef.current.partners.find((p) => p.name === name)
          if (found) return found
          await new Promise((r) => setTimeout(r, 50))
        }
        throw new Error('Partner non trovato dopo la creazione')
      }
      const createdPartner = await waitForPartner()
      setPartner(createdPartner)
      setMatch({ kind: 'one', partner: createdPartner })
      autoPickAuthor(createdPartner, authors)
      setChangePartner(false)
      if (onFinished) onFinished(createdPartner)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Non sono riuscito a creare il partner.')
    }
  }

  const handleAnalyze = async () => {
    if (!partner || !parsed) return
    setAnalyzing(true)
    setError(null)
    setResultCount(null)
    setProgress(null)
    try {
      const chunks = buildChunks(parsed.messages, { partnerAuthor: partnerAuthor ?? '' })
      const analysis = await analyzeChunks(chunks, partner.name, (done, total) => {
        setProgress({ done, total })
      })

      const ctx: ApplyContext = {
        partner,
        dates: partnerData.importantDates,
        wishlist: partnerData.wishlistItems,
        places: partnerData.places,
        people: partnerData.people,
      }

      const rows = analysisToInboxRows(analysis, ctx, data.suggestions, 'import')
      for (const row of rows) {
        await add('suggestions', row)
      }

      setResultCount(rows.length)
      setAnalyzedPartnerName(partner.name)
      setText('')
      setFileName(null)
      setParsed(null)
      setAuthors([])
      setMatch(null)
      setPartner(null)
      setPartnerAuthor(null)
      setShowAuthorSelect(false)
      setSuggestedName('')
      setEditableName('')
      setChangePartner(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Non sono riuscito ad analizzare la chat.')
    } finally {
      setAnalyzing(false)
      setProgress(null)
    }
  }

  useEffect(() => {
    handleAnalyzeRef.current = handleAnalyze
  }, [handleAnalyze])

  useEffect(() => {
    if (!autoRunAllowedRef.current) return
    if (!partner || !parsed || match?.kind !== 'one' || showAuthorSelect || analyzing) return
    const key = `${partner.id}:${parsed.messages.length}`
    if (autoRunRef.current === key) return
    autoRunRef.current = key
    void handleAnalyzeRef.current()
  }, [partner, parsed, match, showAuthorSelect, analyzing])

  const isAnalyzeDisabled = loadingStatus || statusEnabled === false || analyzing || !partner || !parsed

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6 pb-28">
      {!compact ? (
        <header>
          <h1 className="font-display text-3xl text-ink">Importa chat</h1>
          <p className="text-sm text-muted">Trasforma una chat in suggerimenti per {partner ? partner.name : 'lei'}</p>
        </header>
      ) : null}

      {loadingStatus ? (
        <div className="flex items-center justify-center py-10">
          <Spinner className="h-6 w-6" />
        </div>
      ) : statusEnabled === false ? (
        <Card className="text-center">
          <p className="font-display text-xl text-ink">L'analisi non è attiva</p>
          <p className="mt-2 text-sm text-muted">Manca la chiave DeepSeek sul server (vedi README).</p>
        </Card>
      ) : (
        <>
          <Card>
            <div className="space-y-3">
              <Button variant="soft" className="w-full" onClick={handleDemo}>
                Usa la chat di esempio
              </Button>
              <p className="text-xs text-muted">{DEMO_CHAT_NOTE}</p>

              <label className="block">
                <span className="sr-only">Scegli il file della chat (.txt)</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void handleFile(file)
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full border border-dashed border-line"
                  onClick={() => document.querySelector<HTMLInputElement>('input[type=file]')?.click()}
                >
                  Scegli il file della chat (.txt)
                </Button>
              </label>

              <button
                type="button"
                className="text-sm text-accent underline"
                onClick={() => setShowManualText((v) => !v)}
              >
                Incolla testo
              </button>

              {showManualText ? (
                <textarea
                  className={textareaClass}
                  placeholder="Incolla qui il testo della chat..."
                  value={text}
                  onChange={(e) => handleManualText(e.target.value)}
                />
              ) : null}

              {fileName ? <p className="text-sm text-muted">File: {fileName}</p> : null}
            </div>
          </Card>

          <details open={isIOS} className="rounded-2xl border border-line bg-card p-3">
            <summary className="cursor-pointer text-sm font-medium text-muted">Dall'iPhone?</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>in WhatsApp apri la chat › nome › Esporta chat › Senza media;</li>
              <li>scegli «Salva su File»;</li>
              <li>torna qui e premi «Scegli il file».</li>
            </ol>
          </details>

          <Card className="text-sm text-muted">
            La chat non viene salvata. Resta sul tuo telefono finché non premi «Analizza»: poi un estratto viene inviato in modo sicuro al server per l'analisi con l'LLM e subito scartato. Salviamo solo ciò che confermi tu. Usa solo chat in cui sei coinvolto.
          </Card>

          {match ? (
            <div className="space-y-3">
              {match.kind === 'one' && !changePartner ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-card p-3">
                  <span className="text-sm text-ink">Chat con {match.partner.name}</span>
                  <Button variant="soft" size="sm" onClick={() => setChangePartner(true)}>
                    Cambia
                  </Button>
                </div>
              ) : null}

              {match.kind === 'ambiguous' && !changePartner ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted">A chi appartiene questa chat?</p>
                  <div className="flex flex-wrap gap-2">
                    {match.partners.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:bg-line/20"
                        onClick={() => handleSelectPartner(p)}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {match.kind === 'none' && !changePartner ? (
                <Card className="space-y-3">
                  <Field label="Nome della persona">
                    <input
                      className={inputClass}
                      value={editableName}
                      onChange={(e) => setEditableName(e.target.value)}
                    />
                  </Field>
                  <Button className="w-full" onClick={handleCreateAndContinue}>
                    Crea «{editableName || suggestedName}» e continua
                  </Button>
                </Card>
              ) : null}

              {changePartner ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted">Scegli un partner diverso</p>
                  <div className="flex flex-wrap gap-2">
                    {activePartners.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:bg-line/20"
                        onClick={() => handleSelectPartner(p)}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  {match?.kind === 'none' ? (
                    <Button variant="soft" size="sm" onClick={() => setChangePartner(false)}>
                      Torna alla creazione
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {showAuthorSelect && partner ? (
                <div className="space-y-1">
                  <label className="text-sm font-medium text-muted">Chi è {partner.name} nella chat?</label>
                  <select
                    className={inputClass}
                    value={partnerAuthor ?? ''}
                    onChange={(e) => setPartnerAuthor(e.target.value)}
                  >
                    <option value="">Seleziona...</option>
                    {authors.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}

          {partner && !analyzing ? (
            <Button className="w-full" onClick={handleAnalyze} disabled={isAnalyzeDisabled}>
              Analizza la chat
            </Button>
          ) : null}

          {analyzing ? (
            <div className="flex items-center justify-center gap-3 py-4">
              <Spinner className="h-6 w-6" />
              {progress ? (
                <span className="text-sm text-muted">
                  Analisi in corso: parte {progress.done} di {progress.total}
                </span>
              ) : (
                <span className="text-sm text-muted">Analisi in corso...</span>
              )}
            </div>
          ) : null}

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          {!compact && resultCount !== null ? (
            <Card className="text-center">
              <p className="font-display text-xl text-ink">
                {resultCount} novità per {analyzedPartnerName || 'lei'}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button onClick={() => navigate('/novita')}>Vedi le novità</Button>
                <Button variant="ghost" onClick={() => setResultCount(null)}>
                  Importa un'altra chat
                </Button>
              </div>
            </Card>
          ) : null}
        </>
      )}
    </div>
  )
}

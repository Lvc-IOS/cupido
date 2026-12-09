import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { ConnectorError, italianMessage } from './connectors'
import { getMockConnectorsApi } from './connectorsMock'

describe('italianMessage', () => {
  it('maps known codes to Italian sentences', () => {
    expect(italianMessage('invalid_code')).toBe('Codice non valido.')
    expect(italianMessage('wrong_password')).toBe('Password errata.')
    expect(italianMessage('flood_wait', 5)).toBe('Troppi tentativi: riprova tra 5 secondi.')
    expect(italianMessage('telegram_disabled')).toBe('Telegram non è configurato sul server.')
    expect(italianMessage('session')).toBe('Sessione scaduta: ricollega.')
    expect(italianMessage('network')).toBe('Errore di rete.')
  })

  it('uses generic fallback for unknown codes', () => {
    expect(italianMessage('unknown')).toBe('Qualcosa è andato storto. Riprova.')
  })
})

describe('connectorsMock telegram flow', () => {
  let api = getMockConnectorsApi()

  beforeEach(() => {
    vi.useFakeTimers()
    api = getMockConnectorsApi()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('accepts a phone number and then a normal code', async () => {
    const startPromise = api.telegramStart('+391234567')
    await vi.advanceTimersByTimeAsync(600)
    await startPromise

    const codePromise = api.telegramCode('12345')
    await vi.advanceTimersByTimeAsync(600)
    const codeResult = await codePromise

    expect(codeResult.status).toBe('connected')
    const statusPromise = api.getStatus()
    await vi.advanceTimersByTimeAsync(600)
    const status = await statusPromise
    expect(status.telegram.connected).toBe(true)
  })

  it('handles password flow when code is 00000', async () => {
    const startPromise = api.telegramStart('+391234567')
    await vi.advanceTimersByTimeAsync(600)
    await startPromise

    const codePromise = api.telegramCode('00000')
    await vi.advanceTimersByTimeAsync(600)
    const codeResult = await codePromise
    expect(codeResult.status).toBe('password_needed')

    const wrongPasswordPromise = api.telegramPassword('wrong')
    await vi.advanceTimersByTimeAsync(600)
    await expect(wrongPasswordPromise).rejects.toMatchObject({ code: 'wrong_password' })

    const goodPasswordPromise = api.telegramPassword('demo')
    await vi.advanceTimersByTimeAsync(600)
    const goodResult = await goodPasswordPromise
    expect(goodResult.status).toBe('connected')
  })

  it('returns chats and syncs with added count', async () => {
    const startPromise = api.telegramStart('+391234567')
    await vi.advanceTimersByTimeAsync(600)
    await startPromise
    const codePromise = api.telegramCode('54321')
    await vi.advanceTimersByTimeAsync(600)
    await codePromise

    const chatsPromise = api.telegramChats('giulia')
    await vi.advanceTimersByTimeAsync(600)
    const chats = await chatsPromise
    expect(chats).toHaveLength(1)
    expect(chats[0].ref).toBe('tg-1')

    const syncPromise = api.telegramSync('partner-1')
    await vi.advanceTimersByTimeAsync(600)
    const sync = await syncPromise
    expect(sync.added).toBe(3)
  })
})

describe('connectorsMock whatsapp flow', () => {
  let api = getMockConnectorsApi()

  beforeEach(() => {
    vi.useFakeTimers()
    api = getMockConnectorsApi()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('qr flow goes to connected after 4 seconds', async () => {
    const connectPromise = api.whatsappConnect('qr')
    await vi.advanceTimersByTimeAsync(600)
    const connectResult = await connectPromise
    expect(connectResult.state).toBe('qr')
    expect(connectResult.qr).toContain('data:image/svg+xml')

    const earlyStatePromise = api.whatsappState()
    await vi.advanceTimersByTimeAsync(600)
    const earlyState = await earlyStatePromise
    expect(earlyState.state).toBe('qr')

    await vi.advanceTimersByTimeAsync(4000)
    const lateStatePromise = api.whatsappState()
    await vi.advanceTimersByTimeAsync(600)
    const lateState = await lateStatePromise
    expect(lateState.state).toBe('connected')
    expect(lateState.qr).toBeUndefined()
  })

  it('code flow returns a pairing code and later connected', async () => {
    const connectPromise = api.whatsappConnect('code', '+391234567')
    await vi.advanceTimersByTimeAsync(600)
    const connectResult = await connectPromise
    expect(connectResult.state).toBe('code')
    expect(connectResult.pairingCode).toBe('ABCD-1234')

    await vi.advanceTimersByTimeAsync(4000)
    const statePromise = api.whatsappState()
    await vi.advanceTimersByTimeAsync(600)
    const state = await statePromise
    expect(state.state).toBe('connected')
    expect(state.pairingCode).toBeUndefined()
  })

  it('sync returns added 3', async () => {
    const syncPromise = api.whatsappSync('partner-1')
    await vi.advanceTimersByTimeAsync(600)
    const sync = await syncPromise
    expect(sync.added).toBe(3)
  })
})

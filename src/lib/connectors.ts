import { isDemo, getSupabase } from './supabase'
import { getMockConnectorsApi } from './connectorsMock'

export type Source = 'telegram' | 'whatsapp'

export interface ConnectorLink {
  partnerId: string
  chatLabel: string | null
  lastRunAt: string | null
  lastStatus: string | null
}

export interface ConnectorStatus {
  enabled: boolean
  connected: boolean
  links: ConnectorLink[]
}

export interface StatusResponse {
  telegram: ConnectorStatus
  whatsapp: ConnectorStatus
  nightlyHour: number
}

export interface ChatOption {
  ref: string
  label: string
}

export class ConnectorError extends Error {
  readonly code: string
  readonly retryAfter?: number

  constructor(code: string, retryAfter?: number) {
    super(italianMessage(code, retryAfter))
    this.name = 'ConnectorError'
    this.code = code
    this.retryAfter = retryAfter
  }
}

export function italianMessage(code: string, retryAfter?: number): string {
  switch (code) {
    case 'invalid_phone':
      return 'Numero di telefono non valido.'
    case 'invalid_code':
      return 'Codice non valido.'
    case 'code_expired':
      return 'Codice scaduto: richiedine uno nuovo.'
    case 'wrong_password':
      return 'Password errata.'
    case 'flood_wait':
    case 'rate_limited':
      return retryAfter
        ? `Troppi tentativi: riprova tra ${retryAfter} secondi.`
        : 'Troppi tentativi: riprova più tardi.'
    case 'busy':
      return 'Il server è occupato, riprova.'
    case 'telegram_disabled':
      return 'Telegram non è configurato sul server.'
    case 'session':
      return 'Sessione scaduta: ricollega.'
    case 'network':
      return 'Errore di rete.'
    case 'server_not_configured':
      return 'Server non configurato (vedi README).'
    default:
      return 'Qualcosa è andato storto. Riprova.'
  }
}

export interface ConnectorsApi {
  getStatus(): Promise<StatusResponse>
  telegramStart(phone: string): Promise<void>
  telegramCode(code: string): Promise<{ status: 'connected' | 'password_needed' }>
  telegramPassword(pw: string): Promise<{ status: 'connected' }>
  telegramChats(q?: string): Promise<ChatOption[]>
  telegramLink(partnerId: string, chatRef: string, chatLabel: string): Promise<void>
  telegramSync(partnerId: string, opts?: { limit?: number; sinceDate?: string }): Promise<{ added: number }>
  telegramDisconnect(): Promise<void>
  whatsappConnect(mode: 'qr' | 'code', phone?: string): Promise<{ state: string; qr?: string; pairingCode?: string }>
  whatsappState(): Promise<{ state: string; qr?: string; pairingCode?: string }>
  whatsappChats(q?: string): Promise<ChatOption[]>
  whatsappLink(partnerId: string, chatRef: string, chatLabel: string): Promise<void>
  whatsappSync(partnerId: string): Promise<{ added: number }>
  whatsappDisconnect(): Promise<void>
}

export const connectorsAvailable: boolean =
  isDemo || Boolean(import.meta.env.VITE_SERVER_URL)

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const serverUrl = import.meta.env.VITE_SERVER_URL
  if (!serverUrl) {
    throw new ConnectorError('server_not_configured')
  }

  const {
    data: { session },
  } = await getSupabase().auth.getSession()
  const token = session?.access_token
  if (!token) {
    throw new ConnectorError('unauthorized')
  }

  let res: Response
  try {
    res = await fetch(`${serverUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string> | undefined),
        Authorization: `Bearer ${token}`,
      },
    })
  } catch {
    throw new ConnectorError('network')
  }

  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const errorCode = typeof body?.error === 'string' ? body.error : 'unknown'
    throw new ConnectorError(errorCode, typeof body?.retryAfter === 'number' ? body.retryAfter : undefined)
  }

  return body as T
}

function unimplementedApi(): ConnectorsApi {
  const throwNotConfigured = () => {
    throw new ConnectorError('server_not_configured')
  }
  return {
    getStatus: throwNotConfigured,
    telegramStart: throwNotConfigured,
    telegramCode: throwNotConfigured,
    telegramPassword: throwNotConfigured,
    telegramChats: throwNotConfigured,
    telegramLink: throwNotConfigured,
    telegramSync: throwNotConfigured,
    telegramDisconnect: throwNotConfigured,
    whatsappConnect: throwNotConfigured,
    whatsappState: throwNotConfigured,
    whatsappChats: throwNotConfigured,
    whatsappLink: throwNotConfigured,
    whatsappSync: throwNotConfigured,
    whatsappDisconnect: throwNotConfigured,
  }
}

function realApi(): ConnectorsApi {
  return {
    getStatus: () => apiFetch<StatusResponse>('/status'),
    telegramStart: (phone: string) =>
      apiFetch<void>('/telegram/login/start', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      }),
    telegramCode: (code: string) =>
      apiFetch<{ status: 'connected' | 'password_needed' }>('/telegram/login/code', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    telegramPassword: (pw: string) =>
      apiFetch<{ status: 'connected' }>('/telegram/login/password', {
        method: 'POST',
        body: JSON.stringify({ password: pw }),
      }),
    telegramChats: (q?: string) =>
      apiFetch<{ chats: ChatOption[] }>(`/telegram/chats${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(
        (data) => data.chats,
      ),
    telegramLink: (partnerId: string, chatRef: string, chatLabel: string) =>
      apiFetch<void>('/telegram/link', {
        method: 'POST',
        body: JSON.stringify({ partnerId, chatRef, chatLabel }),
      }),
    telegramSync: (partnerId: string, opts?: { limit?: number; sinceDate?: string }) =>
      apiFetch<{ added: number }>('/telegram/sync', {
        method: 'POST',
        body: JSON.stringify({ partnerId, ...(opts ?? {}) }),
      }),
    telegramDisconnect: () =>
      apiFetch<void>('/telegram/disconnect', { method: 'POST' }),
    whatsappConnect: (mode: 'qr' | 'code', phone?: string) =>
      apiFetch<{ state: string; qr?: string; pairingCode?: string }>('/whatsapp/connect', {
        method: 'POST',
        body: JSON.stringify({ mode, ...(phone ? { phone } : {}) }),
      }),
    whatsappState: () =>
      apiFetch<{ state: string; qr?: string; pairingCode?: string }>('/whatsapp/state'),
    whatsappChats: (q?: string) =>
      apiFetch<{ chats: ChatOption[] }>(`/whatsapp/chats${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(
        (data) => data.chats,
      ),
    whatsappLink: (partnerId: string, chatRef: string, chatLabel: string) =>
      apiFetch<void>('/whatsapp/link', {
        method: 'POST',
        body: JSON.stringify({ partnerId, chatRef, chatLabel }),
      }),
    whatsappSync: (partnerId: string) =>
      apiFetch<{ added: number }>('/whatsapp/sync', {
        method: 'POST',
        body: JSON.stringify({ partnerId }),
      }),
    whatsappDisconnect: () =>
      apiFetch<void>('/whatsapp/disconnect', { method: 'POST' }),
  }
}

const mockApi = getMockConnectorsApi()

export function getConnectors(): ConnectorsApi {
  if (isDemo) {
    return mockApi
  }
  if (!import.meta.env.VITE_SERVER_URL) {
    return unimplementedApi()
  }
  return realApi()
}

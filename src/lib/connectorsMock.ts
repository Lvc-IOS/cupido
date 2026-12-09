import type { ConnectorsApi, ChatOption, ConnectorStatus, StatusResponse } from './connectors'
import { ConnectorError } from './connectors'

// Mock delay in milliseconds, long enough to feel realistic but short enough for tests.
const DELAY_MS = 600
const CONNECT_TIMEOUT_MS = 4000

const delay = (ms: number = DELAY_MS): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

interface LinkedChat {
  partnerId: string
  chatRef: string
  chatLabel: string | null
  lastRunAt: string | null
  lastStatus: string | null
}

const telegramChats: ChatOption[] = [
  { ref: 'tg-1', label: 'Giulia Rossi' },
  { ref: 'tg-2', label: 'Martina Bianchi' },
  { ref: 'tg-3', label: 'Mamma' },
]

const whatsappChats: ChatOption[] = [
  { ref: 'wa-1', label: 'Giulia Rossi' },
  { ref: 'wa-2', label: 'Martina Bianchi' },
  { ref: 'wa-3', label: 'Mamma' },
]

function fakeQrDataUrl(): string {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">' +
    '<rect width="160" height="160" fill="white"/>' +
    '<rect x="20" y="20" width="120" height="120" fill="black"/>' +
    '<rect x="40" y="40" width="80" height="80" fill="white"/>' +
    '<rect x="60" y="60" width="40" height="40" fill="black"/>' +
    '<rect x="80" y="80" width="0" height="0" fill="white"/>' +
    '</svg>'
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

interface MockState {
  telegram: {
    connected: boolean
    pendingPassword: boolean
    phone: string | null
    linked: Map<string, LinkedChat>
  }
  whatsapp: {
    state: string
    qr?: string
    pairingCode?: string
    linked: Map<string, LinkedChat>
    timeout?: ReturnType<typeof setTimeout>
  }
}

function createMockState(): MockState {
  return {
    telegram: {
      connected: false,
      pendingPassword: false,
      phone: null,
      linked: new Map(),
    },
    whatsapp: {
      state: 'idle',
      linked: new Map(),
    },
  }
}

function buildMockConnectorsApi(): ConnectorsApi {
  const state = createMockState()

  const toLinks = (linked: Map<string, LinkedChat>): ConnectorStatus['links'] =>
    Array.from(linked.values()).map((link) => ({
      partnerId: link.partnerId,
      chatLabel: link.chatLabel,
      lastRunAt: link.lastRunAt,
      lastStatus: link.lastStatus,
    }))

  return {
    async getStatus(): Promise<StatusResponse> {
      await delay()
      return {
        telegram: {
          enabled: true,
          connected: state.telegram.connected,
          links: toLinks(state.telegram.linked),
        },
        whatsapp: {
          enabled: true,
          connected: state.whatsapp.state === 'connected',
          links: toLinks(state.whatsapp.linked),
        },
        nightlyHour: 20,
      }
    },

    async telegramStart(phone: string): Promise<void> {
      await delay()
      state.telegram.phone = phone
      state.telegram.connected = false
      state.telegram.pendingPassword = false
    },

    async telegramCode(code: string): Promise<{ status: 'connected' | 'password_needed' }> {
      await delay()
      if (code === '00000') {
        state.telegram.pendingPassword = true
        return { status: 'password_needed' }
      }
      state.telegram.connected = true
      state.telegram.pendingPassword = false
      return { status: 'connected' }
    },

    async telegramPassword(pw: string): Promise<{ status: 'connected' }> {
      await delay()
      if (!state.telegram.pendingPassword) {
        throw new ConnectorError('session')
      }
      if (pw !== 'demo') {
        throw new ConnectorError('wrong_password')
      }
      state.telegram.connected = true
      state.telegram.pendingPassword = false
      return { status: 'connected' }
    },

    async telegramChats(q?: string): Promise<ChatOption[]> {
      await delay()
      const query = q?.trim().toLowerCase()
      if (!query) return telegramChats
      return telegramChats.filter((chat) => chat.label.toLowerCase().includes(query))
    },

    async telegramLink(partnerId: string, chatRef: string, chatLabel: string): Promise<void> {
      await delay()
      state.telegram.linked.set(partnerId, {
        partnerId,
        chatRef,
        chatLabel,
        lastRunAt: null,
        lastStatus: null,
      })
    },

    async telegramSync(
      _partnerId: string,
      _opts?: { limit?: number; sinceDate?: string },
    ): Promise<{ added: number }> {
      await delay()
      return { added: 3 }
    },

    async telegramDisconnect(): Promise<void> {
      await delay()
      state.telegram.connected = false
      state.telegram.pendingPassword = false
      state.telegram.phone = null
      state.telegram.linked.clear()
    },

    async whatsappConnect(
      mode: 'qr' | 'code',
      _phone?: string,
    ): Promise<{ state: string; qr?: string; pairingCode?: string }> {
      await delay()
      if (mode === 'qr') {
        state.whatsapp.state = 'qr'
        state.whatsapp.qr = fakeQrDataUrl()
        state.whatsapp.pairingCode = undefined
        if (state.whatsapp.timeout) clearTimeout(state.whatsapp.timeout)
        state.whatsapp.timeout = setTimeout(() => {
          state.whatsapp.state = 'connected'
          state.whatsapp.qr = undefined
          state.whatsapp.pairingCode = undefined
        }, CONNECT_TIMEOUT_MS)
        return { state: 'qr', qr: state.whatsapp.qr }
      }

      state.whatsapp.state = 'code'
      state.whatsapp.pairingCode = 'ABCD-1234'
      state.whatsapp.qr = undefined
      if (state.whatsapp.timeout) clearTimeout(state.whatsapp.timeout)
      state.whatsapp.timeout = setTimeout(() => {
        state.whatsapp.state = 'connected'
        state.whatsapp.pairingCode = undefined
        state.whatsapp.qr = undefined
      }, CONNECT_TIMEOUT_MS)
      return { state: 'code', pairingCode: state.whatsapp.pairingCode }
    },

    async whatsappState(): Promise<{ state: string; qr?: string; pairingCode?: string }> {
      await delay()
      return {
        state: state.whatsapp.state,
        qr: state.whatsapp.qr,
        pairingCode: state.whatsapp.pairingCode,
      }
    },

    async whatsappChats(q?: string): Promise<ChatOption[]> {
      await delay()
      const query = q?.trim().toLowerCase()
      if (!query) return whatsappChats
      return whatsappChats.filter((chat) => chat.label.toLowerCase().includes(query))
    },

    async whatsappLink(partnerId: string, chatRef: string, chatLabel: string): Promise<void> {
      await delay()
      state.whatsapp.linked.set(partnerId, {
        partnerId,
        chatRef,
        chatLabel,
        lastRunAt: null,
        lastStatus: null,
      })
    },

    async whatsappSync(_partnerId: string): Promise<{ added: number }> {
      await delay()
      return { added: 3 }
    },

    async whatsappDisconnect(): Promise<void> {
      await delay()
      if (state.whatsapp.timeout) clearTimeout(state.whatsapp.timeout)
      state.whatsapp.state = 'idle'
      state.whatsapp.qr = undefined
      state.whatsapp.pairingCode = undefined
      state.whatsapp.linked.clear()
    },
  }
}

export const getMockConnectorsApi = (): ConnectorsApi => buildMockConnectorsApi()

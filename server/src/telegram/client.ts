import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'
import { Api } from 'telegram'
import type { ChatMessage } from '../../../src/lib/whatsapp'
import { config } from '../config'

function telegramCredentials(): { apiId: number; apiHash: string } {
  const apiIdRaw = config.telegramApiId
  const apiHash = config.telegramApiHash
  if (!apiIdRaw || !apiHash) throw new Error('telegram_disabled')
  return { apiId: Number(apiIdRaw), apiHash }
}

export interface TgChat {
  ref: string
  label: string
  lastMessageDate: string | null
}

export interface TgClientSendCodeResult {
  phoneCodeHash: string
}

export interface TgClientFetchOptions {
  chatRef: string
  limit?: number
  sinceDate?: string
  minId?: number
}

export interface TgClientFetchResult {
  messages: ChatMessage[]
  lastId: number | null
}

export interface TgClient {
  connect: () => Promise<void>
  sendCode: (phone: string) => Promise<TgClientSendCodeResult>
  signIn: (
    input: { phone: string; phoneCodeHash: string; code: string },
  ) => Promise<'ok' | 'password_needed'>
  signInPassword: (password: string) => Promise<void>
  listChats: (q?: string) => Promise<TgChat[]>
  fetchMessages: (options: TgClientFetchOptions) => Promise<TgClientFetchResult>
  exportSession: () => Promise<string>
  logOut: () => Promise<void>
  disconnect: () => Promise<void>
}

function toDateString(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10)
}

function toTimeString(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(11, 16)
}

function isUser(entity: unknown): entity is Api.User {
  return entity instanceof Api.User
}

function getChatLabel(entity: Api.User | unknown): string {
  if (!isUser(entity)) return ''
  const parts = [entity.firstName, entity.lastName].filter(Boolean)
  const full = parts.join(' ').trim()
  if (full) return full
  return entity.username || `user_${entity.id}`
}

export function createGramClient(sessionString = ''): TgClient {
  const creds = telegramCredentials()
  const client = new TelegramClient(
    new StringSession(sessionString),
    creds.apiId,
    creds.apiHash,
    { connectionRetries: 3 },
  )

  return {
    async connect(): Promise<void> {
      await client.connect()
    },

    async sendCode(phone: string): Promise<TgClientSendCodeResult> {
      const creds = telegramCredentials()
      const result = await client.sendCode(
        { apiId: creds.apiId, apiHash: creds.apiHash },
        phone,
      )
      return { phoneCodeHash: String(result.phoneCodeHash) }
    },

    async signIn(input: {
      phone: string
      phoneCodeHash: string
      code: string
    }): Promise<'ok' | 'password_needed'> {
      try {
        await client.invoke(
          new Api.auth.SignIn({
            phoneNumber: input.phone,
            phoneCodeHash: input.phoneCodeHash,
            phoneCode: input.code,
          }),
        )
        return 'ok'
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('SESSION_PASSWORD_NEEDED')) {
          return 'password_needed'
        }
        throw err
      }
    },

    async signInPassword(password: string): Promise<void> {
      const creds = telegramCredentials()
      await client.signInWithPassword(
        { apiId: creds.apiId, apiHash: creds.apiHash },
        {
          password: async () => password,
          onError: (err) => {
            throw err
          },
        },
      )
    },

    async listChats(q?: string): Promise<TgChat[]> {
      const dialogs = (await client.getDialogs({})) as any[]
      const out: TgChat[] = []

      for (const dialog of dialogs) {
        const d = dialog as any
        const entity = d.entity
        if (!entity || entity.bot || entity.className !== 'User') continue

        const ref = String(entity.id)
        const label = [entity.firstName, entity.lastName]
          .filter(Boolean)
          .join(' ')
          .trim()
        const displayLabel = label || entity.username || `user_${entity.id}`

        if (q && !displayLabel.toLowerCase().includes(q.toLowerCase())) continue

        const lastMessageDate = d.message?.date
          ? new Date(d.message.date * 1000).toISOString()
          : null

        out.push({ ref, label: displayLabel, lastMessageDate })
      }

      return out
    },

    async fetchMessages(
      options: TgClientFetchOptions,
    ): Promise<TgClientFetchResult> {
      const entity = await client.getInputEntity(options.chatRef)
      const limit = options.limit ?? 500
      const fetchOptions: Record<string, unknown> = { limit }
      if (options.minId != null) fetchOptions.minId = options.minId

      const raw = (await client.getMessages(entity, fetchOptions)) as any
      const rawMessages: any[] = Array.isArray(raw) ? raw : raw.messages ?? []

      const label = getChatLabel(entity)

      const sinceSeconds = options.sinceDate
        ? new Date(options.sinceDate).getTime() / 1000
        : undefined

      const validMessages = rawMessages
        .filter((msg) => msg.className !== 'MessageService' && msg.date != null)
        .filter((msg) => {
          if (!sinceSeconds) return true
          return Number(msg.date) >= sinceSeconds
        })
        .sort((a, b) => {
          const aTime = Number(a.date ?? 0)
          const bTime = Number(b.date ?? 0)
          return aTime - bTime
        })

      const messages: ChatMessage[] = []
      let lastId: number | null = null

      for (const msg of validMessages) {
        if (msg.id != null) {
          const msgId = Number(msg.id)
          if (lastId === null || msgId > lastId) lastId = msgId
        }

        const text = (msg.message ?? msg.text ?? '')
          .trim()
          .replace(/\u0000/g, '')

        if (!text) continue

        const out = msg.out === true
        const author = out ? 'Io' : label
        const date = new Date(Number(msg.date) * 1000)

        messages.push({
          date: date.toISOString().slice(0, 10),
          time: date.toISOString().slice(11, 16),
          author,
          text,
        })
      }

      return { messages, lastId }
    },

    async exportSession(): Promise<string> {
      return (client.session.save() as unknown) as string
    },

    async logOut(): Promise<void> {
      await client.invoke(new Api.auth.LogOut())
    },

    async disconnect(): Promise<void> {
      await client.disconnect()
    },
  }
}

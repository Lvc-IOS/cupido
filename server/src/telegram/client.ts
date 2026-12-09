import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'
import { Api } from 'telegram'
import type { ChatMessage } from '../../src/lib/whatsapp'
import { config } from '../config'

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
  const client = new TelegramClient(
    new StringSession(sessionString),
    config.TELEGRAM_API_ID,
    config.TELEGRAM_API_HASH,
    { connectionRetries: 3 },
  )

  return {
    async connect(): Promise<void> {
      await client.connect()
    },

    async sendCode(phone: string): Promise<TgClientSendCodeResult> {
      const result = await client.sendCode(
        { apiId: config.TELEGRAM_API_ID, apiHash: config.TELEGRAM_API_HASH },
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
      await client.signInWithPassword(
        { apiId: config.TELEGRAM_API_ID, apiHash: config.TELEGRAM_API_HASH },
        {
          password: async () => password,
          onError: (err) => {
            throw err
          },
        },
      )
    },

    async listChats(q?: string): Promise<TgChat[]> {
      const result = await client.getDialogs({})
      const dialogs: any[] = result.dialogs ?? result ?? []
      const users: any[] = result.users ?? []
      const out: TgChat[] = []

      for (const d of dialogs) {
        let entity: Api.User | null = null

        if (d.entity && isUser(d.entity)) {
          entity = d.entity as Api.User
        } else {
          const peerId = d.id ?? d.peer?.userId ?? d.peer?.chatId
          const found = users.find((u) => u.id === peerId)
          if (found && isUser(found)) entity = found as Api.User
        }

        if (!entity || entity.bot) continue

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
      if (options.sinceDate) {
        fetchOptions.offsetDate = Math.floor(
          new Date(options.sinceDate).getTime() / 1000,
        )
      }

      const raw = await client.getMessages(entity, fetchOptions)
      const rawMessages: any[] = Array.isArray(raw) ? raw : raw.messages

      const label = getChatLabel(entity)

      const messages: ChatMessage[] = []
      let lastId: number | null = null

      for (const msg of rawMessages) {
        if (msg.id != null) {
          const msgId = Number(msg.id)
          if (lastId === null || msgId > lastId) lastId = msgId
        }

        if (msg.className === 'MessageService') continue

        const text = (msg.message ?? msg.text ?? '')
          .trim()
          .replace(/\u0000/g, '')

        if (!text) continue

        const out = msg.out === true
        const author = out ? 'Io' : label

        messages.push({
          date: toDateString(msg.date),
          time: toTimeString(msg.date),
          author,
          text,
        })
      }

      return { messages, lastId }
    },

    async exportSession(): Promise<string> {
      return client.session.save()
    },

    async logOut(): Promise<void> {
      await client.invoke(new Api.auth.LogOut())
    },

    async disconnect(): Promise<void> {
      await client.disconnect()
    },
  }
}

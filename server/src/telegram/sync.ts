import { loadSession, updateLink } from '../db'
import { analyzeMessages } from '../pipeline'
import { createGramClient } from './client'
import { registerSync } from '../scheduler'
import type { ChatMessage } from '../../../src/lib/whatsapp'

interface TelegramSyncLink {
  id: string
  partner_id: string
  chat_ref: string
  chat_label?: string | null
  cursor?: string | null
}

interface SyncOptions {
  limit?: number
  sinceDate?: string
}

export async function syncTelegramLink(
  userId: string,
  link: TelegramSyncLink,
  opts: SyncOptions = {},
): Promise<{ added: number }> {
  const sessionRow = await loadSession(userId, 'telegram')
  if (!sessionRow) {
    throw new Error('session')
  }

  const sessionString = sessionRow.session as string
  const client = createGramClient(sessionString)
  await client.connect()

  try {
    const minId = link.cursor ? Number(link.cursor) : undefined
    const limit = Math.min(Math.max(opts.limit ?? 500, 1), 2000)

    const { messages, lastId } = await client.fetchMessages({
      chatRef: link.chat_ref,
      limit,
      sinceDate: opts.sinceDate,
      minId,
    })

    if (messages.length === 0) {
      await updateLink(link.id, {
        lastRunAt: new Date().toISOString(),
        lastStatus: 'ok',
      })
      return { added: 0 }
    }

    const { added } = await analyzeMessages(
      userId,
      link.partner_id,
      messages as ChatMessage[],
      link.chat_label || '',
      'telegram',
    )

    await updateLink(link.id, {
      cursor: lastId !== null ? String(lastId) : undefined,
      lastRunAt: new Date().toISOString(),
      lastStatus: 'ok',
    })

    return { added }
  } finally {
    await client.disconnect().catch(() => {})
  }
}

registerSync('telegram', syncTelegramLink)

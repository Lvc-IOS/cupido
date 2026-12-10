import { registerSync } from '../scheduler'
import { analyzeMessages } from '../pipeline'
import { getOrCreate, type BufferedMsg } from './socket'
import type { ChatMessage } from '../../../src/lib/whatsapp'

interface WhatsappSyncLink {
  id: string
  partner_id: string
  chat_ref: string
  chat_label?: string | null
  cursor?: string | null
}

export async function syncWhatsappLink(
  userId: string,
  link: WhatsappSyncLink,
): Promise<{ added: number }> {
  const manager = await getOrCreate(userId)

  const chatJid = link.chat_ref
  const buffered = manager.buffer.get(chatJid) ?? []
  const cursor = link.cursor ? Number(link.cursor) : 0

  const newMessages = buffered
    .filter((msg) => msg.timestamp > cursor)
    .sort((a, b) => a.timestamp - b.timestamp)

  if (newMessages.length === 0) {
    const { updateLink } = await import('../db')
    await updateLink(link.id, {
      lastRunAt: new Date().toISOString(),
      lastStatus: 'ok:empty',
    })
    return { added: 0 }
  }

  const mapped: ChatMessage[] = newMessages.map((msg: BufferedMsg) => ({
    date: new Date(msg.timestamp).toISOString().slice(0, 10),
    time: new Date(msg.timestamp).toISOString().slice(11, 16),
    author: msg.fromMe ? 'Io' : link.chat_label || chatJid,
    text: msg.body,
  }))

  const { added } = await analyzeMessages(
    userId,
    link.partner_id,
    mapped,
    link.chat_label || '',
    'whatsapp',
  )

  const newestTimestamp = newMessages[newMessages.length - 1].timestamp

  const remaining = buffered.filter((msg) => msg.timestamp > newestTimestamp)
  manager.buffer.set(chatJid, remaining)

  const { updateLink } = await import('../db')
  await updateLink(link.id, {
    cursor: String(newestTimestamp),
    lastRunAt: new Date().toISOString(),
    lastStatus: added > 0 ? 'ok' : 'ok:empty',
  })

  return { added }
}

registerSync('whatsapp', syncWhatsappLink)

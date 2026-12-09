import { makeWASocket, DisconnectReason } from '@whiskeysockets/baileys'
import { toDataURL } from 'qrcode'
import { useEncryptedAuthState } from './authState'
import { getLinks, loadSession, deleteSession } from '../db'
import { isWhatsappEnabled } from '../config'

export type WhatsAppConnectionState =
  | 'idle'
  | 'qr'
  | 'code'
  | 'connecting'
  | 'connected'
  | 'closed'

export interface BufferedMsg {
  id: string
  timestamp: number
  body: string
  fromMe: boolean
}

export interface WhatsAppManager {
  userId: string
  state: WhatsAppConnectionState
  qr?: string
  pairingCode?: string
  chats: Map<string, { jid: string; label: string }>
  buffer: Map<string, BufferedMsg[]>
  linkedJids: Set<string>
  sock?: any
  connect: (mode: 'qr' | 'code', phone?: string) => Promise<void>
  requestPairingCode: (phone: string) => Promise<string | undefined>
  logout: () => Promise<void>
  addLinkedJid: (jid: string) => void
  pendingPairingPhone?: string
}

const managers = new Map<string, WhatsAppManager>()

const silentLogger = {
  child: () => silentLogger,
  level: 'silent',
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
  trace: () => {},
  fatal: () => {},
} as any

export async function getOrCreate(userId: string): Promise<WhatsAppManager> {
  const existing = managers.get(userId)
  if (existing) return existing

  const manager: WhatsAppManager = {
    userId,
    state: 'idle',
    chats: new Map(),
    buffer: new Map(),
    linkedJids: new Set(),
    pendingPairingPhone: undefined,
    sock: undefined,
    connect: async (mode, phone) => {
      await ensureSocket(manager, mode, phone)
    },
    requestPairingCode: async (phone) => {
      manager.pendingPairingPhone = phone
      if (!manager.sock) {
        await ensureSocket(manager, 'code', phone)
      }
      // The code will be requested when the socket emits its QR.
      return undefined
    },
    logout: async () => {
      if (manager.sock) {
        try {
          await manager.sock.logout()
        } catch {
          // best effort
        }
      }
      await deleteSession(manager.userId, 'whatsapp')
      manager.state = 'idle'
      manager.qr = undefined
      manager.pairingCode = undefined
      manager.sock = undefined
      manager.chats.clear()
      manager.buffer.clear()
      manager.linkedJids.clear()
    },
    addLinkedJid: (jid) => {
      manager.linkedJids.add(jid)
    },
  }

  managers.set(userId, manager)

  const links = await getLinks(userId, 'whatsapp')
  for (const link of links) {
    manager.linkedJids.add(link.chat_ref)
  }

  return manager
}

export function getManager(userId: string): WhatsAppManager | undefined {
  return managers.get(userId)
}

export async function connectWhatsapp(
  userId: string,
  mode: 'qr' | 'code',
  phone?: string,
): Promise<WhatsAppManager> {
  const manager = await getOrCreate(userId)
  await manager.connect(mode, phone)
  return manager
}

export async function reconnectWhatsappSessions(): Promise<void> {
  if (!isWhatsappEnabled) return

  const userIds = await import('../db').then((m) => m.listUsersWithLinks())
  await Promise.all(
    userIds.map(async (userId) => {
      const links = await getLinks(userId, 'whatsapp')
      if (links.length === 0) return

      const session = await loadSession(userId, 'whatsapp')
      if (!session) return

      const manager = await getOrCreate(userId)
      // Initial connect: if stored creds are valid, socket becomes connected on its own.
      // If not, normal QR/code flow will be available through the API.
      await ensureSocket(manager, 'qr')
    }),
  )
}

export function listWhatsappChats(
  userId: string,
  q: string,
): { ref: string; label: string }[] {
  const manager = managers.get(userId)
  if (!manager) return []

  const query = q.trim().toLowerCase()
  return [...manager.chats.values()]
    .filter((chat) => {
      if (!query) return true
      return (
        chat.jid.toLowerCase().includes(query) ||
        chat.label.toLowerCase().includes(query)
      )
    })
    .slice(0, 50)
    .map((chat) => ({ ref: chat.jid, label: chat.label }))
}

export function getWhatsappState(
  userId: string,
): {
  state: WhatsAppConnectionState
  qr?: string
  pairingCode?: string
} {
  const manager = managers.get(userId)
  if (!manager) return { state: 'idle' }
  return {
    state: manager.state,
    qr: manager.qr,
    pairingCode: manager.pairingCode,
  }
}

export async function disconnectWhatsapp(userId: string): Promise<void> {
  const manager = managers.get(userId)
  if (manager) {
    await manager.logout()
    managers.delete(userId)
  } else {
    await deleteSession(userId, 'whatsapp')
  }
}

async function ensureSocket(
  manager: WhatsAppManager,
  mode: 'qr' | 'code',
  phone?: string,
): Promise<void> {
  if (manager.sock) return

  const { state, saveCreds } = await useEncryptedAuthState(manager.userId)
  const sock = makeWASocket({
    auth: state as any,
    printQRInTerminal: false,
    syncFullHistory: true,
    browser: ['Cupido', 'Chrome', '1.0'],
    logger: silentLogger,
  })

  manager.sock = sock
  manager.state = 'connecting'

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async (update: any) => {
    if (update.qr) {
      manager.qr = await toDataURL(update.qr)
      manager.pairingCode = undefined
      manager.state = 'qr'

      if (manager.pendingPairingPhone) {
        const phone = manager.pendingPairingPhone
        manager.pendingPairingPhone = undefined
        try {
          const code = await sock.requestPairingCode(phone)
          manager.pairingCode = code
          manager.state = 'code'
        } catch (err) {
          // Ignore pairing errors here; the normal QR flow is still available.
          manager.state = 'qr'
        }
      }
    } else if (update.connection === 'open') {
      manager.state = 'connected'
      manager.qr = undefined
      manager.pairingCode = undefined
    } else if (update.connection === 'close') {
      const statusCode = update.lastDisconnect?.error?.output?.statusCode ?? 0
      const loggedOut = statusCode === DisconnectReason.loggedOut
      manager.state = 'closed'
      manager.sock = undefined

      if (loggedOut) {
        await deleteSession(manager.userId, 'whatsapp')
        manager.state = 'idle'
        manager.qr = undefined
        manager.pairingCode = undefined
        manager.chats.clear()
        manager.buffer.clear()
      } else {
        setTimeout(() => {
          if (managers.get(manager.userId) === manager) {
            void ensureSocket(manager, mode, phone)
          }
        }, 5000)
      }
    }
  })

  sock.ev.on('messaging-history.set', (payload: any) => {
    const addChat = (chat: any) => {
      const id = chat?.id || chat?.jid
      if (!id?.endsWith('@s.whatsapp.net')) return
      manager.chats.set(id, {
        jid: id,
        label: chat?.name || chat?.notify || chat?.label || id,
      })
    }

    if (Array.isArray(payload?.chats)) {
      for (const chat of payload.chats) addChat(chat)
    }
    if (Array.isArray(payload?.contacts)) {
      for (const contact of payload.contacts) addChat(contact)
    }

    const messages = Array.isArray(payload?.messages) ? payload.messages : []
    for (const msg of messages) {
      const remoteJid = msg?.key?.remoteJid
      if (!remoteJid?.endsWith('@s.whatsapp.net')) continue
      if (!manager.linkedJids.has(remoteJid)) continue

      const body =
        msg?.message?.conversation ||
        msg?.message?.extendedTextMessage?.text ||
        ''
      if (!body) continue

      const timestamp = Number(msg?.messageTimestamp ?? 0) * 1000
      const buffered: BufferedMsg = {
        id: msg?.key?.id ?? `${remoteJid}-${timestamp}`,
        timestamp,
        body,
        fromMe: Boolean(msg?.key?.fromMe),
      }

      const arr = manager.buffer.get(remoteJid) ?? []
      arr.push(buffered)
      if (arr.length > 5000) arr.shift()
      manager.buffer.set(remoteJid, arr)
    }
  })

  const upsertChats = (chats: any[]) => {
    for (const chat of chats) {
      const id = chat?.id
      if (!id?.endsWith('@s.whatsapp.net')) continue
      manager.chats.set(id, {
        jid: id,
        label: chat?.name || chat?.notify || chat?.label || id,
      })
    }
  }

  sock.ev.on('chats.upsert', upsertChats)
  sock.ev.on('chats.update', upsertChats)

  sock.ev.on('contacts.upsert', (contacts: any[]) => {
    for (const contact of contacts) {
      if (contact.id?.endsWith('@s.whatsapp.net')) {
        manager.chats.set(contact.id, {
          jid: contact.id,
          label: contact.name || contact.notify || contact.id,
        })
      }
    }
  })

  sock.ev.on('messages.upsert', (update: any) => {
    if (update.type !== 'notify') return
    for (const msg of update.messages) {
      const remoteJid = msg.key?.remoteJid
      if (!remoteJid?.endsWith('@s.whatsapp.net')) continue
      if (!manager.linkedJids.has(remoteJid)) continue

      const body =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        ''
      if (!body) continue

      const timestamp = Number(msg.messageTimestamp ?? 0) * 1000
      const buffered: BufferedMsg = {
        id: msg.key?.id ?? `${remoteJid}-${timestamp}`,
        timestamp,
        body,
        fromMe: Boolean(msg.key?.fromMe),
      }

      const arr = manager.buffer.get(remoteJid) ?? []
      arr.push(buffered)
      if (arr.length > 5000) arr.shift()
      manager.buffer.set(remoteJid, arr)
    }
  })

  if (mode === 'code' && phone) {
    const code = await sock.requestPairingCode(phone)
    manager.pairingCode = code
    manager.state = 'code'
  }
}

import type { FastifyInstance } from 'fastify'
import { requireUser } from '../auth'
import { deleteLinks, upsertLink, getPartner } from '../db'
import {
  connectWhatsapp,
  disconnectWhatsapp,
  getWhatsappState,
  listWhatsappChats,
  getOrCreate,
} from '../whatsapp/socket'
import { syncWhatsappLink } from '../whatsapp/sync'

const STRICT_COUNT = 5
const STRICT_WINDOW = '10 minutes'

const SYNC_MAX_PER_HOUR = 6
const SYNC_WINDOW_MS = 60 * 60 * 1000

const syncAttempts = new Map<string, number[]>()

function recentSyncAttempts(userId: string): number[] {
  const now = Date.now()
  return (syncAttempts.get(userId) ?? []).filter((ts) => now - ts < SYNC_WINDOW_MS)
}

function isRateLimited(userId: string): boolean {
  const attempts = recentSyncAttempts(userId)
  syncAttempts.set(userId, attempts)
  return attempts.length >= SYNC_MAX_PER_HOUR
}

function recordSyncAttempt(userId: string): void {
  const attempts = recentSyncAttempts(userId)
  attempts.push(Date.now())
  syncAttempts.set(userId, attempts)
}

export async function registerWhatsappRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/whatsapp/connect',
    {
      preHandler: requireUser,
      config: {
        rateLimit: {
          max: STRICT_COUNT,
          timeWindow: STRICT_WINDOW,
        },
      },
    },
    async (req, reply) => {
      const userId = req.userId as string
      const body = req.body as { mode?: 'qr' | 'code'; phone?: string }

      if (!body || !body.mode || !['qr', 'code'].includes(body.mode)) {
        return reply.code(400).send({ error: 'bad_request' })
      }

      if (body.mode === 'code') {
        const phone = (body.phone || '').replace(/\D/g, '')
        if (!phone) {
          return reply.code(400).send({ error: 'phone_required' })
        }
        const manager = await getOrCreate(userId)
        await manager.requestPairingCode(phone)
        return reply.send({
          state: manager.state,
          pairingCode: manager.pairingCode,
        })
      }

      await connectWhatsapp(userId, 'qr')
      const state = getWhatsappState(userId)
      return reply.send(state)
    },
  )

  app.get('/whatsapp/state', { preHandler: requireUser }, async (req, reply) => {
    return reply.send(getWhatsappState(req.userId as string))
  })

  app.get<{ Querystring: { q?: string } }>(
    '/whatsapp/chats',
    { preHandler: requireUser },
    async (req, reply) => {
      return reply.send({
        chats: listWhatsappChats(req.userId as string, req.query.q ?? ''),
      })
    },
  )

  app.post(
    '/whatsapp/link',
    { preHandler: requireUser },
    async (req, reply) => {
      const userId = req.userId as string
      const body = req.body as {
        partnerId?: string
        chatRef?: string
        chatLabel?: string
      }

      if (!body?.partnerId || !body?.chatRef) {
        return reply.code(400).send({ error: 'bad_request' })
      }

      const partner = await getPartner(userId, body.partnerId)
      if (!partner) {
        return reply.code(404).send({ error: 'partner_not_found' })
      }

      await upsertLink(userId, {
        partnerId: body.partnerId,
        source: 'whatsapp',
        chatRef: body.chatRef,
        chatLabel: body.chatLabel,
      })

      const manager = await getOrCreate(userId)
      manager.addLinkedJid(body.chatRef)

      return reply.send({ ok: true })
    },
  )

  app.post(
    '/whatsapp/sync',
    { preHandler: requireUser },
    async (req, reply) => {
      const userId = req.userId as string
      const body = req.body as { partnerId?: string }

      if (!body?.partnerId) {
        return reply.code(400).send({ error: 'bad_request' })
      }

      const { getLinks } = await import('../db')
      const links = await getLinks(userId, 'whatsapp')
      const link = links.find((l) => l.partner_id === body.partnerId)
      if (!link) {
        return reply.code(404).send({ error: 'link_not_found' })
      }

      if (isRateLimited(userId)) {
        return reply.code(429).send({ error: 'rate_limited' })
      }

      recordSyncAttempt(userId)

      const result = await syncWhatsappLink(userId, link)
      return reply.send(result)
    },
  )

  app.post(
    '/whatsapp/disconnect',
    { preHandler: requireUser },
    async (req, reply) => {
      const userId = req.userId as string
      await disconnectWhatsapp(userId)
      await deleteLinks(userId, 'whatsapp')
      return reply.send({ ok: true })
    },
  )
}

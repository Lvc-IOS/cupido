import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireUser } from '../auth'
import {
  deleteLinks,
  deleteSession,
  getLinks,
  getPartner,
  loadSession,
  upsertLink,
} from '../db'
import { isTelegramEnabled } from '../config'
import {
  startLogin,
  submitCode,
  submitPassword,
  clearPendingLogin,
  TelegramLoginError,
} from '../telegram/loginFlow'
import { syncTelegramLink } from '../telegram/sync'
import { createGramClient } from '../telegram/client'

function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!/^\+?\d{7,16}$/.test(value)) return null
  return value
}

function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (!/^\d{4,8}$/.test(raw)) return null
  return raw
}

function normalizePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (raw.length < 1 || raw.length > 256) return null
  return raw
}

async function requireEnabled(_req: FastifyRequest): Promise<boolean> {
  return isTelegramEnabled()
}

const syncLocks = new Set<string>()
const syncAttempts = new Map<string, number[]>()

function isRateLimited(userId: string): boolean {
  const now = Date.now()
  const attempts = (syncAttempts.get(userId) ?? []).filter(
    (ts) => now - ts < 60 * 60 * 1000,
  )
  syncAttempts.set(userId, attempts)
  return attempts.length >= 6
}

function recordSyncAttempt(userId: string): void {
  const now = Date.now()
  const attempts = (syncAttempts.get(userId) ?? []).filter(
    (ts) => now - ts < 60 * 60 * 1000,
  )
  attempts.push(now)
  syncAttempts.set(userId, attempts)
}

export async function registerTelegramRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/telegram/login/start',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const body = (req.body ?? {}) as Record<string, unknown>
      const phone = normalizePhone(body.phone)
      if (!phone) {
        return reply.status(400).send({ error: 'invalid_phone' })
      }

      try {
        await startLogin(req.userId as string, phone)
        return reply.send({ ok: true })
      } catch (err) {
        const mapped =
          err instanceof TelegramLoginError
            ? err
            : new TelegramLoginError('unknown')
        const status =
          mapped.code === 'invalid_phone'
            ? 400
            : mapped.code === 'flood_wait'
              ? 429
              : 500
        return reply.status(status).send({
          error: mapped.code,
          ...(mapped.seconds ? { retryAfter: mapped.seconds } : {}),
        })
      }
    },
  )

  app.post(
    '/telegram/login/code',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const body = (req.body ?? {}) as Record<string, unknown>
      const code = normalizeCode(body.code)
      if (!code) {
        return reply.status(400).send({ error: 'invalid_code' })
      }

      try {
        const result = await submitCode(req.userId as string, code)
        return reply.send(result)
      } catch (err) {
        const mapped =
          err instanceof TelegramLoginError
            ? err
            : new TelegramLoginError('unknown')
        return reply.status(400).send({
          error: mapped.code,
          ...(mapped.seconds ? { retryAfter: mapped.seconds } : {}),
        })
      }
    },
  )

  app.post(
    '/telegram/login/password',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const body = (req.body ?? {}) as Record<string, unknown>
      const password = normalizePassword(body.password)
      if (!password) {
        return reply.status(400).send({ error: 'invalid_password' })
      }

      try {
        const result = await submitPassword(req.userId as string, password)
        return reply.send(result)
      } catch (err) {
        const mapped =
          err instanceof TelegramLoginError
            ? err
            : new TelegramLoginError('unknown')
        return reply.status(400).send({
          error: mapped.code,
          ...(mapped.seconds ? { retryAfter: mapped.seconds } : {}),
        })
      }
    },
  )

  app.get<{ Querystring: { q?: string } }>(
    '/telegram/chats',
    { preHandler: requireUser },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const q = req.query.q?.trim() || undefined

      const userId = req.userId as string
      const sessionRow = await loadSession(userId, 'telegram')
      if (!sessionRow) {
        return reply.status(400).send({ error: 'session' })
      }

      const client = createGramClient(sessionRow.session as string)
      try {
        await client.connect()
        const chats = await client.listChats(q)
        return reply.send({ chats: chats.slice(0, 50) })
      } finally {
        await client.disconnect().catch(() => {})
      }
    },
  )

  app.post(
    '/telegram/link',
    { preHandler: requireUser },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const body = (req.body ?? {}) as Record<string, unknown>
      const partnerId = typeof body.partnerId === 'string' ? body.partnerId : ''
      const chatRef = typeof body.chatRef === 'string' ? body.chatRef : ''
      const chatLabel =
        typeof body.chatLabel === 'string' ? body.chatLabel : chatRef

      if (!partnerId || !chatRef) {
        return reply.status(400).send({ error: 'missing_fields' })
      }

      const partner = await getPartner(req.userId as string, partnerId)
      if (!partner) {
        return reply.status(404).send({ error: 'partner_not_found' })
      }

      await upsertLink(req.userId as string, {
        partnerId,
        source: 'telegram',
        chatRef,
        chatLabel,
      })

      return reply.send({ ok: true })
    },
  )

  app.post(
    '/telegram/sync',
    { preHandler: requireUser },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const userId = req.userId as string
      if (syncLocks.has(userId)) {
        return reply.status(409).send({ error: 'busy' })
      }
      if (isRateLimited(userId)) {
        return reply.status(429).send({ error: 'rate_limited' })
      }

      const body = (req.body ?? {}) as Record<string, unknown>
      const partnerId = typeof body.partnerId === 'string' ? body.partnerId : ''
      const limit =
        typeof body.limit === 'number' && Number.isInteger(body.limit)
          ? body.limit
          : undefined
      const sinceDate =
        typeof body.sinceDate === 'string' ? body.sinceDate : undefined

      if (!partnerId) {
        return reply.status(400).send({ error: 'missing_partner_id' })
      }

      const links = await getLinks(userId, 'telegram')
      const link = links.find((l) => l.partner_id === partnerId)
      if (!link) {
        return reply.status(404).send({ error: 'link_not_found' })
      }

      syncLocks.add(userId)
      recordSyncAttempt(userId)

      try {
        const result = await syncTelegramLink(userId, link, { limit, sinceDate })
        return reply.send({ added: result.added })
      } finally {
        syncLocks.delete(userId)
      }
    },
  )

  app.post(
    '/telegram/disconnect',
    { preHandler: requireUser },
    async (req, reply) => {
      if (!(await requireEnabled(req))) {
        return reply.status(503).send({ error: 'telegram_disabled' })
      }

      const userId = req.userId as string

      // Best-effort log out on the stored session
      try {
        const sessionRow = await loadSession(userId, 'telegram')
        if (sessionRow) {
          const client = createGramClient(sessionRow.session as string)
          await client.connect()
          await client.logOut()
          await client.disconnect()
        }
      } catch {
        // ignore logout errors
      }

      clearPendingLogin(userId)
      await deleteSession(userId, 'telegram')
      await deleteLinks(userId, 'telegram')

      return reply.send({ ok: true })
    },
  )
}

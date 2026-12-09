import type { FastifyInstance } from 'fastify'
import { requireUser } from '../auth'
import { deleteLinks, deleteSession } from '../db'

export async function registerTelegramRoutes(app: FastifyInstance): Promise<void> {
  app.post('/telegram/disconnect', { preHandler: requireUser }, async (req, reply) => {
    const userId = req.userId as string
    await deleteSession(userId, 'telegram')
    await deleteLinks(userId, 'telegram')
    return reply.send({ ok: true })
  })
}

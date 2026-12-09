import type { FastifyInstance } from 'fastify'
import { requireUser } from '../auth'
import { deleteLinks, deleteSession } from '../db'

export async function registerWhatsappRoutes(app: FastifyInstance): Promise<void> {
  app.post('/whatsapp/disconnect', { preHandler: requireUser }, async (req, reply) => {
    const userId = req.userId as string
    await deleteSession(userId, 'whatsapp')
    await deleteLinks(userId, 'whatsapp')
    return reply.send({ ok: true })
  })
}

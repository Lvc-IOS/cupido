import type { FastifyInstance } from 'fastify'
import { config, isTelegramEnabled, isWhatsappEnabled } from '../config'
import { requireUser } from '../auth'
import {
  getLinks,
  loadSession,
  type ConnectorSource,
} from '../db'

async function connectorData(
  userId: string,
  source: ConnectorSource,
  enabled: boolean,
): Promise<{
  enabled: boolean
  connected: boolean
  links: unknown[]
}> {
  if (!enabled) {
    return { enabled: false, connected: false, links: [] }
  }

  const [links, session] = await Promise.all([
    getLinks(userId, source),
    loadSession(userId, source),
  ])

  return {
    enabled: true,
    connected: session !== null,
    links: links.map((link) => ({
      partnerId: link.partner_id,
      chatLabel: link.chat_label,
      lastRunAt: link.last_run_at,
      lastStatus: link.last_status,
    })),
  }
}

export async function registerStatusRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => {
    return { ok: true }
  })

  app.get(
    '/status',
    { preHandler: requireUser },
    async (req) => {
      const userId = req.userId as string
      const [telegram, whatsapp] = await Promise.all([
        connectorData(userId, 'telegram', isTelegramEnabled()),
        connectorData(userId, 'whatsapp', isWhatsappEnabled()),
      ])

      return {
        telegram,
        whatsapp,
        nightlyHour: config.nightlyHour,
      }
    },
  )
}

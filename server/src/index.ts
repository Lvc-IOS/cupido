import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import type { Server, IncomingMessage, ServerResponse } from 'node:http'
import { config, isWhatsappEnabled } from './config'
import { requireUser } from './auth'
import { registerStatusRoutes } from './routes/status'
import { registerTelegramRoutes } from './routes/telegram'
import { registerWhatsappRoutes } from './routes/whatsapp'
import { startScheduler } from './scheduler'
import { reconnectWhatsappSessions } from './whatsapp/socket'

export const strictLimit = {
  max: 5,
  timeWindow: '10 minutes',
}

export async function buildApp() {
  const app = Fastify<Server, IncomingMessage, ServerResponse>({
    logger: {
      redact: ['req.headers.authorization'],
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url.split('?')[0],
          }
        },
      },
    },
    disableRequestLogging: false,
    trustProxy: process.env.TRUST_PROXY === 'true',
  })

  app.decorate('requireUser', requireUser)

  await app.register(rateLimit, {
    max: 60,
    timeWindow: '1 minute',
    keyGenerator: (req) => {
      const userId = (req as any).userId as string | undefined
      return userId ?? req.ip
    },
  })

  await app.register(cors, {
    origin: config.allowedOrigins,
    credentials: false,
  })

  await registerStatusRoutes(app)
  await registerTelegramRoutes(app)

  if (isWhatsappEnabled()) {
    await registerWhatsappRoutes(app)
  }

  app.setErrorHandler((error, request, reply) => {
    const name = error instanceof Error ? error.name : 'Error'
    const code = (error as any)?.code
    request.log.error({ name, code })
    return reply.status(500).send({ error: 'internal' })
  })

  return app
}

export async function start(): Promise<void> {
  const app = await buildApp()
  startScheduler()
  await reconnectWhatsappSessions()

  await app.listen({
    port: config.port,
    host: '0.0.0.0',
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void start()
}

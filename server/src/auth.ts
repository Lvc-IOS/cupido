import type { FastifyReply, FastifyRequest } from 'fastify'
import { supabaseAdmin } from './db'

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string
  }
}

const CACHE_TTL_MS = 60_000

type CacheEntry = {
  userId: string
  expiresAt: number
}

const tokenCache = new Map<string, CacheEntry>()

export async function requireUser(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return reply.code(401).send({ error: 'unauthorized' })
  }

  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    return reply.code(401).send({ error: 'unauthorized' })
  }

  const cached = tokenCache.get(token)
  if (cached && cached.expiresAt > Date.now()) {
    req.userId = cached.userId
    return
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token)
    if (error || !data.user) throw new Error('token invalid')

    const userId = data.user.id
    tokenCache.set(token, { userId, expiresAt: Date.now() + CACHE_TTL_MS })
    req.userId = userId
  } catch {
    tokenCache.delete(token)
    return reply.code(401).send({ error: 'unauthorized' })
  }
}

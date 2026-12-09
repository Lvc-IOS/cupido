import type { ChatLink } from '../../src/types'
import { config } from './config'
import {
  getLinks,
  listUsersWithLinks,
  updateLink,
  type ConnectorSource,
} from './db'

export type SyncFn = (userId: string, link: ChatLink) => Promise<{ added: number }>

const registry = new Map<ConnectorSource, SyncFn>()

export function registerSync(source: ConnectorSource, fn: SyncFn): void {
  registry.set(source, fn)
}

export function msUntilNextRun(now: Date, hour: number, _tz: string): number {
  // Approximate UTC next occurrence; tz is kept for future DST-aware improvements.
  const candidate = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    hour,
    0,
    0,
  )
  let next = candidate
  while (next <= now.getTime()) {
    next += 24 * 60 * 60 * 1000
  }
  return next - now.getTime()
}

export function startScheduler(): void {
  const scheduleNext = () => {
    const delay = msUntilNextRun(new Date(), config.nightlyHour, config.tz)
    setTimeout(() => {
      void runNightly().finally(() => {
        scheduleNext()
      })
    }, delay)
  }

  scheduleNext()
}

async function runNightly(): Promise<void> {
  const userIds = await listUsersWithLinks()

  for (const userId of userIds) {
    const links = await getLinks(userId)

    for (const link of links) {
      const sync = registry.get(link.source as ConnectorSource)
      if (!sync) continue

      try {
        await sync(userId, link)
        await updateLink(link.id, {
          lastRunAt: new Date().toISOString(),
          lastStatus: 'ok',
        })
      } catch (error: unknown) {
        const code =
          error instanceof Error && error.message === 'llm_failed'
            ? 'error:llm'
            : 'error:session'
        await updateLink(link.id, {
          lastRunAt: new Date().toISOString(),
          lastStatus: code,
        })
      }
    }
  }
}

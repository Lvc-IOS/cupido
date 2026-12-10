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

export function msUntilNextRun(now: Date, hour: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

  const getParts = (ts: number) => {
    const obj = Object.fromEntries(
      dtf.formatToParts(new Date(ts)).map((p) => [p.type, p.value]),
    ) as Record<string, string>
    return {
      year: Number(obj.year),
      month: Number(obj.month) - 1,
      day: Number(obj.day),
      hour: Number(obj.hour),
      minute: Number(obj.minute),
      second: Number(obj.second),
    }
  }

  const getOffsetMs = (ts: number) => {
    const p = getParts(ts)
    return Date.UTC(p.year, p.month, p.day, p.hour, p.minute, p.second) - ts
  }

  const localToUtc = (
    year: number,
    month: number,
    day: number,
    hour: number,
  ): number => {
    let ts = Date.UTC(year, month, day, hour, 0, 0)
    for (let i = 0; i < 10; i++) {
      const offset = getOffsetMs(ts)
      const next = Date.UTC(year, month, day, hour, 0, 0) - offset
      if (Math.abs(next - ts) < 1000) return next
      ts = next
    }
    return ts
  }

  const nowTs = now.getTime()
  const nowParts = getParts(nowTs)

  let year = nowParts.year
  let month = nowParts.month
  let day = nowParts.day

  const passedToday =
    nowParts.hour > hour ||
    (nowParts.hour === hour && (nowParts.minute > 0 || nowParts.second > 0))

  if (passedToday) {
    const nextDayMidday = Date.UTC(year, month, day + 1, 12, 0, 0)
    const nextParts = getParts(nextDayMidday)
    year = nextParts.year
    month = nextParts.month
    day = nextParts.day
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = localToUtc(year, month, day, hour)
    if (candidate > nowTs) {
      return candidate - nowTs
    }

    const nextMidday = Date.UTC(year, month, day + 1, 12, 0, 0)
    const nextParts = getParts(nextMidday)
    year = nextParts.year
    month = nextParts.month
    day = nextParts.day
  }

  return 24 * 60 * 60 * 1000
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

import { initAuthCreds, BufferJSON } from '@whiskeysockets/baileys'
import { loadSession, saveSession } from '../db'

const DEBOUNCE_MS = 2000

type SignalKeyStoreLike = {
  get: (type: string, ids: string[]) => Promise<Record<string, unknown>>
  set: (data: Record<string, Record<string, unknown>>) => Promise<void>
}

export interface EncryptedAuthState {
  state: {
    creds: any
    keys: SignalKeyStoreLike
  }
  saveCreds: () => Promise<void>
}

export async function useEncryptedAuthState(
  userId: string,
): Promise<EncryptedAuthState> {
  const loaded = await loadSession(userId, 'whatsapp')

  let creds: any
  let maps: Record<string, Record<string, unknown>> = {}

  if (loaded && typeof loaded.blob === 'string') {
    const parsed = JSON.parse(loaded.blob, BufferJSON.reviver)
    creds = parsed.creds
    maps = parsed.keys ?? {}
  } else {
    creds = initAuthCreds()
  }

  let timer: ReturnType<typeof setTimeout> | undefined

  const persistNow = async (): Promise<void> => {
    const blob = JSON.stringify({ creds, keys: maps }, BufferJSON.replacer)
    await saveSession(userId, 'whatsapp', { blob })
  }

  const schedulePersist = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      void persistNow()
    }, DEBOUNCE_MS)
  }

  const keys: SignalKeyStoreLike = {
    async get(type, ids) {
      const typeMap = maps[type] ?? {}
      const result: Record<string, unknown> = {}
      for (const id of ids) {
        if (Object.prototype.hasOwnProperty.call(typeMap, id)) {
          result[id] = typeMap[id]
        }
      }
      return result
    },
    async set(update) {
      for (const [type, entries] of Object.entries(update)) {
        const typeMap = maps[type] ?? {}
        for (const [id, value] of Object.entries(entries as Record<string, unknown>)) {
          if (value === null || value === undefined) {
            delete typeMap[id]
          } else {
            typeMap[id] = value
          }
        }
        maps[type] = typeMap
      }
      schedulePersist()
    },
  }

  return {
    state: { creds, keys: keys as any },
    saveCreds: persistNow,
  }
}

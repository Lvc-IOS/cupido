import { createGramClient, type TgClient } from './client'
import { saveSession } from '../db'
import type { ConnectorSource } from '../db'

export type TelegramLoginErrorCode =
  | 'invalid_phone'
  | 'invalid_code'
  | 'code_expired'
  | 'wrong_password'
  | 'flood_wait'
  | 'unknown'

export class TelegramLoginError extends Error {
  constructor(
    public readonly code: TelegramLoginErrorCode,
    message?: string,
    public readonly seconds?: number,
  ) {
    super(message ?? code)
    this.name = 'TelegramLoginError'
  }
}

interface PendingLogin {
  client: TgClient
  phone: string
  phoneCodeHash?: string
  step: 'code' | 'password'
  expiresAt: number
}

const pending = new Map<string, PendingLogin>()
const TTL_MS = 10 * 60 * 1000

export interface LoginFlowDeps {
  createClient: (session?: string) => TgClient
  saveSession: (
    userId: string,
    source: ConnectorSource,
    data: { session: string },
  ) => Promise<void>
}

const defaultDeps: LoginFlowDeps = {
  createClient: createGramClient,
  saveSession,
}

function mapTelegramError(err: unknown): TelegramLoginError {
  const msg = err instanceof Error ? err.message : String(err)
  const floodMatch = /FLOOD_WAIT_(\d+)/i.exec(msg)
  if (floodMatch) {
    const seconds = Number(floodMatch[1])
    return new TelegramLoginError('flood_wait', undefined, seconds)
  }
  if (msg.includes('PHONE_NUMBER_INVALID')) {
    return new TelegramLoginError('invalid_phone')
  }
  if (msg.includes('PHONE_CODE_INVALID')) {
    return new TelegramLoginError('invalid_code')
  }
  if (msg.includes('PHONE_CODE_EXPIRED')) {
    return new TelegramLoginError('code_expired')
  }
  if (
    msg.includes('PASSWORD_HASH_INVALID') ||
    msg.includes('PASSWORD_INVALID') ||
    msg.includes('SRP_PASSWORD_INVALID')
  ) {
    return new TelegramLoginError('wrong_password')
  }
  return new TelegramLoginError('unknown')
}

function isExpired(item: PendingLogin): boolean {
  return Date.now() > item.expiresAt
}

function cleanupForUserId(userId: string): void {
  const item = pending.get(userId)
  if (item) {
    void item.client.disconnect().catch(() => {})
    pending.delete(userId)
  }
}

export function clearPendingLogin(userId: string): void {
  cleanupForUserId(userId)
}

export async function startLogin(
  userId: string,
  phone: string,
  deps: LoginFlowDeps = defaultDeps,
): Promise<void> {
  cleanupForUserId(userId)

  const client = deps.createClient()
  await client.connect()
  const { phoneCodeHash } = await client.sendCode(phone)

  pending.set(userId, {
    client,
    phone,
    phoneCodeHash,
    step: 'code',
    expiresAt: Date.now() + TTL_MS,
  })
}

export async function submitCode(
  userId: string,
  code: string,
  deps: LoginFlowDeps = defaultDeps,
): Promise<{ status: 'connected' | 'password_needed' }> {
  const item = pending.get(userId)
  if (!item || item.step !== 'code' || isExpired(item)) {
    if (item) cleanupForUserId(userId)
    throw new TelegramLoginError('code_expired')
  }

  try {
    const result = await item.client.signIn({
      phone: item.phone,
      phoneCodeHash: item.phoneCodeHash ?? '',
      code,
    })

    if (result === 'password_needed') {
      item.step = 'password'
      item.expiresAt = Date.now() + TTL_MS
      pending.set(userId, item)
      return { status: 'password_needed' }
    }

    item.step = 'password'
    const session = await item.client.exportSession()
    await deps.saveSession(userId, 'telegram', { session })
    await item.client.disconnect().catch(() => {})
    pending.delete(userId)
    return { status: 'connected' }
  } catch (err) {
    if (err instanceof TelegramLoginError) throw err
    const mapped = mapTelegramError(err)
    if (mapped.code === 'flood_wait' || mapped.code === 'invalid_code') {
      if (mapped.code === 'invalid_code') {
        // keep the pending login so user can retry with a new code
      } else {
        cleanupForUserId(userId)
      }
    }
    throw mapped
  }
}

export async function submitPassword(
  userId: string,
  password: string,
  deps: LoginFlowDeps = defaultDeps,
): Promise<{ status: 'connected' }> {
  const item = pending.get(userId)
  if (!item || item.step !== 'password' || isExpired(item)) {
    if (item) cleanupForUserId(userId)
    throw new TelegramLoginError('unknown')
  }

  try {
    await item.client.signInPassword(password)
    const session = await item.client.exportSession()
    await deps.saveSession(userId, 'telegram', { session })
    await item.client.disconnect().catch(() => {})
    pending.delete(userId)
    return { status: 'connected' }
  } catch (err) {
    const mapped = mapTelegramError(err)
    if (mapped.code === 'wrong_password') {
      // keep pending login so user can retry password
    } else {
      cleanupForUserId(userId)
    }
    throw mapped
  }
}

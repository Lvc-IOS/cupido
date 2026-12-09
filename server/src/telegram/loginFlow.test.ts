import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  startLogin,
  submitCode,
  submitPassword,
  clearPendingLogin,
  TelegramLoginError,
} from './loginFlow'
import type { TgClient, TgClientSendCodeResult } from './client'
import type { ConnectorSource } from '../db'

function makeFakeClient(): TgClient {
  return {
    connect: vi.fn(async () => {}),
    sendCode: vi.fn(async (): Promise<TgClientSendCodeResult> => ({
      phoneCodeHash: 'hash',
    })),
    signIn: vi.fn(async () => 'ok' as const),
    signInPassword: vi.fn(async () => {}),
    listChats: vi.fn(async () => []),
    fetchMessages: vi.fn(async () => ({ messages: [], lastId: null })),
    exportSession: vi.fn(async () => 'session'),
    logOut: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
  }
}

function makeDeps(overrides: Partial<Parameters<typeof startLogin>[2]> = {}) {
  return {
    createClient: vi.fn(() => makeFakeClient()),
    saveSession: vi.fn(async (_userId: string, _source: ConnectorSource, _data: { session: string }) => {}),
    ...overrides,
  }
}

beforeEach(() => {
  // Clear any state from previous tests.
})

describe('loginFlow', () => {
  it('startLogin stores pending state', async () => {
    const deps = makeDeps()
    await startLogin('user1', '+12345678901', deps)
    expect(deps.createClient).toHaveBeenCalledTimes(1)
    expect(deps.createClient).toHaveBeenCalledWith()
  })

  it('submitCode saves session and returns connected', async () => {
    const deps = makeDeps()
    await startLogin('user2', '+12345678902', deps)
    const result = await submitCode('user2', '1234', deps)
    expect(result).toEqual({ status: 'connected' })
    expect(deps.saveSession).toHaveBeenCalledWith(
      'user2',
      'telegram',
      { session: 'session' },
    )
  })

  it('submitPassword saves session and returns connected', async () => {
    const client = makeFakeClient()
    ;(client.signIn as any).mockResolvedValue('password_needed')
    const deps = makeDeps({ createClient: vi.fn(() => client) })

    await startLogin('user3', '+12345678903', deps)
    await submitCode('user3', '1234', deps)

    const result = await submitPassword('user3', 'secret', deps)
    expect(result).toEqual({ status: 'connected' })
    expect(deps.saveSession).toHaveBeenCalled()
  })

  it('maps invalid code', async () => {
    const client = makeFakeClient()
    ;(client.signIn as any).mockRejectedValue(new Error('PHONE_CODE_INVALID'))
    const deps = makeDeps({ createClient: vi.fn(() => client) })

    await startLogin('user4', '+12345678904', deps)
    await expect(submitCode('user4', '0000', deps)).rejects.toThrow(
      TelegramLoginError,
    )
  })

  it('clears pending login', async () => {
    const deps = makeDeps()
    await startLogin('user5', '+12345678905', deps)
    clearPendingLogin('user5')
    await expect(submitCode('user5', '1234', deps)).rejects.toThrow()
  })
})

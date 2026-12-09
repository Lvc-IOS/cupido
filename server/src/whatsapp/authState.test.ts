import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useEncryptedAuthState } from './authState'
import { loadSession, saveSession } from '../db'

vi.mock('../db', () => ({
  loadSession: vi.fn(),
  saveSession: vi.fn(),
}))

const mockedLoad = vi.mocked(loadSession)
const mockedSave = vi.mocked(saveSession)

beforeEach(() => {
  mockedLoad.mockReset()
  mockedSave.mockReset()
})

function reviver(_key: string, value: unknown): unknown {
  if (
    value &&
    typeof value === 'object' &&
    'type' in value &&
    (value as { type?: string }).type === 'Buffer' &&
    'data' in value &&
    Array.isArray((value as { data?: unknown }).data)
  ) {
    return Buffer.from((value as { data: number[] }).data)
  }
  return value
}

describe('useEncryptedAuthState', () => {
  it('persists Buffer values using BufferJSON', async () => {
    mockedLoad.mockResolvedValue(null)
    const { state, saveCreds } = await useEncryptedAuthState('user1')

    const buffer = Buffer.from('test')
    await state.keys.set({ 'my-type': { id1: buffer } })

    const got = await state.keys.get('my-type', ['id1'])
    expect(got.id1).toEqual(buffer)

    await saveCreds()

    expect(mockedSave).toHaveBeenCalledWith(
      'user1',
      'whatsapp',
      expect.objectContaining({
        blob: expect.any(String),
      }),
    )

    const [, , callArgs] = mockedSave.mock.calls[0]
    const blob = (callArgs as { blob: string }).blob
    const parsed = JSON.parse(blob, reviver) as {
      keys?: Record<string, Record<string, unknown>>
    }
    const restored = parsed.keys?.['my-type']?.['id1']
    expect(Buffer.isBuffer(restored)).toBe(true)
    expect((restored as Buffer).toString()).toBe('test')
  })
})

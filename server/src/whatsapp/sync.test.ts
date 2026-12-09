import { describe, it, expect, vi, beforeEach } from 'vitest'
import { syncWhatsappLink } from './sync'
import { analyzeMessages } from '../pipeline'
import { updateLink } from '../db'
import { getOrCreate } from './socket'

vi.mock('../pipeline', () => ({
  analyzeMessages: vi.fn(),
}))

vi.mock('../db', () => ({
  updateLink: vi.fn(),
}))

vi.mock('./socket', () => ({
  getOrCreate: vi.fn(),
}))

vi.mock('../scheduler', () => ({
  registerSync: vi.fn(),
}))

const mockedAnalyze = vi.mocked(analyzeMessages)
const mockedUpdate = vi.mocked(updateLink)
const mockedGetOrCreate = vi.mocked(getOrCreate)

beforeEach(() => {
  mockedAnalyze.mockReset()
  mockedUpdate.mockReset()
  mockedGetOrCreate.mockReset()
})

describe('syncWhatsappLink', () => {
  it('maps buffered messages, calls pipeline, clears buffer and updates cursor', async () => {
    const manager = { buffer: new Map<string, any[]>() }
    mockedGetOrCreate.mockResolvedValue(manager as any)

    manager.buffer.set('chat@jid', [
      { id: 'm1', timestamp: 1000, body: 'ciao', fromMe: true },
      { id: 'm2', timestamp: 2000, body: 'come stai?', fromMe: false },
    ])

    mockedAnalyze.mockResolvedValue({ added: 2 })

    const result = await syncWhatsappLink('user1', {
      id: 'link1',
      partner_id: 'p1',
      chat_ref: 'chat@jid',
      chat_label: 'Alice',
      cursor: '0',
    } as any)

    expect(mockedAnalyze).toHaveBeenCalledWith(
      'user1',
      'p1',
      expect.arrayContaining([
        expect.objectContaining({ id: 'm1', author: 'Io', body: 'ciao' }),
        expect.objectContaining({ id: 'm2', author: 'Alice', body: 'come stai?' }),
      ]),
      'Alice',
      'whatsapp',
    )
    expect(manager.buffer.get('chat@jid')).toEqual([])
    expect(mockedUpdate).toHaveBeenCalledWith(
      'link1',
      expect.objectContaining({ cursor: '2000', lastStatus: 'ok' }),
    )
    expect(result).toEqual({ added: 2 })
  })
})

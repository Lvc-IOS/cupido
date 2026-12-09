import { describe, it, expect, vi, beforeEach } from 'vitest'
import { syncTelegramLink } from './sync'
import { analyzeMessages } from '../pipeline'
import { loadSession, updateLink } from '../db'
import { createGramClient } from './client'

vi.mock('../pipeline', () => ({
  analyzeMessages: vi.fn(async () => ({ added: 3 })),
}))

vi.mock('../db', () => ({
  loadSession: vi.fn(async () => ({ session: 'stored' })),
  updateLink: vi.fn(async () => {}),
}))

vi.mock('./client', () => ({
  createGramClient: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
})

describe('syncTelegramLink', () => {
  it('loads session, fetches, analyzes and updates link', async () => {
    const fakeClient = {
      connect: vi.fn(async () => {}),
      fetchMessages: vi.fn(async () => ({
        messages: [
          { date: '2026-12-09', time: '10:00', author: 'Io', text: 'hi' },
        ],
        lastId: 42,
      })),
      disconnect: vi.fn(async () => {}),
    }
    ;(createGramClient as any).mockReturnValue(fakeClient)
    ;(analyzeMessages as any).mockResolvedValue({ added: 5 })

    const result = await syncTelegramLink(
      'user1',
      {
        id: 'link1',
        partner_id: 'partner1',
        chat_ref: '12345',
        chat_label: 'Alice',
        cursor: null,
      },
      { limit: 500 },
    )

    expect(result).toEqual({ added: 5 })
    expect(createGramClient).toHaveBeenCalledWith('stored')
    expect(fakeClient.fetchMessages).toHaveBeenCalled()
    expect(updateLink).toHaveBeenCalledWith(
      'link1',
      expect.objectContaining({ cursor: '42', lastStatus: 'ok' }),
    )
  })

  it('no messages still updates lastRunAt', async () => {
    const fakeClient = {
      connect: vi.fn(async () => {}),
      fetchMessages: vi.fn(async () => ({ messages: [], lastId: null })),
      disconnect: vi.fn(async () => {}),
    }
    ;(createGramClient as any).mockReturnValue(fakeClient)
    ;(loadSession as any).mockResolvedValue({ session: 'stored' })

    const result = await syncTelegramLink(
      'user2',
      {
        id: 'link2',
        partner_id: 'partner2',
        chat_ref: '12345',
        chat_label: 'Bob',
        cursor: '10',
      },
      {},
    )

    expect(result).toEqual({ added: 0 })
    expect(updateLink).toHaveBeenCalledWith(
      'link2',
      expect.objectContaining({ lastRunAt: expect.any(String), lastStatus: 'ok' }),
    )
  })
})

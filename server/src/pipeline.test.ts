import { describe, it, expect } from 'vitest'
import type { ChatMessage } from '../../src/lib/whatsapp'
import type { Analysis } from '../../src/lib/analysis'
import type { ApplyContext } from '../../src/lib/applyAnalysis'
import type { InboxItem, Partner } from '../../src/types'
import { analyzeMessages, type PipelineDeps } from './pipeline'
import type { InboxSuggestionRow } from './db'

const basePartner: Partner = {
  id: 'p1',
  user_id: 'u1',
  name: 'Martina',
  favorite_dish: null,
  favorite_flowers: null,
  notes: null,
  archived_at: null,
  created_at: '2024-01-01T00:00:00Z',
}

function fakeCtx(): ApplyContext {
  return {
    partner: basePartner,
    dates: [],
    wishlist: [],
    places: [],
    people: [],
  }
}

function fakeInbox(): InboxItem[] {
  return []
}

describe('analyzeMessages', () => {
  it('processes chunks, merges and inserts rows', async () => {
    const messages: ChatMessage[] = [
      { date: '2024-01-01', time: '10:00', author: 'Martina', text: 'Mi piacciono i fiori' },
      { date: '2024-01-01', time: '10:01', author: 'Luca', text: 'Bene' },
    ]

    const analysis: Analysis = {
      summary: 'ok',
      preferences: [],
      wishlist: [{ title: 'Fiori', evidence: 'Mi piacciono i fiori' }],
      dates: [],
      people: [],
      places: [],
    }

    let insertCalled = false
    const deps: PipelineDeps = {
      db: {
        loadApplyContext: async () => fakeCtx(),
        loadInbox: async () => fakeInbox(),
        insertSuggestions: async (_userId, rows: InboxSuggestionRow[]) => {
          insertCalled = true
          expect(rows.length).toBeGreaterThan(0)
          expect(rows[0]?.kind).toBe('wish')
          return rows.length
        },
      },
      llm: {
        analyzeTranscript: async () => analysis,
      },
    }

    const result = await analyzeMessages('u1', 'p1', messages, 'Martina', 'telegram', deps)
    expect(result.added).toBeGreaterThan(0)
    expect(insertCalled).toBe(true)
  })
})

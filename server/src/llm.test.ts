import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { analyzeTranscript } from './llm'
import type { Analysis } from '../../src/lib/analysis'

const mockFetch = vi.fn()

describe('analyzeTranscript', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    vi.stubGlobal('fetch', mockFetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('parses and validates a successful response', async () => {
    const analysis: Analysis = {
      summary: 'Tranquilla',
      preferences: [],
      wishlist: [],
      dates: [],
      people: [],
      places: [],
    }

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(analysis) } }],
      }),
    })

    const result = await analyzeTranscript('DATA LEI: ciao', 'Martina')
    expect(result).toEqual(analysis)
  })

  it('throws llm_failed on any upstream problem', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: async () => ({}),
    })

    await expect(analyzeTranscript('DATA LEI: ciao', 'Martina')).rejects.toThrow(
      'llm_failed',
    )
  })
})

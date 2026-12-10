import { describe, it, expect } from 'vitest'
import { DEMO_ANALYSIS, DEMO_CHAT } from './demoChat'

describe('demo chat analysis evidence', () => {
  it('every evidence is a substring of DEMO_CHAT', () => {
    const allEvidence = [
      ...DEMO_ANALYSIS.preferences.map((p) => p.evidence),
      ...DEMO_ANALYSIS.wishlist.map((w) => w.evidence),
      ...DEMO_ANALYSIS.dates.map((d) => d.evidence),
      ...DEMO_ANALYSIS.people.map((p) => p.evidence),
      ...DEMO_ANALYSIS.places.map((p) => p.evidence),
    ]

    for (const ev of allEvidence) {
      expect(DEMO_CHAT).toContain(ev)
    }
  })
})

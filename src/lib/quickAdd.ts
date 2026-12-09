import type { Analysis } from './analysis'
import { validateAnalysis } from './analysis'
import { isDemo, getSupabase } from './supabase'
import { getChatAnalysisStatus } from './analyzeChat'
import { quickParse } from './quickParse'
import { todayISO } from './dates'

export async function quickParseSmart(text: string, partnerName: string): Promise<Analysis> {
  const today = todayISO()

  if (isDemo) {
    return quickParse(text, today)
  }

  const enabled = await getChatAnalysisStatus()
  if (!enabled) {
    return quickParse(text, today)
  }

  try {
    const { data, error } = await getSupabase().functions.invoke('analyze-chat', {
      body: { action: 'quick', text, partnerName, today },
    })

    if (error || !data?.analysis) {
      return quickParse(text, today)
    }

    const analysis = validateAnalysis(data.analysis)

    const isEmpty =
      !analysis.preferences.length &&
      !analysis.wishlist.length &&
      !analysis.dates.length &&
      !analysis.people.length &&
      !analysis.places.length

    if (isEmpty) {
      return quickParse(text, today)
    }

    return analysis
  } catch {
    return quickParse(text, today)
  }
}

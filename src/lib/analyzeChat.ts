import { isDemo, getSupabase } from './supabase'
import type { Analysis } from './analysis'
import { validateAnalysis, mergeAnalyses } from './analysis'
import { DEMO_ANALYSIS } from './demoChat'

export async function getChatAnalysisStatus(): Promise<boolean> {
  if (isDemo) return true
  try {
    const { data, error } = await getSupabase().functions.invoke('analyze-chat', {
      body: { action: 'status' },
    })
    if (error) return false
    return data?.enabled === true
  } catch {
    return false
  }
}

export async function analyzeChunks(
  chunks: string[],
  partnerName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Analysis> {
  if (isDemo) {
    await new Promise((resolve) => setTimeout(resolve, 800))
    return DEMO_ANALYSIS
  }

  if (chunks.length === 0) {
    return {
      summary: '',
      preferences: [],
      wishlist: [],
      dates: [],
      people: [],
      places: [],
    }
  }

  let supabase
  try {
    supabase = getSupabase()
  } catch {
    throw new Error('Configurazione Supabase mancante. Aggiungi VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nel file .env')
  }

  const analyses: Analysis[] = []

  for (let i = 0; i < chunks.length; i++) {
    onProgress?.(i + 1, chunks.length)

    const { data, error } = await supabase.functions.invoke('analyze-chat', {
      body: { action: 'analyze', partnerName, transcript: chunks[i] },
    })

    if (error || !data?.analysis) {
      throw new Error('Non sono riuscito ad analizzare la chat. Riprova tra poco.')
    }

    const analysis = data.analysis
    try {
      validateAnalysis(analysis)
    } catch {
      throw new Error('Non sono riuscito ad analizzare la chat. Riprova tra poco.')
    }

    analyses.push(analysis)
  }

  return mergeAnalyses(analyses)
}

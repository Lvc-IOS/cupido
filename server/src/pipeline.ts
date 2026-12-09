import type { ChatMessage } from '../../src/lib/whatsapp'
import { buildChunks } from '../../src/lib/whatsapp'
import type { Analysis } from '../../src/lib/analysis'
import { mergeAnalyses } from '../../src/lib/analysis'
import { analysisToInboxRows } from '../../src/lib/inbox'
import type { ApplyContext } from '../../src/lib/applyAnalysis'
import type { InboxItem } from '../../src/types'
import { analyzeTranscript as defaultAnalyzeTranscript } from './llm'
import {
  insertSuggestions as defaultInsertSuggestions,
  loadApplyContext as defaultLoadApplyContext,
  loadInbox as defaultLoadInbox,
  type InboxSuggestionRow,
} from './db'

export interface PipelineDeps {
  db: {
    loadApplyContext: typeof defaultLoadApplyContext
    loadInbox: typeof defaultLoadInbox
    insertSuggestions: typeof defaultInsertSuggestions
  }
  llm: {
    analyzeTranscript: typeof defaultAnalyzeTranscript
  }
}

const defaultDeps: PipelineDeps = {
  db: {
    loadApplyContext: defaultLoadApplyContext,
    loadInbox: defaultLoadInbox,
    insertSuggestions: defaultInsertSuggestions,
  },
  llm: {
    analyzeTranscript: defaultAnalyzeTranscript,
  },
}

export async function analyzeMessages(
  userId: string,
  partnerId: string,
  messages: ChatMessage[],
  partnerAuthor: string,
  source: 'telegram' | 'whatsapp',
  deps: PipelineDeps = defaultDeps,
): Promise<{ added: number }> {
  const ctx = await deps.db.loadApplyContext(userId, partnerId)
  const chunks = buildChunks(messages, {
    partnerAuthor,
    maxChars: 12000,
    maxChunks: 6,
  })

  const analyses: Analysis[] = []
  for (const chunk of chunks) {
    analyses.push(await deps.llm.analyzeTranscript(chunk, ctx.partner.name))
  }

  const merged = mergeAnalyses(analyses)
  const inbox = await deps.db.loadInbox(userId, partnerId)
  const rows: InboxSuggestionRow[] = analysisToInboxRows(
    merged,
    ctx,
    inbox,
    source,
  )

  const added = await deps.db.insertSuggestions(userId, rows)
  return { added }
}

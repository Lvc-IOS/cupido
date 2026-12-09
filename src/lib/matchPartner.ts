import type { Partner } from '../types'
import { normalize } from './analysis'

export function nameFromFileName(fileName: string): string | null {
  if (!fileName) return null
  const base = fileName.replace(/\.txt$/i, '').trim()
  if (!base) return null

  const match = /(?:Chat di WhatsApp con|Chat WhatsApp con|WhatsApp Chat -)\s*(.+)$/i.exec(base)
  if (match) {
    const raw = match[1].trim().replace(/\s*\(\d+\)$/, '').trim()
    return raw || null
  }

  const conMatch = /\bcon\s+(.+)$/i.exec(base)
  if (conMatch) {
    const raw = conMatch[1].trim().replace(/\s*\(\d+\)$/, '').trim()
    return raw || null
  }

  const dashIndex = base.indexOf(' - ')
  if (dashIndex >= 0) {
    const raw = base.slice(dashIndex + 3).trim().replace(/\s*\(\d+\)$/, '').trim()
    return raw || null
  }

  return null
}

export type Match =
  | { kind: 'one'; partner: Partner }
  | { kind: 'ambiguous'; partners: Partner[] }
  | { kind: 'none'; suggestedName: string | null }

function namesMatch(hint: string, partnerName: string): boolean {
  const n1 = normalize(hint).trim().toLowerCase()
  const n2 = normalize(partnerName).trim().toLowerCase()
  if (!n1 || !n2) return false
  if (n1 === n2) return true

  const first1 = n1.split(/\s+/)[0]
  const first2 = n2.split(/\s+/)[0]
  if (first1.length < 3 || first2.length < 3) return false
  return first1.startsWith(first2) || first2.startsWith(first1)
}

export function matchPartner(
  partners: Partner[],
  hints: { fileName?: string; authors?: string[] },
): Match {
  const fileNameHint = hints.fileName ? nameFromFileName(hints.fileName) : null

  let candidates: Partner[] = []

  if (fileNameHint) {
    candidates = partners.filter((p) => namesMatch(fileNameHint, p.name))
  }

  if (candidates.length === 0) {
    const authorSet = new Set<Partner>()
    for (const author of hints.authors ?? []) {
      for (const p of partners) {
        if (namesMatch(author, p.name)) authorSet.add(p)
      }
    }
    if (authorSet.size > 0) candidates = Array.from(authorSet)
  }

  if (candidates.length === 1) {
    return { kind: 'one', partner: candidates[0] }
  }
  if (candidates.length > 1) {
    return { kind: 'ambiguous', partners: candidates }
  }

  let suggestedName: string | null = null
  if (fileNameHint) {
    suggestedName = fileNameHint
  } else {
    const authors = hints.authors ?? []
    suggestedName = authors.find((a) => a.toLowerCase() !== 'tu' && a.toLowerCase() !== 'io') ?? null
  }
  return { kind: 'none', suggestedName }
}

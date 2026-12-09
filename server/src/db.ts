import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type {
  ChatLink,
  ImportantDate,
  InboxItem,
  Partner,
  Person,
  Place,
  WishlistItem,
} from '../../src/types'
import type { ApplyContext } from '../../src/lib/applyAnalysis'
import { config } from './config'
import { decryptJson, encryptJson } from './crypto'

export type ConnectorSource = 'telegram' | 'whatsapp'

export const supabaseAdmin: SupabaseClient = createClient(
  config.supabaseUrl,
  config.supabaseServiceRoleKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
)

export async function loadSession(
  userId: string,
  source: ConnectorSource,
): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabaseAdmin
    .from('connector_sessions')
    .select('ciphertext, iv')
    .eq('user_id', userId)
    .eq('source', source)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  return decryptJson<Record<string, unknown>>(
    { ciphertext: data.ciphertext, iv: data.iv },
    config.sessionKey,
  )
}

export async function saveSession(
  userId: string,
  source: ConnectorSource,
  blobObject: Record<string, unknown>,
): Promise<void> {
  const blob = encryptJson(blobObject, config.sessionKey)
  const { error } = await supabaseAdmin.from('connector_sessions').upsert(
    {
      user_id: userId,
      source,
      ciphertext: blob.ciphertext,
      iv: blob.iv,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,source' },
  )
  if (error) throw error
}

export async function deleteSession(
  userId: string,
  source: ConnectorSource,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('connector_sessions')
    .delete()
    .eq('user_id', userId)
    .eq('source', source)
  if (error) throw error
}

export async function getLinks(
  userId: string,
  source?: ConnectorSource,
): Promise<ChatLink[]> {
  let query = supabaseAdmin.from('chat_links').select('*').eq('user_id', userId)
  if (source) query = query.eq('source', source)

  const { data, error } = await query.order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as ChatLink[]
}

export async function upsertLink(
  userId: string,
  input: {
    partnerId: string
    source: ConnectorSource
    chatRef: string
    chatLabel?: string
  },
): Promise<void> {
  const { error } = await supabaseAdmin.from('chat_links').upsert(
    {
      user_id: userId,
      partner_id: input.partnerId,
      source: input.source,
      chat_ref: input.chatRef,
      chat_label: input.chatLabel ?? null,
    },
    { onConflict: 'partner_id,source' },
  )
  if (error) throw error
}

export async function updateLink(
  id: string,
  patch: {
    cursor?: string | null
    lastRunAt?: string | null
    lastStatus?: string | null
  },
): Promise<void> {
  const { error } = await supabaseAdmin.from('chat_links').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteLinks(
  userId: string,
  source: ConnectorSource,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('chat_links')
    .delete()
    .eq('user_id', userId)
    .eq('source', source)
  if (error) throw error
}

export async function getPartner(userId: string, partnerId: string): Promise<Partner | null> {
  const { data, error } = await supabaseAdmin
    .from('partners')
    .select('*')
    .eq('id', partnerId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return (data as Partner) ?? null
}

export async function loadApplyContext(
  userId: string,
  partnerId: string,
): Promise<ApplyContext> {
  const [partnerRes, datesRes, wishlistRes, placesRes, peopleRes] = await Promise.all([
    supabaseAdmin.from('partners').select('*').eq('id', partnerId).eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('important_dates').select('*').eq('partner_id', partnerId).eq('user_id', userId),
    supabaseAdmin.from('wishlist_items').select('*').eq('partner_id', partnerId).eq('user_id', userId),
    supabaseAdmin.from('places').select('*').eq('partner_id', partnerId).eq('user_id', userId),
    supabaseAdmin.from('people').select('*').eq('partner_id', partnerId).eq('user_id', userId),
  ])

  if (partnerRes.error) throw partnerRes.error
  const partner = partnerRes.data as Partner | null
  if (!partner) throw new Error('partner_not_found')

  if (datesRes.error) throw datesRes.error
  if (wishlistRes.error) throw wishlistRes.error
  if (placesRes.error) throw placesRes.error
  if (peopleRes.error) throw peopleRes.error

  return {
    partner,
    dates: (datesRes.data ?? []) as ImportantDate[],
    wishlist: (wishlistRes.data ?? []) as WishlistItem[],
    places: (placesRes.data ?? []) as Place[],
    people: (peopleRes.data ?? []) as Person[],
  }
}

export async function loadInbox(userId: string, partnerId: string): Promise<InboxItem[]> {
  const { data, error } = await supabaseAdmin
    .from('suggestions')
    .select('*')
    .eq('user_id', userId)
    .eq('partner_id', partnerId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as InboxItem[]
}

export type InboxSuggestionRow = {
  partner_id: string
  kind: import('../../src/types').SuggestionKindDb
  payload: Record<string, unknown>
  evidence?: string | null
  source: import('../../src/types').InboxSource
  status: import('../../src/types').InboxStatus
  key: string
}

export async function insertSuggestions(
  userId: string,
  rows: InboxSuggestionRow[],
): Promise<number> {
  if (rows.length === 0) return 0

  const payloads = rows.map((row) => ({
    user_id: userId,
    partner_id: row.partner_id,
    kind: row.kind,
    payload: row.payload,
    evidence: row.evidence ?? null,
    source: row.source,
    status: row.status,
    key: row.key,
  }))

  const { error } = await supabaseAdmin.from('suggestions').upsert(payloads, {
    onConflict: 'partner_id,key',
    ignoreDuplicates: true,
  })
  if (error) throw error
  return rows.length
}

export async function listUsersWithLinks(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from('chat_links')
    .select('user_id')
    .order('created_at', { ascending: true })

  if (error) throw error
  const ids = new Set<string>()
  for (const row of (data ?? []) as { user_id: string }[]) {
    if (row.user_id) ids.add(row.user_id)
  }
  return [...ids]
}

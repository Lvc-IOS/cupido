export type SuggestionKindDb = 'preference' | 'wish' | 'date' | 'person' | 'place'
export type InboxSource = 'import' | 'telegram' | 'whatsapp' | 'quick'
export type InboxStatus = 'pending' | 'accepted' | 'dismissed'

export interface InboxItem {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  kind: SuggestionKindDb
  payload: Record<string, unknown>
  evidence?: string | null
  source: InboxSource
  status: InboxStatus
  key: string
}

export interface ChatLink {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  source: 'telegram' | 'whatsapp'
  chat_ref: string
  chat_label?: string | null
  cursor?: string | null
  last_run_at?: string | null
  last_status?: string | null
}

export type SuggestionKindDb = 'preference' | 'wish' | 'date' | 'person' | 'place'
export type InboxSource = 'import' | 'telegram' | 'whatsapp' | 'quick'
export type InboxStatus = 'pending' | 'accepted' | 'dismissed'

export interface InboxItem {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  kind: SuggestionKindDb
  payload: Record<string, unknown>
  evidence?: string | null
  source: InboxSource
  status: InboxStatus
  key: string
}

export interface ChatLink {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  source: 'telegram' | 'whatsapp'
  chat_ref: string
  chat_label?: string | null
  cursor?: string | null
  last_run_at?: string | null
  last_status?: string | null
}

export type TableName =
  | 'partners'
  | 'important_dates'
  | 'wishlist_items'
  | 'places'
  | 'people'
  | 'date_nights'
  | 'flower_logs'
  | 'apologies'
  | 'suggestions'
  | 'chat_links'
  | 'suggestions'
  | 'chat_links'

export interface Partner {
  id: string
  user_id: string
  name: string
  favorite_dish?: string | null
  favorite_flowers?: string | null
  notes?: string | null
  archived_at?: string | null
  created_at: string
}

export interface ImportantDate {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  kind: 'birthday' | 'anniversary' | 'custom'
  label: string
  date: string
}

export interface WishlistItem {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  title: string
  note?: string | null
  url?: string | null
  price?: number | null
  starred: boolean
  purchased: boolean
}

export interface Place {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  name: string
  note?: string | null
  url?: string | null
  visited_at?: string | null
}

export interface Person {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  name: string
  relation?: string | null
  notes?: string | null
  birthday?: string | null
}

export interface DateNight {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  place_id?: string | null
  title: string
  happened_on: string
  notes?: string | null
}

export interface FlowerLog {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  sent_on: string
  note?: string | null
  next_due_on: string
}

export interface Apology {
  id: string
  user_id: string
  partner_id: string
  created_at: string
  situation: string
  suggestion: string
}

export interface TableMap {
  partners: Partner
  important_dates: ImportantDate
  wishlist_items: WishlistItem
  places: Place
  people: Person
  date_nights: DateNight
  flower_logs: FlowerLog
  apologies: Apology
  suggestions: InboxItem
  chat_links: ChatLink
}

export type NewRow<T> = Omit<T, 'id' | 'user_id' | 'created_at'>

export interface Data {
  partners: Partner[]
  important_dates: ImportantDate[]
  wishlist_items: WishlistItem[]
  places: Place[]
  people: Person[]
  date_nights: DateNight[]
  flower_logs: FlowerLog[]
  apologies: Apology[]
  suggestions: InboxItem[]
  chat_links: ChatLink[]
}

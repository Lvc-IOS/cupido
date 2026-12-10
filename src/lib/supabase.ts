import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const isDemo = import.meta.env.VITE_DEMO === '1'
export const isConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
)

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isConfigured) {
    throw new Error(
      'Configurazione Supabase mancante. Aggiungi VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nel file .env.',
    )
  }
  if (!client) {
    client = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    )
  }
  return client
}

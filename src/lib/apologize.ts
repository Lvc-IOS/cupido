import { getSupabase } from './supabase'

const isDemo = import.meta.env.VITE_DEMO === '1'

export async function getStatus(): Promise<boolean> {
  if (isDemo) return false
  try {
    const { data, error } = await getSupabase().functions.invoke('apologize', {
      body: { action: 'status' },
    })
    if (error) return false
    return data?.active === true
  } catch {
    return false
  }
}

export async function suggest(situation: string, partnerName: string): Promise<string> {
  if (isDemo) {
    throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
  }

  try {
    const { data, error } = await getSupabase().functions.invoke('apologize', {
      body: { action: 'suggest', situation, partnerName },
    })
    if (error) throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
    if (!data?.suggestion) throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
    return data.suggestion as string
  } catch (error) {
    if (error instanceof Error && error.message.includes('Non sono riuscito')) throw error
    throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
  }
}
import { getSupabase } from './supabase'

const isDemo = import.meta.env.VITE_DEMO === '1'

export async function getStatus(): Promise<boolean> {
  if (isDemo) return false
  try {
    const { data, error } = await getSupabase().functions.invoke('apologize', {
      body: { action: 'status' },
    })
    if (error) return false
    return data?.active === true
  } catch {
    return false
  }
}

export async function suggest(situation: string, partnerName: string): Promise<string> {
  if (isDemo) {
    throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
  }

  try {
    const { data, error } = await getSupabase().functions.invoke('apologize', {
      body: { action: 'suggest', situation, partnerName },
    })
    if (error) throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
    if (!data?.suggestion) throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
    return data.suggestion as string
  } catch (error) {
    if (error instanceof Error && error.message.includes('Non sono riuscito')) throw error
    throw new Error('Non sono riuscito a generare il suggerimento. Riprova tra poco.')
  }
}

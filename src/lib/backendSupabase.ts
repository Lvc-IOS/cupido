import type { TableName, TableMap, NewRow } from '../types'
import type { Backend } from './db'
import { getSupabase } from './supabase'

export const supabaseBackend: Backend = {
  async userId() {
    const {
      data: { user },
    } = await getSupabase().auth.getUser()
    if (!user) throw new Error('Utente non autenticato')
    return user.id
  },

  async list<T extends TableName>(table: T): Promise<TableMap[T][]> {
    const { data, error } = await getSupabase().from(table).select('*')
    if (error) throw new Error(error.message)
    return (data ?? []) as TableMap[T][]
  },

  async insert<T extends TableName>(table: T, row: NewRow<TableMap[T]>): Promise<TableMap[T]> {
    const { data, error } = await getSupabase().from(table).insert(row).select().single()
    if (error) throw new Error(error.message)
    return data as TableMap[T]
  },

  async update<T extends TableName>(
    table: T,
    id: string,
    patch: Partial<NewRow<TableMap[T]>>,
  ): Promise<TableMap[T]> {
    const { data, error } = await getSupabase()
      .from(table)
      .update(patch)
      .eq('id', id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as TableMap[T]
  },

  async remove(table: TableName, id: string): Promise<void> {
    const { error } = await getSupabase().from(table).delete().eq('id', id)
    if (error) throw new Error(error.message)
  },
}

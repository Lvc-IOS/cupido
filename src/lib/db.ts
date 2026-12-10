import type { TableName, TableMap, NewRow } from '../types'

export interface Backend {
  userId(): Promise<string>
  list<T extends TableName>(table: T): Promise<TableMap[T][]>
  insert<T extends TableName>(table: T, row: NewRow<TableMap[T]>): Promise<TableMap[T]>
  update<T extends TableName>(
    table: T,
    id: string,
    patch: Partial<NewRow<TableMap[T]>>,
  ): Promise<TableMap[T]>
  remove(table: TableName, id: string): Promise<void>
}

import { demoBackend } from './backendDemo'
import { supabaseBackend } from './backendSupabase'

export function getBackend(): Backend {
  return import.meta.env.VITE_DEMO === '1' ? demoBackend : supabaseBackend
}

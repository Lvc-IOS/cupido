import type { TableName, TableMap, NewRow, Data } from '../types'
import type { Backend } from './db'
import { makeSeed } from './demoData'
import { todayISO } from './dates'

class DemoBackend implements Backend {
  private data: Data
  private user = 'demo-user'

  constructor() {
    this.data = makeSeed(todayISO())
  }

  async userId(): Promise<string> {
    return this.user
  }

  private clone<T extends TableName>(table: T): TableMap[T][] {
    return (this.data[table] as TableMap[T][]).map((row) => ({ ...row })) as TableMap[T][]
  }

  async list<T extends TableName>(table: T): Promise<TableMap[T][]> {
    return this.clone(table)
  }

  async insert<T extends TableName>(table: T, row: NewRow<TableMap[T]>): Promise<TableMap[T]> {
    const full = {
      id: crypto.randomUUID(),
      user_id: this.user,
      created_at: new Date().toISOString(),
      ...row,
    } as TableMap[T]
    this.data[table] = [...this.data[table], full] as Data[typeof table]
    return full
  }

  async update<T extends TableName>(
    table: T,
    id: string,
    patch: Partial<NewRow<TableMap[T]>>,
  ): Promise<TableMap[T]> {
    const rows = this.data[table] as TableMap[T][]
    const idx = rows.findIndex((row) => row.id === id)
    if (idx === -1) throw new Error('Elemento non trovato')
    const updated = { ...rows[idx], ...patch }
    this.data[table] = [
      ...rows.slice(0, idx),
      updated,
      ...rows.slice(idx + 1),
    ] as Data[typeof table]
    return updated
  }

  async remove(table: TableName, id: string): Promise<void> {
    // Con una `table` non generica il target di assegnazione è l'intersezione di
    // tutti gli array, mentre `.filter` restituisce l'unione: cast al confine.
    this.data[table] = this.data[table].filter((row) => row.id !== id) as never
  }
}

export const demoBackend: Backend = new DemoBackend()

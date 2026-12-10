import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Data, TableName, TableMap, NewRow } from '../types'
import { getBackend } from '../lib/db'
import { useAuth } from './auth'

const emptyData: Data = {
  partners: [],
  important_dates: [],
  wishlist_items: [],
  places: [],
  people: [],
  date_nights: [],
  flower_logs: [],
  apologies: [],
  suggestions: [],
  chat_links: [],
}

export interface DataContextValue {
  data: Data
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  add: <T extends TableName>(table: T, row: NewRow<TableMap[T]>) => Promise<TableMap[T]>
  edit: <T extends TableName>(
    table: T,
    id: string,
    patch: Partial<NewRow<TableMap[T]>>,
  ) => Promise<TableMap[T]>
  del: (table: TableName, id: string) => Promise<void>
}

const DataContext = createContext<DataContextValue | undefined>(undefined)

export function DataProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const [data, setData] = useState<Data>(emptyData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const backend = getBackend()
    try {
      setLoading(true)
      setError(null)
      const tables: TableName[] = [
        'partners',
        'important_dates',
        'wishlist_items',
        'places',
        'people',
        'date_nights',
        'flower_logs',
        'apologies',
        'suggestions',
        'chat_links',
      ]
      const results = await Promise.all(tables.map((t) => backend.list(t)))
      const next: Data = {
        partners: results[0] as Data['partners'],
        important_dates: results[1] as Data['important_dates'],
        wishlist_items: results[2] as Data['wishlist_items'],
        places: results[3] as Data['places'],
        people: results[4] as Data['people'],
        date_nights: results[5] as Data['date_nights'],
        flower_logs: results[6] as Data['flower_logs'],
        apologies: results[7] as Data['apologies'],
        suggestions: results[8] as Data['suggestions'],
        chat_links: results[9] as Data['chat_links'],
      }
      setData(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il caricamento')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (status === 'signedIn') {
      void load()
    } else if (status === 'signedOut') {
      // Alla signout azzeriamo i dati in memoria: se un secondo utente accede
      // sullo stesso dispositivo non deve mai vedere le righe del precedente.
      setData(emptyData)
      setError(null)
      setLoading(true)
    }
  }, [status, load])

  const add: DataContextValue['add'] = useCallback(
    async (table, row) => {
      const backend = getBackend()
      const created = await backend.insert(table, row)
      setData((prev) => {
        const rows = prev[table] as TableMap[typeof table][]
        return { ...prev, [table]: [...rows, created] }
      })
      return created
    },
    [],
  )

  const edit: DataContextValue['edit'] = useCallback(
    async (table, id, patch) => {
      const backend = getBackend()
      const updated = await backend.update(table, id, patch)
      setData((prev) => {
        const rows = prev[table] as TableMap[typeof table][]
        const idx = rows.findIndex((row) => row.id === id)
        if (idx === -1) return prev
        return { ...prev, [table]: [...rows.slice(0, idx), updated, ...rows.slice(idx + 1)] }
      })
      return updated
    },
    [],
  )

  const del: DataContextValue['del'] = useCallback(
    async (table, id) => {
      const backend = getBackend()
      await backend.remove(table, id)
      setData((prev) => {
        const next = { ...prev }
        // `next[table]` richiede l'intersezione di tutti gli array, il filtro
        // restituisce l'unione: cast ristretto al confine.
        next[table] = (prev[table] as { id: string }[]).filter((row) => row.id !== id) as never
        if (table === 'partners') {
          const childTables: Exclude<TableName, 'partners'>[] = [
            'important_dates',
            'wishlist_items',
            'places',
            'people',
            'date_nights',
            'flower_logs',
            'apologies',
            'suggestions',
            'chat_links',
          ]
          for (const childTable of childTables) {
            const rows = prev[childTable] as { partner_id: string }[]
            next[childTable] = rows.filter((row) => row.partner_id !== id) as never
          }
        }
        return next
      })
    },
    [],
  )

  const value = useMemo<DataContextValue>(
    () => ({ data, loading, error, reload: load, add, edit, del }),
    [data, loading, error, load, add, edit, del],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData deve essere usato dentro DataProvider')
  return ctx
}

export function usePartnerData(partnerId: string | null | undefined) {
  const { data } = useData()
  return useMemo(() => {
    if (!partnerId) {
      return {
        partner: undefined,
        importantDates: [],
        wishlistItems: [],
        places: [],
        people: [],
        dateNights: [],
        flowerLogs: [],
        apologies: [],
        suggestions: [],
        chatLinks: [],
      }
    }
    return {
      partner: data.partners.find((p) => p.id === partnerId),
      importantDates: data.important_dates.filter((d) => d.partner_id === partnerId),
      wishlistItems: data.wishlist_items.filter((w) => w.partner_id === partnerId),
      places: data.places.filter((p) => p.partner_id === partnerId),
      people: data.people.filter((p) => p.partner_id === partnerId),
      dateNights: data.date_nights.filter((d) => d.partner_id === partnerId),
      flowerLogs: data.flower_logs.filter((f) => f.partner_id === partnerId),
      apologies: data.apologies.filter((a) => a.partner_id === partnerId),
      suggestions: data.suggestions.filter((s) => s.partner_id === partnerId),
      chatLinks: data.chat_links.filter((c) => c.partner_id === partnerId),
    }
  }, [data, partnerId])
}

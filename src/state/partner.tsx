import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Partner, NewRow } from '../types'
import { useData } from './data'

interface PartnerContextValue {
  activePartners: Partner[]
  archivedPartners: Partner[]
  selection: string | 'all'
  current: Partner | null
  select: (id: string | 'all') => void
  archive: (id: string) => Promise<void>
  unarchive: (id: string) => Promise<void>
  create: (name: string) => Promise<Partner>
}

const STORAGE_KEY = 'cupido.selection'

const PartnerContext = createContext<PartnerContextValue | undefined>(undefined)

function readStoredSelection(): string | 'all' | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === null ? null : value
  } catch {
    return null
  }
}

function writeSelection(value: string | 'all'): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // ignore store failures
  }
}

export function PartnerProvider({ children }: { children: ReactNode }) {
  const { data, add, edit } = useData()
  const [selection, setSelection] = useState<string | 'all'>('all')

  const activePartners = useMemo(
    () => data.partners.filter((p) => !p.archived_at),
    [data.partners],
  )
  const archivedPartners = useMemo(
    () => data.partners.filter((p) => p.archived_at),
    [data.partners],
  )

  // Determine default selection when data changes
  useEffect(() => {
    const stored = readStoredSelection()
    if (stored && stored !== 'all') {
      const exists = activePartners.some((p) => p.id === stored)
      if (exists && selection !== stored) {
        setSelection(stored)
        return
      }
    }

    const currentIsValid =
      selection === 'all' || activePartners.some((p) => p.id === selection)

    if (currentIsValid) return

    if (activePartners.length > 1) {
      setSelection('all')
    } else if (activePartners.length === 1) {
      setSelection(activePartners[0].id)
    }
  }, [activePartners, selection])

  const select = (id: string | 'all') => {
    setSelection(id)
    writeSelection(id)
  }

  const archive = async (id: string) => {
    await edit('partners', id, { archived_at: new Date().toISOString() })
  }

  const unarchive = async (id: string) => {
    await edit('partners', id, { archived_at: null })
  }

  const create = async (name: string): Promise<Partner> => {
    const newRow: NewRow<Partner> = { name }
    const created = await add('partners', newRow)
    select(created.id)
    return created
  }

  const current =
    selection === 'all' ? null : activePartners.find((p) => p.id === selection) ?? null

  const value = useMemo<PartnerContextValue>(
    () => ({
      activePartners,
      archivedPartners,
      selection,
      current,
      select,
      archive,
      unarchive,
      create,
    }),
    [activePartners, archivedPartners, selection, current],
  )

  return <PartnerContext.Provider value={value}>{children}</PartnerContext.Provider>
}

export function usePartner(): PartnerContextValue {
  const ctx = useContext(PartnerContext)
  if (!ctx) throw new Error('usePartner deve essere usato dentro PartnerProvider')
  return ctx
}

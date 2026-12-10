import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { FormEvent } from 'react'
import { useAuth } from '../state/auth'
import { useData } from '../state/data'
import { usePartner } from '../state/partner'
import { Button, Field, Sheet, inputClass } from '../ui'
import { PencilIcon, ChevronDownIcon, PlusIcon } from '../icons'
import { getTheme, setTheme, type ThemeChoice } from '../theme'
import { useGoToPartner } from '../lib/nav'

export function PartnerSwitcher() {
  const { activePartners, archivedPartners, selection, current, archive, unarchive, create } =
    usePartner()
  const goToPartner = useGoToPartner()
  const navigate = useNavigate()
  const { email, signOut } = useAuth()
  const { edit } = useData()
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDish, setEditDish] = useState('')
  const [editFlowers, setEditFlowers] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [newName, setNewName] = useState('')

  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(getTheme())

  const startEdit = (id: string) => {
    const p = [...activePartners, ...archivedPartners].find((x) => x.id === id)
    if (!p) return
    setEditingId(id)
    setEditName(p.name)
    setEditDish(p.favorite_dish ?? '')
    setEditFlowers(p.favorite_flowers ?? '')
    setEditNotes(p.notes ?? '')
  }

  const submitEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingId) return
    await edit('partners', editingId, {
      name: editName,
      favorite_dish: editDish || null,
      favorite_flowers: editFlowers || null,
      notes: editNotes || null,
    })
    setEditingId(null)
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    await create(newName.trim())
    setNewName('')
  }

  const handleTheme = (choice: ThemeChoice) => {
    setThemeChoice(choice)
    setTheme(choice)
  }

  const visibleName = current?.name ?? 'Tutte'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 items-center gap-2 rounded-2xl px-2 text-lg font-medium text-ink hover:bg-line/40"
      >
        <span className="truncate">{visibleName}</span>
        <ChevronDownIcon className="h-5 w-5 text-muted" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Le tue persone">
        {activePartners.length > 1 ? (
          <button
            type="button"
            onClick={() => {
              goToPartner('all')
              setOpen(false)
            }}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left ${
              selection === 'all' ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-line/40'
            }`}
          >
            <span>Tutte</span>
          </button>
        ) : null}

        {activePartners.map((p) => (
          <div key={p.id} className="flex items-center gap-2 py-1">
            <button
              type="button"
              onClick={() => {
                goToPartner(p.id)
                setOpen(false)
              }}
              className={`flex-1 rounded-xl px-4 py-3 text-left ${
                selection === p.id ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-line/40'
              }`}
            >
              {p.name}
            </button>
            <Button variant="ghost" size="sm" onClick={() => startEdit(p.id)} aria-label="Modifica">
              <PencilIcon className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (confirm(`Archiviare ${p.name}?`)) {
                  await archive(p.id)
                }
              }}
              aria-label="Archivia"
            >
              Archivia
            </Button>
          </div>
        ))}

        {editingId ? (
          <form onSubmit={submitEdit} className="mt-4 space-y-3 rounded-2xl border border-line bg-card p-4">
            <Field label="Nome">
              <input className={inputClass} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </Field>
            <Field label="Piatto preferito">
              <input className={inputClass} value={editDish} onChange={(e) => setEditDish(e.target.value)} />
            </Field>
            <Field label="Fiori preferiti">
              <input className={inputClass} value={editFlowers} onChange={(e) => setEditFlowers(e.target.value)} />
            </Field>
            <Field label="Note">
              <textarea
                className={inputClass}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                rows={3}
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">
                Salva
              </Button>
              <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
                Annulla
              </Button>
            </div>
          </form>
        ) : null}

        <form onSubmit={handleCreate} className="mt-5 space-y-2">
          <Field label="Aggiungi">
            <div className="flex gap-2">
              <input
                className={inputClass}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome"
              />
              <Button type="submit">
                <PlusIcon className="h-5 w-5" />
              </Button>
            </div>
          </Field>
        </form>

        {archivedPartners.length > 0 ? (
          <div className="mt-5">
            <p className="text-sm font-medium text-muted">Archiviate</p>
            {archivedPartners.map((p) => (
              <div key={p.id} className="mt-2 flex items-center gap-2">
                <span className="flex-1 text-ink">{p.name}</span>
                <Button variant="soft" size="sm" onClick={() => unarchive(p.id)}>
                  Ripristina
                </Button>
              </div>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          className="mt-6 w-full rounded-xl border border-line bg-card px-4 py-3 text-left text-sm text-ink hover:bg-line/30"
          onClick={() => {
            navigate('/onboarding')
            setOpen(false)
          }}
        >
          Rivedi la guida
        </button>

        <div className="mt-6 grid grid-cols-3 gap-2">
          {(['system', 'light', 'dark'] as ThemeChoice[]).map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => handleTheme(choice)}
              className={`rounded-xl border px-3 py-2 text-sm ${
                themeChoice === choice
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-card text-muted hover:bg-line/30'
              }`}
            >
              {choice === 'system' ? 'Sistema' : choice === 'light' ? 'Chiaro' : 'Scuro'}
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
          <span className="truncate text-sm text-muted">{email}</span>
          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            Esci
          </Button>
        </div>
      </Sheet>
    </>
  )
}

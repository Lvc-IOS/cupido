import { useState, type FormEvent } from 'react'
import type { Partner } from '../types'
import { useData } from '../state/data'
import { Button, Field, inputClass, textareaClass } from '../ui'

export function PreferencesForm({
  partner,
  onSaved,
}: {
  partner: Partner
  onSaved: () => void
}) {
  const { edit } = useData()
  const [name, setName] = useState(partner.name)
  const [dish, setDish] = useState(partner.favorite_dish ?? '')
  const [flowers, setFlowers] = useState(partner.favorite_flowers ?? '')
  const [notes, setNotes] = useState(partner.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Il nome è obbligatorio.')
      return
    }

    try {
      setSaving(true)
      await edit('partners', partner.id, {
        name: trimmedName,
        favorite_dish: dish.trim() || null,
        favorite_flowers: flowers.trim() || null,
        notes: notes.trim() || null,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare le preferenze.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Nome">
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
      </Field>

      <Field label="Piatto preferito">
        <input
          className={inputClass}
          value={dish}
          onChange={(e) => setDish(e.target.value)}
          placeholder="Pasta alla carbonara"
          maxLength={120}
        />
      </Field>

      <Field label="Fiori preferiti">
        <input
          className={inputClass}
          value={flowers}
          onChange={(e) => setFlowers(e.target.value)}
          placeholder="Peonie"
          maxLength={120}
        />
      </Field>

      <Field label="Note">
        <textarea
          className={textareaClass}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          maxLength={1000}
        />
      </Field>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : 'Salva'}
      </Button>
    </form>
  )
}

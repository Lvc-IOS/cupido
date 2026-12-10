import { useState, type FormEvent } from 'react'
import { useData } from '../state/data'
import { todayISO } from '../lib/dates'
import { Button, Field, inputClass, textareaClass } from '../ui'

interface OutingFormProps {
  partnerId: string
  onSaved: () => void
}

export function OutingForm({ partnerId, onSaved }: OutingFormProps) {
  const { add } = useData()
  const [title, setTitle] = useState('')
  const [dateISO, setDateISO] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    if (!title.trim()) {
      setError("Dai un titolo all'uscita.")
      return
    }
    if (!dateISO) {
      setError('Scegli una data.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await add('date_nights', {
        partner_id: partnerId,
        place_id: null,
        title: title.trim(),
        happened_on: dateISO,
        notes: notes.trim() || null,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Field label="Titolo">
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Es. Passeggiata al parco"
        />
      </Field>
      <Field label="Data">
        <input
          type="date"
          className={inputClass}
          value={dateISO}
          onChange={(e) => setDateISO(e.target.value)}
        />
      </Field>
      <Field label="Note" hint="Facoltative.">
        <textarea
          className={textareaClass}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : "Segna l'uscita"}
      </Button>
    </form>
  )
}

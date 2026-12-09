import { useId, useState, type FormEvent } from 'react'
import type { Person } from '../types'
import { useData } from '../state/data'
import { Button, Field, inputClass, textareaClass } from '../ui'

const RELATIONS = ['amica', 'amico', 'mamma', 'papà', 'sorella', 'fratello', 'collega', 'nonna']

interface PersonFormProps {
  partnerId: string
  person?: Person | null
  onSaved: () => void
}

export function PersonForm({ partnerId, person, onSaved }: PersonFormProps) {
  const { add, edit } = useData()
  const relationsId = useId()
  const [name, setName] = useState(person?.name ?? '')
  const [relation, setRelation] = useState(person?.relation ?? '')
  const [birthday, setBirthday] = useState(person?.birthday ?? '')
  const [notes, setNotes] = useState(person?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('Il nome è obbligatorio.')
      return
    }

    setSaving(true)
    setError(null)
    const row = {
      partner_id: partnerId,
      name: name.trim(),
      relation: relation.trim() || null,
      birthday: birthday || null,
      notes: notes.trim() || null,
    }

    try {
      if (person) await edit('people', person.id, row)
      else await add('people', row)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Field label="Nome">
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Es. Anna"
        />
      </Field>
      <Field label="Rapporto" hint="Libero: scegli un suggerimento o scrivi il tuo.">
        <input
          className={inputClass}
          list={relationsId}
          value={relation}
          onChange={(e) => setRelation(e.target.value)}
          placeholder="amica, mamma, collega…"
        />
        <datalist id={relationsId}>
          {RELATIONS.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </Field>
      <Field label="Compleanno" hint="Facoltativo, si ripete ogni anno.">
        <input
          type="date"
          className={inputClass}
          value={birthday}
          onChange={(e) => setBirthday(e.target.value)}
        />
      </Field>
      <Field label="Note" hint="Gusti, allergie, argomenti da evitare…">
        <textarea
          className={textareaClass}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : person ? 'Salva modifiche' : 'Aggiungi persona'}
      </Button>
    </form>
  )
}

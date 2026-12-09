import { useState, type FormEvent } from 'react'
import type { Place } from '../types'
import { useData } from '../state/data'
import { normalizeHttpUrl } from '../lib/url'
import { Button, Field, inputClass, textareaClass } from '../ui'

interface PlaceFormProps {
  partnerId: string
  place?: Place | null
  onSaved: () => void
}

export function PlaceForm({ partnerId, place, onSaved }: PlaceFormProps) {
  const { add, edit } = useData()
  const [name, setName] = useState(place?.name ?? '')
  const [note, setNote] = useState(place?.note ?? '')
  const [url, setUrl] = useState(place?.url ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('Il nome del luogo è obbligatorio.')
      return
    }

    const trimmedUrl = url.trim()
    const normalizedUrl = trimmedUrl ? normalizeHttpUrl(trimmedUrl) : null
    if (trimmedUrl && !normalizedUrl) {
      setError('Il link non sembra valido: usa un indirizzo http o https.')
      return
    }

    setSaving(true)
    setError(null)
    const row = {
      partner_id: partnerId,
      name: name.trim(),
      note: note.trim() || null,
      url: normalizedUrl,
    }

    try {
      if (place) await edit('places', place.id, row)
      else await add('places', row)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Field label="Nome del luogo">
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Es. Trattoria da Marco"
        />
      </Field>
      <Field label="Nota" hint="Perché ci vuoi andare, cosa ordinare…">
        <textarea
          className={textareaClass}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Field label="Link" hint="Facoltativo. Anche senza https://, lo sistemiamo noi.">
        <input
          type="url"
          className={inputClass}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="esempio.it"
        />
      </Field>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : place ? 'Salva modifiche' : 'Aggiungi luogo'}
      </Button>
    </form>
  )
}

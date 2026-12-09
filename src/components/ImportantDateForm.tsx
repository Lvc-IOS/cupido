import { useState, type FormEvent } from 'react'
import type { ImportantDate } from '../types'
import { useData } from '../state/data'
import { Button, Field, inputClass } from '../ui'

const KIND_DEFAULT_LABEL: Record<ImportantDate['kind'], string> = {
  birthday: 'Compleanno',
  anniversary: 'Anniversario',
  custom: '',
}

export function ImportantDateForm({
  partnerId,
  date,
  onSaved,
}: {
  partnerId: string
  date?: ImportantDate | null
  onSaved: () => void
}) {
  const { add, edit } = useData()
  const [kind, setKind] = useState<ImportantDate['kind']>(date?.kind ?? 'birthday')
  const [label, setLabel] = useState(date?.label ?? KIND_DEFAULT_LABEL.birthday)
  const [dateISO, setDateISO] = useState(date?.date ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeKind = (next: ImportantDate['kind']) => {
    // Precompila l'etichetta solo se l'utente non l'ha personalizzata.
    if (!label.trim() || label === KIND_DEFAULT_LABEL[kind]) {
      setLabel(KIND_DEFAULT_LABEL[next])
    }
    setKind(next)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setError(null)

    const trimmedLabel = label.trim()
    if (!trimmedLabel) {
      setError("Dai un nome alla data (es. «Compleanno»).")
      return
    }
    if (!dateISO) {
      setError('Scegli una data.')
      return
    }

    const payload = { partner_id: partnerId, kind, label: trimmedLabel, date: dateISO }

    try {
      setSaving(true)
      if (date) await edit('important_dates', date.id, payload)
      else await add('important_dates', payload)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare la data.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Tipo">
        <select
          className={inputClass}
          value={kind}
          onChange={(e) => changeKind(e.target.value as ImportantDate['kind'])}
        >
          <option value="birthday">Compleanno</option>
          <option value="anniversary">Anniversario</option>
          <option value="custom">Altro</option>
        </select>
      </Field>

      <Field label="Etichetta">
        <input
          className={inputClass}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Compleanno"
          maxLength={80}
        />
      </Field>

      <Field label="Data" hint="La ricorrenza si ripete ogni anno.">
        <input
          type="date"
          className={inputClass}
          value={dateISO}
          onChange={(e) => setDateISO(e.target.value)}
        />
      </Field>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : date ? 'Salva modifiche' : 'Aggiungi'}
      </Button>
    </form>
  )
}

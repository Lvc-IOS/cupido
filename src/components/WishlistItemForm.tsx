import { useState, type FormEvent } from 'react'
import type { WishlistItem } from '../types'
import { useData } from '../state/data'
import { Button, Field, inputClass, textareaClass } from '../ui'
import { normalizeHttpUrl } from '../lib/url'

interface WishlistItemFormProps {
  partnerId: string
  item?: WishlistItem | null
  onSaved: () => void
}

export function WishlistItemForm({ partnerId, item, onSaved }: WishlistItemFormProps) {
  const { add, edit } = useData()
  const [title, setTitle] = useState(item?.title ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [starred, setStarred] = useState(item?.starred ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Il titolo è obbligatorio.')
      return
    }

    let priceValue: number | null = null
    if (price.trim()) {
      const parsed = Number(price.replace(',', '.'))
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError('Il prezzo deve essere un numero positivo.')
        return
      }
      priceValue = parsed
    }

    let urlValue: string | null = null
    if (url.trim()) {
      urlValue = normalizeHttpUrl(url)
      if (!urlValue) {
        setError('Inserisci un link valido (http o https).')
        return
      }
    }

    const payload = {
      partner_id: partnerId,
      title: trimmedTitle,
      note: note.trim() || null,
      url: urlValue,
      price: priceValue,
      starred,
      purchased: item?.purchased ?? false,
    }

    try {
      setSaving(true)
      if (item) await edit('wishlist_items', item.id, payload)
      else await add('wishlist_items', payload)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non sono riuscito a salvare il desiderio.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Cosa le piacerebbe">
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Peonie, un libro, una cena…"
          maxLength={120}
        />
      </Field>

      <Field label="Nota" hint="Taglia, colore, dove si compra…">
        <textarea
          className={textareaClass}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Prezzo (€)">
          <input
            className={inputClass}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            placeholder="45"
          />
        </Field>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-muted">In evidenza</span>
          <button
            type="button"
            aria-pressed={starred}
            onClick={() => setStarred((value) => !value)}
            className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors ${
              starred
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line bg-card text-muted'
            }`}
          >
            {starred ? '★ In evidenza' : '☆ Normale'}
          </button>
        </div>
      </div>

      <Field label="Link" hint="Se manca https:// lo aggiungo io.">
        <input
          className={inputClass}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          inputMode="url"
          placeholder="esempio.it/prodotto"
        />
      </Field>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? 'Salvo…' : item ? 'Salva modifiche' : 'Aggiungi'}
      </Button>
    </form>
  )
}

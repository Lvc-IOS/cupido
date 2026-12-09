import type { Data, Partner, ImportantDate, WishlistItem, Place, Person, DateNight, FlowerLog, Apology, InboxItem } from '../types'
import { addDays } from './dates'
import { itemKey } from './inbox'

const uid = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

const nowISO = (): string => new Date().toISOString()

export function makeSeed(todayISO: string): Data {
  const giuliaId = uid()
  const martinaId = uid()

  const giulia: Partner = {
    id: giuliaId,
    user_id: 'demo-user',
    name: 'Giulia',
    favorite_dish: 'Pasta alla carbonara',
    favorite_flowers: 'Peonie',
    notes: 'Dati di esempio',
    archived_at: null,
    created_at: nowISO(),
  }

  const martina: Partner = {
    id: martinaId,
    user_id: 'demo-user',
    name: 'Martina',
    favorite_dish: 'Risotto ai funghi',
    favorite_flowers: 'Girasoli',
    notes: 'Dati di esempio',
    archived_at: null,
    created_at: nowISO(),
  }

  const importantDates: ImportantDate[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      kind: 'birthday',
      label: 'Compleanno',
      date: addDays(todayISO, 9),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      kind: 'anniversary',
      label: 'Anniversario',
      date: addDays(todayISO, 60),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: martinaId,
      created_at: nowISO(),
      kind: 'birthday',
      label: 'Compleanno',
      date: addDays(todayISO, 120),
    },
  ]

  const wishlistItems: WishlistItem[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
      title: 'Scarpe da corsa',
      note: 'Numero 38',
      url: 'https://example.com/scarpe',
      price: 79.99,
      starred: true,
      purchased: false,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
      title: 'Set di pennelli per acquerello',
      note: null,
      url: 'https://example.com/pennelli',
      price: 32.5,
      starred: false,
      purchased: false,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
      title: 'Cena al ristorante giapponese',
      note: 'Prenotare per due',
      url: null,
      price: null,
      starred: false,
      purchased: false,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
      title: 'Libro di poesie',
      note: null,
      url: null,
      price: 14.9,
      starred: false,
      purchased: false,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: martinaId,
      created_at: nowISO(),
      title: 'Orecchini in argento',
      note: 'Confezione regalo',
      url: null,
      price: 45,
      starred: false,
      purchased: false,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: martinaId,
      created_at: nowISO(),
      title: 'Ciondolo con iniziale',
      note: null,
      url: 'https://example.com/ciondolo',
      price: 25,
      starred: false,
      purchased: false,
    },
  ]

  const places: Place[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Bistrot Milano',
      note: 'Cucina di stagione, prenotare vicino alla finestra',
      url: 'https://example.com/bistrot',
      visited_at: null,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Villa Necchi Campiglio',
      note: 'Mostra temporanea',
      url: null,
      visited_at: null,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Piccolo Teatro Strehler',
      note: 'Spettacolo in prima serata',
      url: null,
      visited_at: null,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Passeggiata sui Navigli',
      note: 'Aperitivo al tramonto',
      url: null,
      visited_at: addDays(todayISO, -20),
    },
  ]

  const people: Person[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Mamma',
      relation: 'Madre',
      notes: 'Ama i tulipani',
      birthday: addDays(todayISO, -30),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Papà',
      relation: 'Padre',
      notes: null,
      birthday: null,
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      name: 'Sorella',
      relation: 'Sorella',
      notes: 'Studia architettura',
      birthday: addDays(todayISO, 45),
    },
  ]

  const dateNights: DateNight[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      place_id: null,
      title: 'Cena a sorpresa',
      happened_on: addDays(todayISO, -10),
      notes: 'Ristorante consigliato da un amico',
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      place_id: null,
      title: 'Serata cinema',
      happened_on: addDays(todayISO, -35),
      notes: 'Film italiano',
    },
  ]

  const flowerLogs: FlowerLog[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      sent_on: addDays(todayISO, -40),
      note: 'Peonie bianche',
      next_due_on: addDays(todayISO, 5),
    },
  ]

  const apologies: Apology[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      situation: 'Ho dimenticato il pranzo della domenica',
      suggestion: 'Invitala per una cena nei prossimi giorni e porta le peonie',
    },
  ]

  const suggestions: InboxItem[] = [
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      kind: 'wish',
      payload: { title: 'Zaino da trekking' },
      evidence: 'Mi servirebbe uno zaino da trekking per aprile',
      source: 'import',
      status: 'pending',
      key: itemKey('wish', { title: 'Zaino da trekking' }),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      kind: 'preference',
      payload: { category: 'cibo', text: 'sushi del giovedì' },
      evidence: 'Il sushi del giovedì è il mio preferito',
      source: 'import',
      status: 'pending',
      key: itemKey('preference', { category: 'cibo', text: 'sushi del giovedì' }),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: giuliaId,
      created_at: nowISO(),
      kind: 'date',
      payload: { kind: 'custom', label: 'Concerto', date: addDays(todayISO, 45) },
      evidence: 'C’è un concerto che vorrei vedere',
      source: 'import',
      status: 'pending',
      key: itemKey('date', { kind: 'custom', label: 'Concerto' }),
    },
    {
      id: uid(),
      user_id: 'demo-user',
      partner_id: martinaId,
      created_at: nowISO(),
      kind: 'place',
      payload: { name: 'Enoteca Rossi' },
      evidence: 'Ho sentito parlare benissimo dell’Enoteca Rossi',
      source: 'import',
      status: 'pending',
      key: itemKey('place', { name: 'Enoteca Rossi' }),
    },
  ]

  return {
    partners: [giulia, martina],
    important_dates: importantDates,
    wishlist_items: wishlistItems,
    places,
    people,
    date_nights: dateNights,
    flower_logs: flowerLogs,
    apologies,
    suggestions,
    chat_links: [],
  }
}

# Cupido 💘

Cupido è un **relationship copilot**: un promemoria intelligente per le relazioni. Ti aiuta a non dimenticare compleanni e anniversari, a raccogliere idee regalo e posti da provare, e a trovare le parole giuste quando serve.

È **multi-persona**: con lo stesso account puoi seguire più persone (partner, ma anche familiari o amici). Tutto è isolato per utente tramite **RLS** su Supabase: ogni utente vede e modifica solo le proprie righe.

## Funzionalità (MVP)

- **Persone**: creazione e archiviazione, con dettagli utili (piatto preferito, fiori preferiti, note).
- **Date importanti**: compleanni, anniversari e ricorrenze personalizzate; ricorrenza annuale con gestione del 29 febbraio e conteggio dei giorni.
- **Wishlist**: idee regalo con link, prezzo, priorità ("stellina") e stato acquistato.
- **Posti**: locali e luoghi da provare, con link, note e data di visita.
- **Date night**: suggerimento di un posto non ancora visitato e storico delle uscite.
- **Fiori**: registro degli invii e prossima data suggerita.
- **Persone vicine**: familiari e amici, con compleanno e note.
- **"Fare pace"**: suggerimento di scuse generato da DeepSeek a partire da una breve descrizione della situazione (opzionale).
- **Promemoria in-app**: gli elementi in scadenza sono evidenziati in dashboard.

## Fuori ambito

- **Nessuna lettura dei messaggi**: Cupido non accede a chat, SMS, email o social network.
- **Nessun ordine o acquisto automatico**: i link della wishlist sono solo riferimenti.
- Nessuna geolocalizzazione e nessun tracciamento pubblicitario.

## Stack

- **Frontend**: React + TypeScript, Vite, React Router (SPA).
- **Backend**: Supabase (Postgres, Auth, Row Level Security, Edge Functions).
- **Suggerimenti**: DeepSeek, chiamato esclusivamente dalla Edge Function.
- **Test**: `npm test`.

## Struttura delle cartelle

```text
src/
  components/   form e componenti riutilizzabili
  lib/          backend (Supabase o demo), date, suggerimenti, utility
  pages/        schermate dell'app (Dashboard, "Fare pace", …)
  state/        context React: auth, dati, persona attiva, tema
  types.ts      tipi condivisi e schema delle tabelle
  ui.tsx        primitive UI (Button, Field, Sheet, …)
supabase/
  migrations/            schema del database e policy RLS
  functions/apologize/   Edge Function per il suggerimento DeepSeek
```

## Setup locale

```bash
npm install
cp .env.example .env.local
npm run dev
```

- Riempi `.env.local` con `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. La anon key è pubblica per design: la protezione dei dati è demandata alle policy RLS.
- Per provare l'app **senza backend**, imposta `VITE_DEMO=1` in `.env.local`: i dati sono finti e vivono in memoria (`src/lib/backendDemo.ts`), quindi si azzerano al refresh. In demo il suggerimento "Fare pace" è disabilitato.
- `npm test` esegue i test, `npm run build` genera il bundle di produzione in `dist/`.

## Supabase

1. Crea un progetto **nuovo** dal dashboard di Supabase (non riusare un progetto esistente).
2. Collega la CLI: `supabase link --project-ref <project-ref>`.
3. Applica le migrazioni: `supabase db push` (usa i file in `supabase/migrations/`).
4. In **Authentication** abilita il provider **Email/Password** e imposta **Site URL** e **Redirect URLs** all'URL del sito (es. `http://localhost:5173` in locale e l'URL di produzione dopo il deploy).

### Come funziona l'isolamento (RLS)

Ogni tabella ha una colonna `user_id` con policy che la vincolano a `auth.uid()`: le query vedono solo le righe dell'utente collegato. Le tabelle figlie (`important_dates`, `wishlist_items`, `places`, `people`, `date_nights`, `flower_logs`, `apologies`) hanno inoltre una **foreign key composta** `(partner_id, user_id)` verso `partners`: una riga non può quindi puntare alla persona di un altro utente, nemmeno forzando una chiamata diretta all'API.

Per verificarlo, crea due utenti di prova:

- con l'utente **A** crea una persona e qualche data importante;
- accedi con **B**: non deve vedere nulla di A;
- prova a inserire via API una riga con il `partner_id` di A: la FK composta e le policy la rifiutano.

## Suggerimento "Fare pace" (DeepSeek)

La Edge Function `supabase/functions/apologize` genera il testo delle scuse. La chiave resta sui server Supabase e **non è mai nel client**.

```bash
supabase secrets set DEEPSEEK_API_KEY=...
supabase secrets set DEEPSEEK_MODEL=deepseek-chat   # opzionale
supabase functions deploy apologize
```

Se la chiave non è configurata, la funzione risponde `enabled: false` e l'interfaccia mostra lo stato disattivato, senza suggerimenti finti.

## Deploy del frontend

Cloudflare Pages o Vercel, con:

- **Build command**: `npm run build`
- **Output directory**: `dist`
- **Variabili d'ambiente**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

Il fallback SPA è già incluso: `public/_redirects` per Cloudflare Pages/Netlify e `vercel.json` per Vercel, così le rotte lato client non danno 404 al refresh. Dopo il deploy aggiorna **Site URL** e **Redirect URLs** in Supabase Authentication.

## Installazione su iPhone

Apri il sito in **Safari** → **Condividi** → **Aggiungi a Home**. L'app si apre a schermo intero come una PWA.

## Notifiche

Al momento i promemoria sono solo **in-app**. Per il Web Push serviranno: chiavi **VAPID**, una tabella di **subscription** per dispositivo e un **cron/Edge Function** che invia le notifiche alla scadenza. È un passo successivo, non ancora implementato.

## Privacy e note

- I dati sono **sensibili**: fai backup periodici del database (dashboard Supabase o `supabase db dump`) e non condividere le credenziali.
- La **anon key** è pubblica per design: la sicurezza dipende dalle policy RLS, non dal segreto della chiave.
- L'app **non usa tracker** né analytics di terze parti. La modalità demo non invia nulla a Supabase.

## Prossimi passi

- Web Push e notifiche programmate (compleanni, fiori, date night).
- Export/import dei dati e backup guidato.
- Foto e ricordi legati alle persone e alle uscite.
- Miglioramento dei suggerimenti ("Fare pace", date night) e preferenze per persona.

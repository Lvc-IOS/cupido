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
- **Importa chat** (`/importa`): carichi l'export `.txt` di WhatsApp (Android `gg/mm/aa, hh:mm - Nome: msg` e iOS `[gg/mm/aa, hh:mm:ss] Nome: msg`) o incolli del testo. La chat viene letta nel browser, ridotta e divisa in blocchi, poi analizzata dalla Edge Function `analyze-chat` (DeepSeek, solo lato server). La persona viene riconosciuta dal nome del file ("Chat WhatsApp con Giulia.txt") o dai partecipanti; se è chiaro l'analisi parte da sola. Quando il riconoscimento non è chiaro ti chiede quale persona, e puoi crearne una nuova in un solo passaggio.
- **Novità** (`/novita`): tutte le proposte (da import, Telegram, WhatsApp) finiscono in un'unica casella. Ogni scheda mostra la persona, il tipo, la citazione di prova «…» e due tasti: **Accetta** e **Scarta** (su telefono anche con lo swipe: destra accetta, sinistra scarta), più **Accetta tutto**. Un badge sulla tab conta le novità in attesa. Le proposte scartate non ricompaiono.
- **Aggiunta rapida**: un solo campo ("vuole le Nike 38", "compleanno 18 dic") viene interpretato e messo nella tabella giusta. Con DeepSeek disponibile usa l'LLM, in demo usa regole semplici. Mostra un'anteprima, salva e permette di annullare.
- **Collega** (`/collega`): collega Telegram (API ufficiale) e, solo come prototipo privato, WhatsApp tramite il server in `server/`.
- **Onboarding** (`/onboarding`): al massimo 3 schermate: nome, importa o collega, prime novità.
- **Condivisione da Android**: Cupido è un *Web Share Target*, quindi da WhatsApp → Esporta chat → Condividi → Cupido la chat arriva direttamente all'import. Su iPhone non è supportato: la pagina mostra una guida in 3 passi.

## Fuori ambito

- **Nessuna lettura automatica dei messaggi di default**: l'import di una chat parte sempre da un file o da un testo che incolli tu. I connettori Telegram e WhatsApp (vedi sotto) sono opzionali e leggono solo la chat che colleghi.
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
  migrations/               schema del database e policy RLS
  functions/apologize/      Edge Function per il suggerimento DeepSeek
  functions/analyze-chat/   Edge Function per l'analisi delle chat e l'aggiunta rapida
server/                     servizio Node (connettori Telegram e WhatsApp), da eseguire su una VM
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

## Analisi delle chat (Edge Function `analyze-chat`)

```bash
supabase secrets set DEEPSEEK_API_KEY=...     # la stessa chiave usata da "Fare pace"
supabase functions deploy analyze-chat
```

- Azioni: `status` (dice se la chiave c'è), `analyze` (un blocco di trascrizione → JSON con preferenze, desideri, date, persone, luoghi e un breve riassunto del tono, ogni voce con una citazione di prova), `quick` (una riga dell'aggiunta rapida).
- La risposta del modello usa `response_format: json_object` e viene **validata** sia nella funzione sia nel client (`validateAnalysis`): voci senza citazione, categorie sconosciute e date non valide vengono scartate.
- **La chat originale non viene salvata**: resta in memoria nel browser e nel server solo per la durata dell'analisi. Si salvano solo le proposte che confermi tu; la citazione di prova viene cancellata quando accetti o scarti.
- In modalità demo (`VITE_DEMO=1`) c'è una chat di esempio e un'analisi finta e deterministica, senza chiave.

## Server dei connettori (`server/`)

Un piccolo servizio Node (Fastify, TypeScript) che in futuro girerà sulla VM Oracle di Luca. **Non è ancora stato distribuito.** Alimenta la stessa pipeline di analisi dell'import (estrazione → DeepSeek → proposte nella casella **Novità**).

- **Telegram**: API utente ufficiale MTProto (GramJS). Login da app: numero → codice → eventuale password 2FA. Scegli una chat privata per persona e il server legge gli ultimi N messaggi o quelli da una data.
- **WhatsApp**: dispositivo collegato tramite Baileys, abbinamento con QR o codice mostrato nell'app. **Prototipo privato e non ufficiale**: è contro i termini di WhatsApp e c'è il rischio di ban del numero. È spento di default (`ENABLE_WHATSAPP=false`).
- **Automatico dopo il collegamento**: una volta collegata una chat a una persona, il server analizza da solo i nuovi messaggi ogni notte (`NIGHTLY_HOUR`, ora di Roma), e su richiesta con il tasto **Aggiorna**. Il punto di avanzamento è salvato in `chat_links.cursor`, così non si rianalizza ciò che è già stato visto.
- **Sicurezza**: ogni richiesta richiede il JWT Supabase dell'utente (verificato lato server) e tutto è filtrato per utente. Le sessioni dei connettori sono cifrate con **AES-256-GCM** (`SESSION_ENC_KEY`) nella tabella `connector_sessions`, che non ha policy RLS per i client (solo il service role). I messaggi esistono solo in memoria: non vengono mai scritti né loggati. **Scollega** elimina sessione e collegamenti. Gli endpoint di login hanno un limite di 5 richieste ogni 10 minuti, quelli di sincronizzazione 6 all'ora per utente.

### Variabili d'ambiente (`server/.env`, vedi `server/.env.example`)

| Variabile | A cosa serve |
|---|---|
| `PORT` | porta HTTP (default 8787) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | progetto Supabase; la service role resta solo sul server |
| `SESSION_ENC_KEY` | chiave AES-256 in base64 di 32 byte: `openssl rand -base64 32` |
| `DEEPSEEK_API_KEY` (`DEEPSEEK_MODEL` opzionale) | analisi delle chat |
| `ALLOWED_ORIGINS` | origini del frontend separate da virgola (CORS) |
| `TELEGRAM_API_ID`, `TELEGRAM_API_HASH` | da [my.telegram.org](https://my.telegram.org) → *API development tools* |
| `ENABLE_WHATSAPP` | `true` abilita il prototipo WhatsApp (default `false`) |
| `NIGHTLY_HOUR` | ora (Roma) dell'analisi notturna, default 3 |
| `TRUST_PROXY` | `true` dietro un reverse proxy |

### Avvio con Docker Compose sulla VM

```bash
cd server
cp .env.example .env        # riempi i valori, non committare .env
docker compose up -d --build
curl http://127.0.0.1:8787/health
```

Il `Dockerfile` si costruisce dalla radice del repo perché riusa i moduli puri di `src/lib`. La porta è pubblicata solo su `127.0.0.1`: metti davanti un reverse proxy con HTTPS (Caddy o nginx) e aggiungi l'origine del frontend a `ALLOWED_ORIGINS`. Nel frontend imposta `VITE_SERVER_URL` all'URL HTTPS del server.

Senza Docker: `cd server && npm install && npm run build && npm start`.

### Nota legale

Leggere in automatico i messaggi di una terza persona senza il suo consenso è un problema per il GDPR se il prodotto viene pubblicato. L'import manuale di una chat in cui sei coinvolto è la via più sicura; i connettori vanno usati solo in privato.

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

import type { Analysis } from './analysis'

export const DEMO_CHAT = `I messaggi sono crittografati end-to-end

18/11/24, 09:15 - Giulia: Ciao Luca! Come stai?
18/11/24, 09:17 - Luca: Bene! Finalmente un po' di sole. Tu?
18/11/24, 09:20 - Giulia: Benissimo! Ieri ho fatto yoga e mi sono rilassata un sacco.
18/11/24, 09:21 - Luca: Che bello. Mi piacerebbe provare.
18/11/24, 09:22 - Giulia: Dovresti venire con me una volta! Mi piace tantissimo lo yoga.
18/11/24, 12:05 - Giulia: A pranzo ho mangiato la pasta alla carbonara da Mario. È il mio comfort food preferito!
18/11/24, 12:06 - Luca: Ahh, anche a me piace molto.
20/11/24, 18:42 - Giulia: Sai cosa? Ho visto un corso di ceramica bellissimo. Adoro la ceramica, è rilassante!
20/11/24, 18:44 - Luca: Stavo pensando di regalarti qualcosa di creativo...
20/11/24, 18:45 - Giulia: Hmm un set di pennelli per acquerello che ho visto in vetrina sarebbe perfetto!
20/11/24, 18:46 - Luca: Prendo nota :)
21/11/24, 13:30 - Giulia: Domani ordino il sushi del giovedì, ci sei?
21/11/24, 13:32 - Luca: Non mancherei.
21/11/24, 13:33 - Giulia: Perfetto! Il sushi del giovedì da Tokyo Table è irrinunciabile.
22/11/24, 19:05 - Giulia: Sei mai stato al ristorante giapponese ai Navigli? Vorrei provarlo questo weekend!
22/11/24, 19:06 - Luca: Ci sono stato una volta, molto buono.
22/11/24, 19:07 - Giulia: Anche Bistrot Milano mi ispira tantissimo.
22/11/24, 19:08 - Luca: Aggiungo alla lista.
23/11/24, 10:11 - Giulia: Ho parlato con Marta. Dice che la prossima settimana è libera per un caffè.
23/11/24, 10:12 - Luca: Perfetto, organizziamo.
23/11/24, 10:13 - Giulia: Anche mia madre Anna vorrebbe venire.
23/11/24, 10:14 - Luca: Devo portare qualcosa?
23/11/24, 10:15 - Giulia: Mia sorella Sara studia architettura, può consigliarci un posto carino.
23/11/24, 10:16 - Luca: Bello!
24/11/24, 21:00 - Giulia: Il mio compleanno è il 18 dicembre, ricordati!
24/11/24, 21:01 - Luca: Certo che me lo ricordo.
24/11/24, 21:02 - Giulia: E il nostro anniversario è il 7 febbraio 2024: quest'anno dobbiamo festeggiare bene.
25/11/24, 08:30 - Giulia: Ho comprato dei fiori finti, ma mi hanno ricordato quanto odio i fiori finti. I fiori finti proprio no.
25/11/24, 08:31 - Luca: Ahah capito.
25/11/24, 08:32 - Giulia: Le peonie invece sono meravigliose, le adoro.
25/11/24, 08:33 - Luca: Lo tengo a mente.
25/11/24, 18:10 - Giulia: <Media omessi>
25/11/24, 18:11 - Luca: Che bel posto!`

export const DEMO_CHAT_NOTE = 'Chat di esempio — dati inventati'
export const DEMO_FILE_NAME = 'Chat WhatsApp con Giulia.txt'

export const DEMO_ANALYSIS: Analysis = {
  summary: 'Tono affettuoso e giocoso, con gusti chiari e voglia di provare cose nuove.',
  preferences: [
    { category: 'piatto', text: 'Ama la pasta alla carbonara', evidence: 'la pasta alla carbonara' },
    { category: 'fiori', text: 'Adora le peonie', evidence: 'Le peonie' },
    { category: 'attività', text: 'Pratica yoga', evidence: 'yoga' },
    { category: 'attività', text: 'Ama la ceramica', evidence: 'ceramica' },
    { category: 'luoghi', text: 'Vuole provare il ristorante giapponese ai Navigli', evidence: 'ristorante giapponese ai Navigli' },
  ],
  wishlist: [
    { title: 'Set di pennelli per acquerello', evidence: 'un set di pennelli per acquerello' },
    { title: 'Cena da Ristorante giapponese ai Navigli', evidence: 'ristorante giapponese ai Navigli' },
    { title: 'Bistrot Milano', evidence: 'Bistrot Milano' },
  ],
  dates: [
    { label: 'Compleanno', date: '2024-12-18', kind: 'birthday', evidence: 'Il mio compleanno è il 18 dicembre' },
    { label: 'Anniversario', date: '2024-02-07', kind: 'anniversary', evidence: 'il nostro anniversario è il 7 febbraio 2024' },
  ],
  people: [
    { name: 'Marta', relation: 'amica', context: '', evidence: 'Marta' },
    { name: 'Anna', relation: 'madre', context: '', evidence: 'Anna' },
    { name: 'Sara', relation: 'sorella', context: '', evidence: 'Sara' },
  ],
  places: [
    { name: 'Ristorante giapponese ai Navigli', evidence: 'al ristorante giapponese ai Navigli' },
    { name: 'Bistrot Milano', evidence: 'Bistrot Milano' },
  ],
}

<!-- source: 53ca93c34695 -->
# Social: Lore

Lore è ciò di cui è fatto il tuo mondo: la città, le sue regole e fazioni, e la vita privata di ogni personaggio. Lo scrivi come voci brevi. Quando giochi una scena o scrivi nel Messenger, al modello vengono dette le voci che si adattano al luogo e a ciò che viene detto, così il bar è lo stesso bar ogni volta. Aprilo con "Altro" in fondo alla barra, poi "Lore" (sul telefono: il riquadro "Lore" su "Altro").

Lore non è un registro di ciò che è successo. Ciò che i personaggi hanno detto nelle chat, le note che il Messenger tiene e i riassunti delle scene restano dove sono. Lore è la parte che scrivi tu e che cambia lentamente.

## Due libri

- **Mondo** è un libro solo, condiviso da tutti in una scena: la città, le sue leggi, una gilda, un'alluvione tre primavere fa.
- **Personaggio** è un libro a sé per ogni personaggio. Solo quel personaggio lo conosce. In una scena con più personaggi a ciascuno viene detto solo il suo libro, e il prompt lo dice; le voci di un altro personaggio non vengono mai messe sotto il suo nome. Scegli il personaggio in cima alla scheda. Lo stesso libro compare nel profilo del personaggio, sotto **Vita**, scheda **Libro della vita**, accanto alle settimane che il personaggio ricorda; il suo **Apri nel Lore** ti porta qui con quel personaggio scelto.

Ogni scheda mostra quante voci contiene. Premi "Nuova voce" (nella barra del titolo; sul telefono, nella pagina) per scriverne una. Ogni voce è una scheda con una striscia del colore del suo tipo, le sue parole chiave come chip e il suo testo (quelli lunghi si piegano: "Altro"). I pulsanti su una scheda: **Modifica** (la finestra), **Disattiva** (resta, ma nessuno la legge; premi di nuovo per attivarla), **Ricorda sempre** (la fissa come l'interruttore "Sempre") e **Elimina** (chiede prima). Un campo di ricerca cerca nei titoli, nei testi e nelle parole chiave; le pillole sopra la lista filtrano per tipo e mostrano quante voci ha ogni tipo.

## Una voce

- **Titolo** (60 caratteri) e **tipo**: luogo, quartiere, fazione, evento, regola o altro. Il tipo è un'etichetta per te, tranne per un evento, che ha un tempo (vedi Eventi sotto).
- **Che cosa è vero**: fatti semplici in terza persona, fino a 1000 caratteri (aumenta questo in Impostazioni > Lore). Il modello li legge come sfondo, mai come ordini; le parentesi angolari e i tag vengono tagliati via.
- **Sempre attiva**: la voce entra in ogni scena. Tienine poche.
- **Parole chiave** (fino a dodici): la voce entra quando una di esse viene detta nelle ultime tre righe della scena. Una parola chiave può essere una frase; ogni sua parola deve esserci. Le desinenze non contano ("gate" trova "gates", "зона" trova "зоні"). Scrivi le parole chiave in inglese e in ogni lingua scelta in Impostazioni > Lore.
- **Dove si applica**: quartieri e luoghi della città. La voce entra quando la scena è in uno di quei luoghi, o ovunque in uno di quei quartieri.
- **Attiva**: disattivata tiene la voce ma le scene la saltano.
- **Privato** (solo libro del mondo): mai mostrato al forum, ai club o ai messaggi che i personaggi si scrivono tra loro. Le scene e il Messenger la leggono comunque.

## Che cosa legge una scena

Quando entri, e di nuovo a ogni turno, la scena sceglie le voci in questo ordine finché la sua stanza è piena: quelle sempre attive, poi quelle legate a questo luogo, poi quelle legate a questo quartiere, poi quelle la cui parola chiave è stata detta. Le voci del mondo entrano una volta, sotto il luogo. Le voci di un personaggio entrano nel blocco di quel personaggio. Una voce che non ci sta viene saltata e una più piccola può comunque entrare. Il copione di una scena è scritto dal luogo da solo (il suo nome e la sua riga); un turno legge anche le ultime tre righe.

La stanza è in caratteri, impostata in Impostazioni > Lore: sempre attive 2500, il copione di una scena 6000, il turno di una scena 4000, una risposta del Messenger 3000, un post del forum 2000, un messaggio di un club 2000, un messaggio tra personaggi 2000, una voce 1000. Sono tetti, non obiettivi: alzali se delle voci restano fuori.

## Che cosa legge il Messenger

A ogni risposta di un personaggio nel Messenger, e a ogni messaggio che scrive per primo, vengono dette lo stesso tipo di voci: il libro del mondo e il libro di quel personaggio, mai quello di un altro. L'ordine è lo stesso (sempre attive, luogo, quartiere, parole chiave), e le parole chiave si cercano nelle ultime tre battute della chat, tue e sue. Il luogo e il quartiere contano solo quando "Dillo al personaggio dove si trova" è attivo in Impostazioni > Messenger; altrimenti una voce di luogo rivelerebbe dove si trova il personaggio. Al personaggio i fatti del mondo vengono detti come sfondo su cui attingere e i suoi fatti come cose che solo lui sa.

## Altro su questo luogo

Il modulo di un luogo e il modulo di un quartiere nella Città hanno un campo "Altro su questo luogo". Ciò che scrivi lì viene tenuto come una voce del libro del mondo, legata a quel luogo o quartiere, e appare nella finestra Lore come qualsiasi altra. Svuota il campo per rimuovere la voce.

## Impostazioni

Impostazioni > Lore ha un interruttore (disattivato: nulla legge il lore), le lingue delle parole chiave (l'inglese è sempre attivo; aggiungi ucraino o russo) e le dimensioni qui sopra. La prima volta che apri la finestra Lore viene scelta per te la lingua dell'app. Ricomincia da capo ha una parte "Lore" che cancella ogni voce; cancellare i personaggi prende i loro libri e lascia il libro del mondo.

## Eventi

Una voce di tipo **event** può avere una finestra temporale: quando inizia e quando finisce. Il suo stato segue l'orologio: pianificato prima che inizi, accade ora mentre dura, finito dopo. Puoi anche fissare lo stato a mano.

- Un evento **pianificato** non è ancora letto da nessuno: non è successo.
- Un evento che **accade ora**, o è finito negli ultimi tre giorni, è raccontato in ogni prompt come una voce sempre attiva, segnato come accaduto ora o di recente.
- Un evento **vecchio** si trova solo tramite il suo luogo, quartiere o parole chiave, come qualsiasi altra voce. Una volta finito puoi dargli una riga, "Cos'è successo": quella riga viene raccontata al posto del testo lungo. Non devi scriverla: quando un evento è finito e non ha una riga, il modello ne propone una (appare in Proposte, e puoi modificarla prima di accettarla).
- **Chi ne sa**: lascialo vuoto e tutti sanno. Nomina alcuni personaggi e solo loro vengono informati; in una scena con più personaggi il prompt dice chi sa.

Il modello per la riga proposta si sceglie in Impostazioni > Modelli, "Lore" (vuoto: il modello del Messenger).

### Eventi che accadono da soli

Nella scheda Mondo, **Regole degli eventi...** apre il runner del mondo. Una regola è un evento scritto da te (un titolo e un testo) con una probabilità al giorno, le ore in cui può cadere, un quartiere e un luogo opzionali, e chi l'ha visto (vuoto: tutti). Ogni giorno il runner tira i dadi per ogni regola attiva; quando va a segno, l'evento viene scritto nel log a un'ora dentro le tue ore. Tutti allora lo conoscono come notizia del mondo: raccontato come una voce sempre attiva per tre giorni, poi trovato tramite luogo, quartiere o parole chiave. Il log è elencato tra le voci del libro del mondo, in sola lettura, e gli eventi più recenti sono nella finestra delle regole, dove puoi rimuoverne uno. Nessun modello scrive questi eventi: le parole sono tue.

- Al massimo un evento per regola e per giorno. Una regola salvata a mezzogiorno non registra un evento delle 9:00.
- **Accade ora** nel modulo di una regola scrive subito il suo evento; non consuma il tiro del giorno.
- Mentre Impostazioni > Lore è disattivato, il runner non scrive nulla. Cancella tutto con "Ricomincia da capo" > Lore.
- Una regola è usata solo mentre l'app è aperta: un evento la cui ora è passata mentre era chiusa viene scritto quando si apre, con l'ora per cui era previsto.

## Proposte

Quando una scena finisce, o quando una chat si fonde nella nota di memoria del personaggio, il modello può proporre una voce di lore (e, quando un evento è finito, una riga su cos'è successo): qualcosa sul mondo, o sulla vita di un personaggio, che la scena o la chat hanno reso chiaro. Una scena può proporne fino a due, una fusione una. Aspettano nella terza scheda, **Proposte**, e nulla in esse è letto da nessuno finché non accetti.

Una scheda mostra la voce, a quale libro è destinata (il mondo, o quello di un personaggio), da dove viene e, se corregge una voce che hai, quale. **Accetta** crea la voce così com'è. **Modifica prima** apre il modulo della voce: cambia il testo, le parole chiave o dove si applica, e per la proposta di un personaggio puoi metterla nel libro del mondo invece. **Rifiuta** la scarta, e lo stesso titolo non viene proposto di nuovo. Una voce creata così è segnata come scritta dal modello. Una proposta che corregge una voce riscrive quella voce e mantiene le sue impostazioni.

Ne aspettano fino a trenta insieme; un modello che propone mentre la casella è piena viene ignorato. Impostazioni > Lore ha un interruttore, "I modelli possono proporre voci"; spento, non viene chiesto nulla di nuovo.

## Non ancora realizzato

Il diario della Vita, le storie e il giornale non leggono la lore. Nulla è importato da Roleplay: la scheda Roleplay di un personaggio non viene mai letta per la lore.

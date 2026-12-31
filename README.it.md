# Ispettore Web BBTR

**Catturare. Ispezionare. Indurire.**

[Tutte le lingue](#lingue) · [Sito Web](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Guida MCP](docs/MCP.md) · [Configurazione agente di codifica](docs/CLIENTS.md) · [Versioni](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Log modifiche](CHANGELOG.md) · [Licenza MIT](LICENSE)

BBTR Web Inspector è un'estensione Chrome Manifest V3 che registra una sessione web **localmente**: traffico di rete, DOM, archiviazione, moduli, screenshot e stato del framework. Il **server MCP** e la **CLI di controllo** in bundle senza dipendenze consentono agli agenti AI di ispezionare gli archivi offline ed eseguire un **controllo di sicurezza passivo di 37 regole**.

> **Ambito:** utilizzare solo su siti di tua proprietà o che sei esplicitamente autorizzato a testare. Lo strumento è passivo: non risponde alle richieste, non sfrutta nulla, né raccoglie/trasferisce cookie o token da account di terze parti. I risultati dell'audit non dimostrano la sfruttabilità; verificarli manualmente.

## Contenuto

- [Lingue](#lingue)
- [In evidenza](#punti-salienti)
- [Installazione](#installazione)
- [Utilizzando l'estensione](#utilizzando-lestensione)
- [Modalità di cattura](#modalità-di-cattura)
- [Formato archivio](#formato-dellarchivio)
- [Controllo di sicurezza passivo (CLI)](#controllo-di-sicurezza-passivo-cli)
- [Server MCP](#server-mcp)
- [Layout del repository](#disposizione-del-deposito)
- [Sviluppo e test](#sviluppo-e-test)
- [Privacy e sicurezza](#privacy-e-sicurezza)
- [Licenza](#licenza)

## Punti salienti

- **4 modalità di acquisizione**: **Leggera**, **Bilanciata**, **Profonda** e la modalità predefinita **Clone**. Le modalità cambiano solo i budget di riga, dimensione e tempo; 21 opzioni di attivazione/disattivazione delle funzionalità e 8 opzioni per i dati sensibili rimangono indipendenti.
- **Indirizzo progetto facoltativo**: i campi dell'indirizzo popup iniziano vuoti. Lasciarli vuoti per registrare tutte le pagine e le schede HTTP(S); inserire gli indirizzi per limitare l'acquisizione a quelle origini.
- **Avvia in una nuova finestra di Chrome**: l'opzione predefinita apre una nuova finestra di Chrome all'avvio della registrazione e le schede HTTP(S) aperte lì (o successivamente) si uniscono automaticamente alla sessione.
- **Acquisizione completa della sessione**: richieste HTTP(S), corpi e intestazioni fetch/XHR, eventi WebSocket/SSE, esportazione HAR 1.2, snapshot DOM/HTML, campi e invii modulo, localStorage/sessionStorage, flag cookie (con valori facoltativi), IndexedDB, archiviazione cache, OPFS, Service Worker, Web Locks, prestazioni, console e log degli errori, screenshot.
- **Visibilità del framework**: alberi dei componenti React, Vue 2/3 e Angular; `hookKinds` separa stato/rif/effetto/callback/memo; Estrazione del router di pagine Next.js `#__NEXT_DATA__`.
- **Controllo di sicurezza passivo con 37 regole**: perdita di segreti al client, chiavi API LLM utilizzate dal browser, contenuti misti, SRI/CSP mancanti, cookie non sicuri o troppo larghi, configurazioni errate CORS, risposte sensibili memorizzabili nella cache, moduli password, analisi dello stack esposto e divulgazione di informazioni. Tutte le prove sono mascherate; report in **20 lingue** come HTML, Markdown o JSON (testo completo delle regole in inglese e turco, interfaccia utente dei report localizzata con descrizioni delle regole in inglese per le altre 18).
- **Configurazione del server MCP e dell'agente di codifica**: zero dipendenze oltre Node.js, JSON-RPC 2.0 su stdio. 9 strumenti, 3 risorse, 2 suggerimenti. `scripts/setup-mcp.mjs` stampa o scrive configurazioni pronte per Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline e Zed.
- **Locale e trasparente**: nessun backend, pubblicità, analisi o telemetria. Le registrazioni risiedono nell'IndexedDB locale del browser; gli archivi vengono esportati come file ZIP locali.

## Installazione

### 1. Estensione di Chrome

Lo ZIP della versione contiene solo i 17 file di estensione (`manifest.json` e script di estensione); il server MCP, la CLI e i test rimangono nel repository.

1. [Scarica l'ultimo ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (o direttamente [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip)) e verificalo con `SHA256SUMS.txt`.
2. Estrai il CAP. Contiene una cartella `BBTR-Web-Inspector-8.3.0/`.
3. Apri `chrome://extensions` in Chrome e attiva la **Modalità sviluppatore** nell'angolo in alto a destra.
4. Fai clic su **Carica decompresso** e seleziona la cartella estratta. Blocca l'icona dell'estensione sulla barra degli strumenti.

Se hai clonato il repository, puoi caricare la cartella `extension/` allo stesso modo. Non esiste una distribuzione del Chrome Web Store.

### 2. Server MCP e CLI

- Richiede **Node.js 22 o successivo** (`node --version`). Non ci sono altre dipendenze; `npm install` non è necessario.
- Clona il repository o scarica lo ZIP della versione:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Genera una configurazione per il tuo agente di codifica (aggiungi `--write` per creare/unire file locali del progetto):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Vedere [docs/CLIENTS.md](docs/CLIENTS.md) per ogni client, [docs/MCP.md](docs/MCP.md) per il riferimento al server e [Lingue](#lingue) per il README in altre lingue.

## Lingue

Traduzioni README: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Le traduzioni del sito web sono disponibili all'indirizzo [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/it/).

## Utilizzando l'estensione

1. Fai clic sull'icona **BBTR Web Inspector** nella barra degli strumenti.
2. **Indirizzo del progetto (facoltativo)** inizia vuoto. Lasciarlo vuoto per registrare tutte le pagine HTTP(S) nel browser. Per limitare l'acquisizione a siti specifici, inserire un indirizzo (es. `https://staging.example.com`); aggiungi più origini, una per riga, in **Indirizzi di progetto aggiuntivi (facoltativo)**, se necessario.
3. Scegli una **modalità di acquisizione** e rivedi le opzioni in **Ambito di acquisizione**. La modalità predefinita è **Clone** e le 8 opzioni sensibili sono attive per impostazione predefinita.
4. **Apri una nuova finestra di Chrome all'avvio della registrazione** è selezionato per impostazione predefinita. Facendo clic su **Avvia registrazione** si apre una nuova finestra di Chrome; vengono registrate le pagine che apri lì o nelle schede HTTP(S) successive. Deselezionalo per continuare a lavorare nelle schede esistenti. Durante la registrazione puoi utilizzare **Cattura uno screenshot di questa scheda** per allegare uno screenshot della scheda corrente.
5. Fai clic su **Interrompi registrazione**. Nell'elenco **Archivio sessioni**, utilizza **Scarica ZIP** per scaricare l'archivio; **Elimina** rimuove la registrazione locale. Le sessioni di tutte le pagine sono elencate come **Tutte le pagine**.

> Le etichette popup sopra sono localizzate per garantire la leggibilità; l'interfaccia utente popup live viene attualmente fornita con etichette turche.

**Sessioni di grandi dimensioni.** Quando una sessione supera la soglia dell'evento o della dimensione, l'estensione apre la relativa pagina di download (`parts.html`). Da lì puoi scaricare un singolo ZIP, scrivere parti e `index.json` in una cartella nei browser che supportano `showDirectoryPicker` o scaricare i file in sequenza. Per unire parti di cartelle in un unico archivio ZIP64 che il server MCP/CLI può leggere:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Avviso dati sensibili:** Con le opzioni sensibili abilitate (l'impostazione predefinita in ogni modalità, incluso Clone), l'archivio può contenere cookie di testo normale e valori token, record di archiviazione/IndexedDB, valori di moduli, stato del framework, intestazioni e corpi HTML e HTTP/WebSocket/SSE non elaborati. Disattiva ciò che non ti serve, utilizza gli archivi solo per i tuoi progetti e non condividerli con persone di cui non ti fidi. Gli strumenti MCP oscurano i valori sensibili per impostazione predefinita durante la lettura; il file di archivio non elaborato non ha questa protezione.

## Modalità di cattura

Le modalità cambiano solo i limiti e i timeout. I commutatori di funzionalità (21 opzioni booleane) e le 8 opzioni sensibili rimangono indipendenti in ogni modalità.

| Modalità | Ideale per | DB indicizzato | DOM HTML/nodi | Quadro | Timeout |
| --- | --- | --- | --- | --- | --- |
| Luce | Acquisizioni veloci e con poche risorse | 15 DB · 60 righe di debug | 150KB / 800 | 60 componenti · 12 ganci · Dati successivi 30 KB | 3000ms |
| Equilibrato | Sviluppo e debug quotidiano | 40 DB · 120 righe di debug | 300KB / 1200 | 120 componenti · 25 ganci · Dati successivi 60 KB | 5000ms |
| Profondo | SPA complesse e pagine ad alto contenuto di dati | 50 DB · 160 righe di debug | 400KB / 1600 | 180 componenti · 40 ganci · Dati successivi 100 KB | 7000ms |
| Clona **(predefinito)** | Archivio più completo | 60 DB · 200 righe di debug | 500KB / 2000 | 240 componenti · 50 ganci · Dati successivi 160 KB | 10000ms |

Budget aggiuntivi (righe IndexedDB, archiviazione cache, OPFS, intervallo snapshot del framework) sono definiti nella tabella `CAPTURE_MODES` in `extension/core.js` e verificati da `tests/extension-v82.test.cjs`.

**21 opzioni di funzionalità::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 opzioni sensibili (attivate per impostazione predefinita):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Formato dell'archivio

Lo ZIP scaricato dall'estensione (o il suo modulo di cartella estratta) contiene:

| Entrata | Contenuto |
| --- | --- |
| `session.json` | ID sessione, origine/i, intervallo di tempo, modalità di acquisizione, opzioni, informazioni sulla struttura, riepilogo della categoria |
| `summary.json` | Conteggi eventi, statistiche richieste/errori, mediana e tempistiche p95 |
| `events.json` | Tutti gli eventi (categoria, tipo, timestamp, scheda, dati) |
| `report.html` | Visualizzatore BBTR interattivo o report statico con escape senza script quando il visualizzatore non è disponibile |
| `ANALYSIS.md` | Analisi della sessione Markdown (incluso avviso sui dati sensibili) |
| `network.har` | HAR 1.2 (con voci WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Eventi per categoria (utilizzati come fallback di caricamento) |
| `screenshots/<event-id>.png` | Schermate (estratte dagli URL dei dati negli eventi) |

Le sessioni di tutte le pagine avviate con campi indirizzo vuoti memorizzano `origin: null` e `origins: []` in `session.json`; il caricatore dell'archivio MCP accetta questa forma. Il caricatore legge archivi ZIP (archivio + deflate, incluso ZIP64) e cartelle, può ricorrere a `categories/*.json`, convalida CRC/dimensioni, rifiuta nomi non sicuri e voci crittografate e **non estrae mai** archivi su disco.

## Controllo di sicurezza passivo (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Opzione | Valori | Predefinito |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Percorso del file di report (vengono create le cartelle principali) | stampa su stdout |
| `--fail-on` | Uscire con il codice `2` se qualsiasi risultato è pari o superiore a questa gravità | spento |
| `--help`, `-h` / `--version`, `-v` | Aiuto / versione | — |

**Codici di uscita:** `0` riuscito, errore `1` (argomento non valido, archivio mancante/corrotto), soglia `2` `--fail-on` superata.

**Lingue:** 20 codici lingua più alias locali come `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. L'inglese e il turco includono titoli delle regole, descrizioni, raccomandazioni e limitazioni completamente tradotti. Le altre 18 lingue localizzano le intestazioni dei report, le intestazioni delle tabelle, le etichette di gravità, le etichette di riepilogo e la direzione RTL (arabo, persiano); le descrizioni e le limitazioni delle regole ricadono nell'inglese. Vedi [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Gruppi delle 37 regole:**

- **Segreti e LLM:** segreti in HTML, intestazioni/corpi delle richieste, corpi delle risposte, URL, valori/chiavi di archiviazione e stato del framework; Chiavi API del provider LLM utilizzate dal browser e traffico API LLM lato browser; JWT di lunga durata, mancanti `exp` o `alg=none`.
- **Intestazioni e criteri del browser:** CORS `*` + credenziali, origine CORS `null` + credenziali, risposte sensibili/autenticate memorizzabili nella cache senza `Cache-Control: no-store`, CSP debole/mancante, intestazioni di sicurezza mancanti, SRI mancante, `target="_blank"` senza `noopener`, banner del server.
- **Sicurezza del trasporto:** contenuto misto (attivo/passivo/richiesta), destinazioni di moduli HTTP, campi password su pagine HTTP, campi credenziali inviati con GET, moduli password che pubblicano origini incrociate, origini non sicure.
- **Cookie:** mancano Secure, HttpOnly, SameSite, `SameSite=None`, ambito del dominio principale eccessivamente ampio e violazioni del prefisso `__Host-`/`__Secure-`.
- **Divulgazione di informazioni:** mappe di origine pubbliche e riferimenti `sourceMappingURL`, errori di stack/SQL/debug nelle risposte, file sensibili o richieste di backup (`.env`, `.git`, configurazioni, dump).

L'elenco completo delle regole si trova in `RULES` all'interno di `mcp/lib/audit.mjs` ed è anche esposto come risorsa MCP `bbtr://audit-rules`. Tutte le prove sono mascherate; segreti grezzi, cookie e token non vengono mai scritti nei report. I report HTML sono privi di script, con escape, autonomi e protetti da `Content-Security-Policy`.

**Limitazioni:** L'audit è passivo ed euristico. Vede solo ciò che è stato catturato dall'estensione; le intestazioni di risposta HTTP del documento principale in genere non vengono acquisite (confermare i risultati dell'intestazione mancante con `curl` o DevTools). I controlli HTML sono basati su espressioni regolari sullo snapshot HTML acquisito. I risultati non dimostrano la sfruttabilità.

## server MCP

`mcp/server.mjs` è un server MCP privo di dipendenze che parla JSON-RPC 2.0 delimitato da nuova riga su stdio. Versioni del protocollo: `2025-06-18` (predefinito), `2025-03-26`, `2024-11-05`. I percorsi di archivio possono essere assoluti o relativi a `BBTR_ARCHIVE_DIR` (impostazione predefinita: la directory di lavoro del server).

Esempio di configurazione client (codice Claude/stile cursore `.mcp.json`):

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": {
        "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives"
      }
    }
  }
}
```

**9 strumenti:**

| Strumento | Cosa fa | Note |
| --- | --- | --- |
| `bbtr_open_archive` | Metadati della sessione, origine/i, intervallo di tempo, modalità, opzioni, flag di dati sensibili, framework, categorie, file | Inizia qui |
| `bbtr_query_events` | Eventi impaginati filtrati per categoria/tipo/scheda/ora/testo | Dati grezzi degli eventi (analisi locale) |
| `bbtr_search` | Ricerca full-text tra gli eventi | Partite compatte |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | I valori delle intestazioni sensibili e i parametri URL vengono oscurati; i corpi necessitano di `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | I valori vengono oscurati a meno che `includeValues: true` non venga passato esplicitamente |
| `bbtr_forms` | Campi del modulo e invii | Valori oscurati per impostazione predefinita |
| `bbtr_framework` | React/Vue/Angular/Istantanee successive | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Audit passivo a 37 regole (`json` / `md`, 20 lingue) | Le prove sono sempre mascherate |
| `bbtr_export_report` | Scrive file di report HTML + Markdown offline | Rifiuta di scrivere all'interno di una cartella di archivio estratta |

**Risorse:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Richiesta:** `security-review` e `session-debug` (entrambi accettano `archive` e `lang`; la lingua di risposta può essere una qualsiasi delle 20 lingue supportate).

Tabelle dei parametri complete, configurazione del client, esempio di flusso di lavoro dell'agente e risoluzione dei problemi: [docs/MCP.md](docs/MCP.md) · [configurazione dell'agente di codifica](docs/CLIENTS.md).

## Disposizione del deposito

```text
extension/            Chrome MV3 extension (17 files; only these go into the release ZIP)
mcp/
  server.mjs          Dependency-free stdio MCP server
  audit.mjs           Passive audit CLI (bbtr-audit)
  lib/                archive.mjs, audit.mjs, report.mjs, i18n.mjs (20 languages)
scripts/
  pack-extension.mjs  Allow-listed release ZIP + SHA256SUMS.txt builder
  setup-mcp.mjs       MCP config generator for coding agents (JSON/TOML)
site/                 GitHub Pages (TR root + EN /en/, sample reports, llms.txt, sitemap)
tests/                Node test suites (extension, MCP, CLI, packaging, site, all-pages)
integrations/         Optional offline/developer integrations (see docs/INTEGRATIONS.md)
docs/                 MCP, client setup and integration guides (EN/TR)
.github/workflows/    CI, GitHub Pages deployment, release publishing
```

## Sviluppo e test

Requisito: Node.js 22+ (sviluppato su Node 26). Nessuna dipendenza di runtime.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: comportamento dell'estensione nei mock del nodo VM/DOM (non veri test di Chromium o del dispositivo).
- `tests/all-pages.test.cjs`: acquisizione di tutte le pagine con indirizzi vuoti, nuova finestra di Chrome all'avvio, esportazione di tutte le pagine e compatibilità con caricatore/audit/report MCP.
- `tests/mcp.test.cjs`: caricatore di archivi, audit, report, 20 lingue, CLI, server MCP (stdio) e redazione.
- `tests/pack.test.cjs`: verifica che lo ZIP di rilascio contenga solo i file con estensione 17.
- `tests/site.test.cjs`: link di sito statici, meta tag, mappa del sito e report di esempio.
- `tests/helpers/fixtures.cjs`: segreti sintetici e un ricco archivio di test di 28 eventi.

Lo script di packaging raggruppa solo i 17 file consentiti e fallisce in caso di file mancanti o imprevisti. CI crea lo ZIP, distribuisce GitHub Pages e allega lo ZIP e il checksum alle versioni GitHub contrassegnate.

## Privacy e sicurezza

- **Nessuna telemetria, nessun backend.** L'estensione non invia dati da nessuna parte. Le registrazioni rimangono nell'IndexedDB locale del browser.
- **Gli archivi possono contenere dati sensibili.** Le impostazioni predefinite sono attive; restringere l'ambito e rivedere l'archivio prima di condividerlo.
- **MCP/CLI non utilizzano l'accesso alla rete.** Leggono solo file locali; i report vengono scritti solo quando `--out` / `outPath` viene fornito esplicitamente.
- **Uso responsabile.** Solo i tuoi siti o target che sei autorizzato per iscritto a testare. Vedi [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).

Per i report sulle vulnerabilità, utilizza **Sicurezza → Segnala una vulnerabilità** nel repository GitHub invece di aprire un problema pubblico.

## Licenza

MIT — Copyright (c) 2026 ByBrawe. Vedi [LICENSE](LICENSE).

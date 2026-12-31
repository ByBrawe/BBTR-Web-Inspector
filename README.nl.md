# BBTR-webinspecteur

**Vastlegging. Inspecteren. Verharden.**

[Alle talen](#talen) · [Website](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP-handleiding](docs/MCP.md) · [Codeeragent instellen](docs/CLIENTS.md) · [Releases](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [MIT-licentie](LICENSE)

BBTR Web Inspector is een Chrome Manifest V3-extensie die een websessie **lokaal** registreert: netwerkverkeer, DOM, opslag, formulieren, schermafbeeldingen en raamwerkstatus. Dankzij de gebundelde afhankelijkheidsvrije **MCP-server** en **audit CLI** kunnen AI-agents die archieven offline inspecteren en een **37-regelige passieve beveiligingsaudit** uitvoeren.

> **Reikwijdte:** Gebruik alleen op sites waarvan u de eigenaar bent of die u expliciet mag testen. De tool is passief: hij herhaalt geen verzoeken, exploiteert niets, verzamelt of draagt ​​geen cookies of tokens over van accounts van derden. Auditbevindingen bewijzen geen exploiteerbaarheid; verifieer ze handmatig.

## Inhoud

- [Talen](#talen)
- [Hoogtepunten](#hoogtepunten)
- [Installatie](#installatie)
- [De extensie gebruiken](#de-extensie-gebruiken)
- [Opnamemodi](#opnamemodi)
- [Archiefformaat](#archiefformaat)
- [Passieve beveiligingsaudit (CLI)](#passieve-beveiligingsaudit-cli)
- [MCP-server](#mcp-server)
- [Indeling opslagplaats](#indeling-van-de-opslagplaats)
- [Ontwikkeling en tests](#ontwikkeling-en-testen)
- [Privacy en veiligheid](#privacy-en-veiligheid)
- [Licentie](#licentie)

## Hoogtepunten

- **4 opnamemodi** — **Licht**, **Gebalanceerd**, **Diep** en de standaard **Kloon**. Modi veranderen alleen rij-, grootte- en tijdbudgetten; 21 functieschakelaars en 8 gevoelige gegevensopties blijven onafhankelijk.
- **Optioneel projectadres** — de pop-upadresvelden beginnen leeg. Laat ze leeg om alle HTTP(S)-pagina's en tabbladen vast te leggen; voer adressen in om de opname tot die oorsprong te beperken.
- **Start in een nieuw Chrome-venster**: de standaard ingeschakelde optie opent een nieuw Chrome-venster wanneer de opname start, en HTTP(S)-tabbladen die daar (of later) worden geopend, nemen automatisch deel aan de sessie.
- **Uitgebreide sessieregistratie** — HTTP(S)-verzoeken, fetch/XHR-teksten en headers, WebSocket/SSE-gebeurtenissen, HAR 1.2-export, DOM/HTML-snapshot, formuliervelden en -inzendingen, localStorage/sessionStorage, cookievlaggen (met optionele waarden), IndexedDB, Cache Storage, OPFS, Service Workers, Web Locks, prestatie-, console- en foutlogboeken, schermafbeeldingen.
- **Framework-zichtbaarheid** — React-, Vue 2/3- en Angular-componentbomen; `hookKinds` scheidt status/ref/effect/callback/memo; Next.js Pages Router `#__NEXT_DATA__`-extractie.
- **Passieve beveiligingsaudit met 37 regels** — geheimen die naar de client lekken, LLM API-sleutels die vanuit de browser worden gebruikt, gemengde inhoud, ontbrekende SRI/CSP, onveilige of te brede cookies, CORS-misconfiguraties, cachebare gevoelige reacties, wachtwoordformulieren, blootgestelde stacktraces en openbaarmaking van informatie. Al het bewijsmateriaal wordt gemaskeerd; rapporten in **20 talen** als HTML, Markdown of JSON (volledige regeltekst in het Engels en Turks, gelokaliseerde rapport-UI met Engelse regelbeschrijvingen voor de andere 18).
- **MCP-server en coderingsagent instellen** — geen afhankelijkheden behalve Node.js, JSON-RPC 2.0 via stdio. 9 tools, 3 bronnen, 2 aanwijzingen. `scripts/setup-mcp.mjs` drukt of schrijft kant-en-klare configuraties voor Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline en Zed.
- **Lokaal en transparant** — geen backend, advertenties, analyses of telemetrie. Opnames live in browser-lokaal IndexedDB; archieven worden geëxporteerd als lokale ZIP-bestanden.

## Installatie

### 1. Chrome-extensie

De release-ZIP bevat alleen de 17 extensiebestanden (`manifest.json` en extensiescripts); de MCP-server, CLI en tests blijven in de repository.

1. [Download de nieuwste ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (of [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) rechtstreeks) en verifieer deze met `SHA256SUMS.txt`.
2. Pak de ZIP uit. Het bevat een map `BBTR-Web-Inspector-8.3.0/`.
3. Open `chrome://extensions` in Chrome en schakel **Ontwikkelaarsmodus** in de rechterbovenhoek in.
4. Klik op **Uitgepakt laden** en selecteer de uitgepakte map. Zet het extensiepictogram vast op uw werkbalk.

Als u de repository hebt gekloond, kunt u de map `extension/` op dezelfde manier laden. Er is geen Chrome Web Store-distributie.

### 2. MCP-server en CLI

- Vereist **Node.js 22 of nieuwer** (`node --version`). Er zijn geen andere afhankelijkheden; `npm install` is niet nodig.
- Kloon de repository of download de release-ZIP:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Genereer een configuratie voor uw codeeragent (voeg `--write` toe om projectlokale bestanden te maken/samen te voegen):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Zie [docs/CLIENTS.md](docs/CLIENTS.md) voor elke client, [docs/MCP.md](docs/MCP.md) voor de serverreferentie en [Talen](#talen) voor de README in andere talen.

## Talen

README-vertalingen: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Websitevertalingen zijn beschikbaar op [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/nl/).

## De extensie gebruiken

1. Klik op het pictogram **BBTR Web Inspector** in de werkbalk.
2. **Projectadres (optioneel)** begint leeg. Laat dit leeg om alle HTTP(S)-pagina's in de browser op te nemen. Om het vastleggen te beperken tot specifieke sites, voert u een adres in (bijvoorbeeld `https://staging.example.com`); voeg indien nodig meer oorsprongen toe, één per regel, onder **Extra projectadressen (optioneel)**.
3. Kies een **opnamemodus** en bekijk de opties onder **Vastlegbereik**. De standaardmodus is **Klonen** en de 8 gevoelige opties zijn standaard ingeschakeld.
4. **Een nieuw Chrome-venster openen wanneer de opname start** is standaard aangevinkt. Als u op **Opname starten** klikt, wordt een nieuw Chrome-venster geopend; pagina's die u daar of op latere HTTP(S)-tabbladen opent, worden vastgelegd. Schakel het uit om op uw bestaande tabbladen te blijven werken. Tijdens de opname kunt u **Maak een screenshot van dit tabblad** gebruiken om een ​​screenshot van het huidige tabblad toe te voegen.
5. Klik op **Opname stoppen**. Gebruik in de lijst **Sessiearchief** **ZIP downloaden** om het archief te downloaden; **Verwijderen** verwijdert de lokale opname. Sessies met alle pagina's worden vermeld als **Alle pagina's**.

> De bovenstaande pop-uplabels zijn gelokaliseerd voor leesbaarheid; de live pop-up-gebruikersinterface wordt momenteel geleverd met Turkse labels.

**Grote sessies.** Wanneer een sessie de gebeurtenis- of groottedrempel overschrijdt, opent de extensie de downloadpagina (`parts.html`). Van daaruit kunt u een enkele ZIP downloaden, onderdelen en `index.json` naar een map schrijven in browsers die `showDirectoryPicker` ondersteunen, of bestanden opeenvolgend downloaden. Om mapdelen samen te voegen tot één ZIP64-archief dat de MCP-server/CLI kan lezen:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Waarschuwing voor gevoelige gegevens:** Als gevoelige opties zijn ingeschakeld (de standaard in elke modus, inclusief Klonen), kan het archief cookie- en tokenwaarden in platte tekst, opslag-/IndexedDB-records, formulierwaarden, raamwerkstatus, onbewerkte HTML en HTTP/WebSocket/SSE-headers en -teksten bevatten. Schakel uit wat je niet nodig hebt, gebruik archieven alleen voor je eigen projecten en deel ze niet met mensen die je niet vertrouwt. MCP-tools verbergen gevoelige waarden standaard bij het lezen; het onbewerkte archiefbestand heeft die bescherming niet.

## Opnamemodi

Modi veranderen alleen limieten en time-outs. Functieschakelaars (21 Booleaanse opties) en de 8 gevoelige opties blijven in elke modus onafhankelijk.

| Modus | Beste voor | GeïndexeerdeDB | DOM HTML / knooppunten | Kader | Time-out |
| --- | --- | --- | --- | --- | --- |
| Licht | Snelle opnames met weinig middelen | 15 DB's · 60 debug-rijen | 150 KB / 800 | 60 onderdelen · 12 haken · Volgende gegevens 30 KB | 3000 ms |
| Evenwichtig | Dagelijkse ontwikkeling en foutopsporing | 40 DB's · 120 debug-rijen | 300 KB / 1200 | 120 onderdelen · 25 haken · Volgende gegevens 60 KB | 5000 ms |
| Diep | Complexe SPA's en pagina's die veel gegevens bevatten | 50 DB's · 160 debug-rijen | 400 KB / 1600 | 180 onderdelen · 40 haken · Volgende gegevens 100 KB | 7000 ms |
| Klonen **(standaard)** | Meest complete archief | 60 DB's · 200 foutopsporingsrijen | 500 KB / 2000 | 240 onderdelen · 50 haken · Volgende gegevens 160 KB | 10000 ms |

Extra budgetten (IndexedDB-rijen, Cache Storage, OPFS, framework snapshot-interval) worden gedefinieerd in de `CAPTURE_MODES`-tabel in `extension/core.js` en geverifieerd door `tests/extension-v82.test.cjs`.

**21 functie-opties::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 gevoelige opties (standaard ingeschakeld):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Archiefformaat

De ZIP die door de extensie wordt gedownload (of de uitgepakte mapvorm) bevat:

| Toegang | Inhoud |
| --- | --- |
| `session.json` | Sessie-ID, oorsprong(en), tijdsbereik, opnamemodus, opties, raamwerkinformatie, categorieoverzicht |
| `summary.json` | Gebeurtenistellingen, verzoek-/foutstatistieken, mediaan en p95-timing |
| `events.json` | Alle evenementen (categorie, soort, tijdstempel, tabblad, gegevens) |
| `report.html` | Interactieve BBTR-viewer, of een scriptvrij ontsnapt statisch rapport wanneer de viewer niet beschikbaar is |
| `ANALYSIS.md` | Analyse van prijsverlagingssessies (inclusief waarschuwing voor gevoelige gegevens) |
| `network.har` | HAR 1.2 (met WebSocket/SSE `_bbtrRealtime`-vermeldingen) |
| `categories/<category>.json` | Gebeurtenissen per categorie (gebruikt als terugval bij laden) |
| `screenshots/<event-id>.png` | Schermafbeeldingen (geëxtraheerd uit gegevens-URL's in gebeurtenissen) |

Sessies met alle pagina's beginnen met lege adresvelden, slaan `origin: null` en `origins: []` op in `session.json`; de MCP-archieflader accepteert deze vorm. De lader leest ZIP- (store + deflate, inclusief ZIP64) en maparchieven, kan terugvallen op `categories/*.json`, valideert CRC/groottes, weigert onveilige namen en gecodeerde vermeldingen, en pakt **nooit** archieven uit naar schijf.

## Passieve beveiligingsaudit (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Optie | Waarden | Standaard |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Rapportbestandspad (bovenliggende mappen worden gemaakt) | afdrukken naar stdout |
| `--fail-on` | Sluit af met code `2` als een bevinding deze ernst of hoger heeft | uit |
| `--help`, `-h` / `--version`, `-v` | Hulp / versie | — |

**Afsluitcodes:** `0` succes, `1` fout (ongeldig argument, ontbrekend/corrupt archief), `2` `--fail-on` drempel overschreden.

**Talen:** 20 taalcodes plus landaliassen zoals `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Engels en Turks bevatten volledig vertaalde regeltitels, beschrijvingen, aanbevelingen en beperkingen. De andere 18 talen lokaliseren rapportkoppen, tabelkoppen, ernstlabels, samenvattingslabels en RTL-richting (Arabisch, Perzisch); regelbeschrijvingen en beperkingen vallen terug op het Engels. Zie [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Groepen van de 37 regels:**

- **Geheimen en LLM:** geheimen in HTML, verzoekheaders/-teksten, antwoordteksten, URL's, opslagwaarden/sleutels en raamwerkstatus; API-sleutels van de LLM-provider die worden gebruikt vanuit de browser en het LLM API-verkeer aan de browserzijde; langlevende, ontbrekende `exp` of `alg=none` JWT's.
- **Headers en browserbeleid:** CORS `*` + inloggegevens, CORS `null` oorsprong + inloggegevens, cachebare gevoelige/geverifieerde antwoorden zonder `Cache-Control: no-store`, zwakke/ontbrekende CSP, ontbrekende beveiligingsheaders, ontbrekende SRI, `target="_blank"` zonder `noopener`, serverbanners.
- **Transportbeveiliging:** gemengde inhoud (actief/passief/verzoek), HTTP-formulierdoelen, wachtwoordvelden op HTTP-pagina's, inlogvelden ingediend met GET, wachtwoordformulieren die cross-origineel posten, onveilige oorsprong.
- **Cookies:** ontbrekende Secure, HttpOnly, SameSite, `SameSite=None`, te brede bovenliggende domeinscope en `__Host-`/`__Secure-`-voorvoegselschendingen.
- **Openbaarmaking van informatie:** openbare bronkaarten en `sourceMappingURL`-referenties, stack/SQL/debug-fouten in reacties, gevoelige bestanden of back-upverzoeken (`.env`, `.git`, configuraties, dumps).

De volledige lijst met regels bevindt zich in `RULES` binnen `mcp/lib/audit.mjs` en wordt ook weergegeven als de MCP-bron `bbtr://audit-rules`. Al het bewijsmateriaal wordt gemaskeerd; onbewerkte geheimen, cookies en tokens worden nooit in rapporten geschreven. HTML-rapporten zijn scriptvrij, escaped, op zichzelf staand en beschermd door een `Content-Security-Policy`.

**Beperkingen:** De audit is passief en heuristisch. Het ziet alleen wat de extensie heeft vastgelegd; HTTP-antwoordheaders van het hoofddocument worden doorgaans niet vastgelegd (bevestig de bevindingen over ontbrekende headers met `curl` of DevTools). HTML-controles zijn op regex gebaseerd op de vastgelegde HTML-momentopname. De bevindingen bewijzen geen exploiteerbaarheid.

## MCP-server

`mcp/server.mjs` is een afhankelijkheidsvrije MCP-server die door nieuwe regels gescheiden JSON-RPC 2.0 via stdio spreekt. Protocolversies: `2025-06-18` (standaard), `2025-03-26`, `2024-11-05`. Archiefpaden kunnen absoluut of relatief zijn ten opzichte van `BBTR_ARCHIVE_DIR` (standaard: de werkmap van de server).

Voorbeeldclientconfiguratie (Claude Code / Cursor `.mcp.json`-stijl):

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

**9 gereedschappen:**

| Gereedschap | Wat het doet | Opmerkingen |
| --- | --- | --- |
| `bbtr_open_archive` | Sessiemetagegevens, oorsprong(en), tijdsbereik, modus, opties, vlaggen voor gevoelige gegevens, raamwerken, categorieën, bestanden | Begin hier |
| `bbtr_query_events` | Gepagineerde evenementen gefilterd op categorie/soort/tabblad/tijd/tekst | Ruwe gebeurtenisgegevens (lokale analyse) |
| `bbtr_search` | Zoeken in volledige tekst over evenementen heen | Compacte lucifers |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Gevoelige headerwaarden en URL-parameters worden geredigeerd; lichamen hebben `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Waarden worden geredigeerd tenzij `includeValues: true` expliciet wordt doorgegeven |
| `bbtr_forms` | Formuliervelden en inzendingen | Waarden standaard geredigeerd |
| `bbtr_framework` | Reageren/Vue/Angular/Volgende snapshots | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Passieve audit met 37 regels (`json` / `md`, 20 talen) | Bewijs altijd gemaskeerd |
| `bbtr_export_report` | Schrijft offline HTML + Markdown-rapportbestanden | Weigert te schrijven in een uitgepakte archiefmap |

**Bronnen:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Prompts:** `security-review` en `session-debug` (beide gebruiken `archive` en `lang`; de antwoordtaal kan een van de 20 ondersteunde talen zijn).

Volledige parametertabellen, clientconfiguratie, een voorbeeld van een agentworkflow en probleemoplossing: [docs/MCP.md](docs/MCP.md) · [configuratie van codeeragent](docs/CLIENTS.md).

## Indeling van de opslagplaats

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

## Ontwikkeling en testen

Vereiste: Node.js 22+ (ontwikkeld op Node 26). Geen runtime-afhankelijkheden.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: extensiegedrag onder Node VM/DOM-mocks (geen echte Chromium- of apparaattests).
- `tests/all-pages.test.cjs`: vastleggen van alle pagina's met een leeg adres, nieuw Chrome-venster bij het starten, exporteren van alle pagina's en compatibiliteit met MCP-lader/audit/rapport.
- `tests/mcp.test.cjs`: archieflader, audit, rapporten, 20 talen, CLI, MCP-server (stdio) en redactie.
- `tests/pack.test.cjs`: verifieert dat de release-ZIP alleen de 17 extensiebestanden bevat.
- `tests/site.test.cjs`: statische sitelinks, metatags, sitemap en voorbeeldrapporten.
- `tests/helpers/fixtures.cjs`: synthetische geheimen en een rijk testarchief met 28 gebeurtenissen.

Het verpakkingsscript bundelt alleen de 17 bestanden op de toelatingslijst en faalt bij ontbrekende of onverwachte bestanden. CI bouwt de ZIP, implementeert GitHub-pagina's en voegt de ZIP en de controlesom toe aan getagde GitHub-releases.

## Privacy en veiligheid

- **Geen telemetrie, geen backend.** De extensie verzendt gegevens nergens heen. Opnames blijven in browser-lokaal IndexedDB.
- **Archieven kunnen gevoelige gegevens bevatten.** Standaardinstellingen zijn ingeschakeld; beperk de reikwijdte en bekijk het archief voordat u het deelt.
- **MCP/CLI gebruiken geen netwerktoegang.** Ze lezen alleen lokale bestanden; rapporten worden alleen geschreven als `--out` / `outPath` expliciet wordt verstrekt.
- **Verantwoord gebruik.** Alleen uw eigen sites of doelen waarvoor u schriftelijk toestemming heeft om deze te testen. Zie [PRIVACY.md](PRIVACY.md) en [SECURITY.md](SECURITY.md).

Voor rapporten over kwetsbaarheden gebruikt u **Beveiliging → Een kwetsbaarheid melden** in de GitHub-repository in plaats van een openbaar probleem te openen.

## Licentie

MIT — Copyright (c) 2026 DoorBrawe. Zie [LICENSE](LICENSE).

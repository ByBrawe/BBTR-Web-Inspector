# BBTR webbinspektör

**Fånga. Inspektera. Härda.**

[Alla språk](#språk) · [Webbplats](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP-guide](docs/MCP.md) · [Coding agent setup](docs/CLIENTS.md) · [Releases](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [MIT-licens](LICENSE)

BBTR Web Inspector är ett Chrome Manifest V3-tillägg som registrerar en webbsession **lokalt**: nätverkstrafik, DOM, lagring, formulär, skärmdumpar och ramstatus. Dess medföljande beroendefria **MCP-server** och **revisions-CLI** låter AI-agenter inspektera dessa arkiv offline och köra en **37-regler passiv säkerhetsrevision**.

> **Omfattning:** Använd endast på webbplatser som du äger eller är uttryckligen auktoriserad att testa. Verktyget är passivt: det spelar inte upp förfrågningar, utnyttjar ingenting eller samlar in/överför cookies eller tokens från tredjepartskonton. Granskningsresultat bevisar inte exploateringsbarhet; verifiera dem manuellt.

## Innehåll

- [Språk](#språk)
- [Höjdpunkter](#höjdpunkter)
- [Installation](#installation)
- [Använda tillägget](#använder-tillägget)
- [Fångstlägen](#infångningslägen)
- [Arkivformat](#arkivformat)
- [Passiv säkerhetsrevision (CLI)](#passiv-säkerhetsrevision-cli)
- [MCP-server](#mcp-server)
- [Förvarslayout](#förvarslayout)
- [Utveckling och tester](#utveckling-och-tester)
- [Sekretess och säkerhet](#sekretess-och-säkerhet)
- [Licens](#licens)

## Höjdpunkter

- **4 inspelningslägen** — **Ljus**, **Balanserad**, **Djup** och standard **Klon**. Lägen ändrar endast rad-, storleks- och tidsbudgetar; 21 funktionsknappar och 8 alternativ för känslig data förblir oberoende.
- **Valfri projektadress** — popup-adressfälten börjar tomma. Lämna dem tomma för att registrera alla HTTP(S)-sidor och flikar; ange adresser för att begränsa fångst till dessa ursprung.
- **Börja i ett nytt Chrome-fönster** — standardalternativet öppnar ett nytt Chrome-fönster när inspelningen startar och HTTP(S)-flikar som öppnas där (eller senare) går automatiskt med i sessionen.
- **Omfattande sessionsfångst** — HTTP(S)-förfrågningar, hämtnings-/XHR-kroppar och rubriker, WebSocket/SSE-händelser, HAR 1.2-export, DOM/HTML-ögonblicksbild, formulärfält och inskickningar, localStorage/sessionStorage, cookie-flaggor (med valfria värden), IndexedDB, Cache-tjänstlagring, WebFS och feltjänstens prestanda, OPFS, konsoler skärmdumpar.
- **Ramverkssynlighet** — React, Vue 2/3 och Angular komponentträd; `hookKinds` separerar tillstånd/ref/effekt/återuppringning/memo; Next.js Pages Router `#__NEXT_DATA__` extraktion.
- **37-regler passiv säkerhetsgranskning** — hemligheter som läcker till klienten, LLM API-nycklar som används från webbläsaren, blandat innehåll, saknade SRI/CSP, osäkra eller överdrivna cookies, CORS felkonfigurationer, cachebara känsliga svar, lösenordsformulär, exponerade stackspår och informationsavslöjande. Alla bevis är maskerade; rapporter på **20 språk** som HTML, Markdown eller JSON (fullständig regeltext på engelska och turkiska, lokaliserat rapportgränssnitt med engelska regelbeskrivningar för de övriga 18).
- **MCP-server och kodningsagentinställning** — noll beroenden utöver Node.js, JSON-RPC 2.0 över stdio. 9 verktyg, 3 resurser, 2 uppmaningar. `scripts/setup-mcp.mjs` skriver ut eller skriver färdiga konfigurationer för Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline och Zed.
- **Lokalt och transparent** — ingen backend, annonser, analys eller telemetri. Inspelningar live i webbläsarlokal IndexedDB; arkiv exporteras som lokala ZIP-filer.

## Installation

### 1. Chrome-tillägg

Releasen ZIP innehåller endast de 17 tilläggsfilerna (`manifest.json` och tilläggsskript); MCP-servern, CLI och tester stannar i förvaret.

1. [Ladda ner den senaste ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (eller [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) direkt) och verifiera den med `SHA256SUMS.txt`.
2. Extrahera ZIP. Den innehåller en `BBTR-Web-Inspector-8.3.0/`-mapp.
3. Öppna `chrome://extensions` i Chrome och aktivera **Utvecklarläge** i det övre högra hörnet.
4. Klicka på **Load uppacked** och välj den extraherade mappen. Fäst tilläggsikonen i verktygsfältet.

Om du klonade förvaret kan du ladda `extension/`-mappen på samma sätt. Det finns ingen distribution av Chrome Web Store.

### 2. MCP-server och CLI

- Kräver **Node.js 22 eller nyare** (`node --version`). Det finns inga andra beroenden; `npm install` behövs inte.
- Klona förvaret eller ladda ned release-zip:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Generera en konfiguration för din kodningsagent (lägg till `--write` för att skapa/slå samman projektlokala filer):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Se [docs/CLIENTS.md](docs/CLIENTS.md) för varje klient, [docs/MCP.md](docs/MCP.md) för serverreferensen och [Språk](#språk) för README på andra språk.

## Språk

README-översättningar: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Webbplatsöversättningar finns tillgängliga på [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/sv/).

## Använder tillägget

1. Klicka på ikonen **BBTR Web Inspector** i verktygsfältet.
2. **Projektadress (valfritt)** börjar tom. Lämna det tomt för att spela in alla HTTP(S)-sidor i webbläsaren. För att begränsa fångst till specifika platser, ange en adress (t.ex. `https://staging.example.com`); lägg till fler ursprung, ett per rad, under **Ytterligare projektadresser (valfritt)** om det behövs.
3. Välj ett **fångstläge** och granska alternativen under **Infångningsomfång**. Standardläget är **Klon** och de 8 känsliga alternativen är på som standard.
4. **Öppna ett nytt Chrome-fönster när inspelningen startar** är markerat som standard. Om du klickar på **Starta inspelning** öppnas ett nytt Chrome-fönster. sidor du öppnar där eller i senare HTTP(S)-flikar registreras. Avmarkera den för att fortsätta arbeta på dina befintliga flikar. Under inspelning kan du använda **Ta en skärmdump av den här fliken** för att bifoga en skärmdump av den aktuella fliken.
5. Klicka på **Stoppa inspelning**. I listan **Sessionsarkiv** använder du **Ladda ner ZIP** för att ladda ner arkivet; **Radera** tar bort den lokala inspelningen. Sessioner på alla sidor listas som **Alla sidor**.

> Popup-etiketterna ovan är lokaliserade för läsbarhet; live popup-gränssnittet levereras för närvarande med turkiska etiketter.

**Stora sessioner.** När en session överskrider händelse- eller storlekströskeln öppnar tillägget sin nedladdningssida (`parts.html`). Därifrån kan du ladda ner en enda ZIP, skriva delar och `index.json` till en mapp i webbläsare som stöder `showDirectoryPicker`, eller ladda ner filer sekventiellt. För att slå samman mappdelar till ett ZIP64-arkiv som MCP-servern/CLI kan läsa:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Varning för känsliga data:** Med känsliga alternativ aktiverade (standard i alla lägen, inklusive Clone), kan arkivet innehålla klartext-cookie- och tokenvärden, lagrings-/IndexedDB-poster, formulärvärden, ramtillstånd, rå HTML och HTTP/WebSocket/SSE-rubriker och kroppar. Stäng av det du inte behöver, använd arkiv endast för dina egna projekt och dela dem inte med personer du inte litar på. MCP-verktyg redigerar känsliga värden som standard vid läsning; den råa arkivfilen har inte det skyddet.

## Infångningslägen

Modes change only limits and timeouts. Funktionsknappar (21 booleska alternativ) och de 8 känsliga alternativen förblir oberoende i varje läge.

| Läge | Bäst för | IndexeradDB | DOM HTML / noder | Ramverk | Timeout |
| --- | --- | --- | --- | --- | --- |
| Ljus | Snabba fångar med låga resurser | 15 DBs · 60 felsökningsrader | 150 KB / 800 | 60 komponenter · 12 krokar · Nästa data 30 KB | 3000 ms |
| Balanserad | Daglig utveckling och felsökning | 40 DBs · 120 felsökningsrader | 300 KB / 1200 | 120 komponenter · 25 krokar · Nästa data 60 KB | 5000 ms |
| Djup | Komplexa SPA och datatunga sidor | 50 DBs · 160 felsökningsrader | 400 KB / 1600 | 180 komponenter · 40 krokar · Nästa data 100 KB | 7000 ms |
| Klon **(standard)** | Mest kompletta arkivet | 60 DBs · 200 felsökningsrader | 500 KB / 2000 | 240 komponenter · 50 krokar · Nästa data 160 KB | 10 000 ms |

Ytterligare budgetar (IndexedDB-rader, cachelagring, OPFS, ramverksögonblicksbildintervall) definieras i `CAPTURE_MODES`-tabellen i `extension/core.js` och verifieras av `tests/extension-v82.test.cjs`.

**21 funktionsalternativ::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 känsliga alternativ (standard på):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Arkivformat

ZIP som laddas ner av tillägget (eller dess extraherade mappform) innehåller:

| Inträde | Innehåll |
| --- | --- |
| `session.json` | Sessions-id, ursprung(n), tidsintervall, fångstläge, alternativ, raminformation, kategorisammanfattning |
| `summary.json` | Antal händelser, förfrågnings-/felstatistik, median- och p95-timing |
| `events.json` | Alla händelser (kategori, typ, tidsstämpel, flik, data) |
| `report.html` | Interaktiv BBTR-visare, eller en skriptfri escaped statisk rapport när visningsprogrammet inte är tillgängligt |
| `ANALYSIS.md` | Markdown-sessionsanalys (inklusive varning för känslig data) |
| `network.har` | HAR 1.2 (med WebSocket/SSE `_bbtrRealtime`-poster) |
| `categories/<category>.json` | Händelser per kategori (används som reservladdning) |
| `screenshots/<event-id>.png` | Skärmdumpar (extraherade från datawebbadresser i händelser) |

Sessioner på alla sidor startade med tomma adressfält lagrar `origin: null` och `origins: []` i `session.json`; MCP-arkivladdaren accepterar denna form. Laddaren läser ZIP (lagra + deflate, inklusive ZIP64) och mapparkiv, kan falla tillbaka till `categories/*.json`, validerar CRC/storlekar, avvisar osäkra namn och krypterade poster och **extrakterar aldrig** arkiv till disk.

## Passiv säkerhetsrevision (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Alternativ | Värden | Standard |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Rapportfilsökväg (överordnade mappar skapas) | skriv ut till standard |
| `--fail-on` | Avsluta med koden `2` om något fynd är på eller över denna svårighetsgrad | av |
| `--help`, `-h` / `--version`, `-v` | Hjälp / version | — |

**Utgångskoder:** `0` framgång, `1`-fel (ogiltigt argument, saknat/korrupt arkiv), `2` `--fail-on`-tröskeln passerad.

**Språk:** 20 språkkoder plus lokala alias som `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Engelska och turkiska inkluderar fullständigt översatta regeltitlar, beskrivningar, rekommendationer och begränsningar. De andra 18 språken lokaliserar rapportrubriker, tabellrubriker, allvarlighetsetiketter, sammanfattningsetiketter och RTL-riktning (arabiska, persiska); regelbeskrivningar och begränsningar faller tillbaka på engelska. Se [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Grupper av de 37 reglerna:**

- **Hemligheter och LLM:** hemligheter i HTML, förfrågningsrubriker/kroppar, svarskroppar, URL:er, lagringsvärden/nycklar och ramtillstånd; LLM-leverantörens API-nycklar som används från webbläsaren och LLM API-trafik på webbläsarsidan; långlivade, saknade `exp` eller `alg=none` JWTs.
- **Rubriker och webbläsarpolicy:** CORS `*` + referenser, CORS `null` ursprung + referenser, cachebara känsliga/autentiserade svar utan `Cache-Control: no-store`, svag/saknad CSP, saknade säkerhetsrubriker, saknad SRI, `target="_blank"` utan `noopener`, serverbanner.
- **Transportsäkerhet:** blandat innehåll (aktivt/passivt/begäran), HTTP-formulärmål, lösenordsfält på HTTP-sidor, autentiseringsfält som skickats in med GET, lösenordsformulär med kors ursprung, osäkra ursprung.
- **Cookies:** saknar Secure, HttpOnly, SameSite, `SameSite=None`, alltför bred överordnad domänomfattning och `__Host-`/`__Secure-` prefixöverträdelser.
- **Upplysning av information:** offentliga källkartor och `sourceMappingURL`-referenser, stack/SQL/debug-fel i svar, känsliga filer eller säkerhetskopieringsförfrågningar (`.env`, `.git`, konfigurationer, dumpar).

Den fullständiga regellistan finns i `RULES` inuti `mcp/lib/audit.mjs` och är också exponerad som MCP-resursen `bbtr://audit-rules`. Alla bevis är maskerade; råa hemligheter, kakor och tokens skrivs aldrig till rapporter. HTML-rapporter är skriptfria, escaped, fristående och skyddade av en `Content-Security-Policy`.

**Begränsningar:** Granskningen är passiv och heuristisk. Den ser bara vad förlängningen fångade; HTTP-svarsrubriker för huvuddokument fångas vanligtvis inte upp (bekräfta upptäckter av saknade rubriker med `curl` eller DevTools). HTML-kontroller är regex-baserade över den tagna HTML-ögonblicksbilden. Fynden bevisar inte exploateringsbarhet.

## MCP-server

`mcp/server.mjs` är en beroendefri MCP-server som talar newline-avgränsad JSON-RPC 2.0 över stdio. Protokollversioner: `2025-06-18` (standard), `2025-03-26`, `2024-11-05`. Arkivsökvägar kan vara absoluta eller relativa till `BBTR_ARCHIVE_DIR` (standard: serverns arbetskatalog).

Exempel på klientkonfiguration (Claude Code / Cursor `.mcp.json` style):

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

**9 verktyg:**

| Verktyg | Vad det gör | Anteckningar |
| --- | --- | --- |
| `bbtr_open_archive` | Sessionsmetadata, ursprung(er), tidsintervall, läge, alternativ, flaggor för känsliga data, ramverk, kategorier, filer | Börja här |
| `bbtr_query_events` | Paginerade händelser filtrerade efter kategori/typ/flik/tid/text | Rå händelsedata (lokal analys) |
| `bbtr_search` | Fulltextsökning över evenemang | Kompakta matcher |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Känsliga rubrikvärden och URL-parametrar redigeras; kroppar behöver `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Värden redigeras om inte `includeValues: true` skickas explicit |
| `bbtr_forms` | Formulärfält och inlämningar | Värden redigerade som standard |
| `bbtr_framework` | Reagera/Vue/Angular/Nästa ögonblicksbilder | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | 37-regler passiv revision (`json` / `md`, 20 språk) | Bevis alltid maskerade |
| `bbtr_export_report` | Skriver offline HTML + Markdown-rapportfiler | Vägrar skriva i en extraherad arkivmapp |

**Resurser:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Frågningar:** `security-review` och `session-debug` (båda tar `archive` och `lang`; svarsspråk kan vara vilket som helst av de 20 språk som stöds).

Fullständiga parametertabeller, klientinställning, ett exempel på agentarbetsflöde och felsökning: [docs/MCP.md](docs/MCP.md) · [kodningsagentinställning](docs/CLIENTS.md).

## Förvarslayout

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

## Utveckling och tester

Krav: Node.js 22+ (utvecklad på nod 26). Inga körtidsberoenden.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: förlängningsbeteende under Node VM/DOM-mockar (inte riktiga Chromium- eller enhetstester).
- `tests/all-pages.test.cjs`: infångning av alla sidor med tomma adresser, nytt Chrome-fönster vid start, export av alla sidor och kompatibilitet med MCP-laddare/granskning/rapport.
- `tests/mcp.test.cjs`: arkivladdare, revision, rapporter, 20 språk, CLI, MCP-server (stdio) och redaktion.
- `tests/pack.test.cjs`: verifierar att releasen ZIP endast innehåller de 17 förlängningsfilerna.
- `tests/site.test.cjs`: statiska webbplatslänkar, metataggar, webbplatskarta och exempelrapporter.
- `tests/helpers/fixtures.cjs`: syntetiska hemligheter och ett rikt testarkiv med 28 evenemang.

Paketskriptet paketerar bara de 17 tillåtna filerna och misslyckas på saknade eller oväntade filer. CI bygger ZIP, distribuerar GitHub-sidor och bifogar ZIP och kontrollsumma till taggade GitHub-utgåvor.

## Sekretess och säkerhet

- **Ingen telemetri, ingen backend.** Tillägget skickar data ingenstans. Inspelningar stannar i webbläsarlokal IndexedDB.
- **Arkiv kan innehålla känsliga data.** Standard är på; begränsa omfattningen och granska arkivet innan du delar.
- **MCP/CLI använder ingen nätverksåtkomst.** De läser endast lokala filer; rapporter skrivs endast när `--out` / `outPath` tillhandahålls uttryckligen.
- **Ansvarsfull användning.** Endast dina egna webbplatser eller mål du har skriftligen behörighet att testa. Se [PRIVACY.md](PRIVACY.md) och [SECURITY.md](SECURITY.md).

För sårbarhetsrapporter, använd **Säkerhet → Rapportera en sårbarhet** på GitHub-förvaret istället för att öppna en offentlig fråga.

## Licens

MIT — Copyright (c) 2026 ByBrawe. Se [LICENSE](LICENSE).

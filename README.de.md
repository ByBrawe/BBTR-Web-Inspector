# BBTR Web Inspector

**Erfassen. Überprüfen. Härten.**

[Alle Sprachen](#sprachen) · [Website](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP-Leitfaden](docs/MCP.md) · [Coding Agent Setup](docs/CLIENTS.md) · [Releases](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [MIT-Lizenz](LICENSE)

BBTR Web Inspector ist eine Chrome Manifest V3-Erweiterung, die eine Websitzung **lokal** aufzeichnet: Netzwerkverkehr, DOM, Speicher, Formulare, Screenshots und Framework-Status. Dank des gebündelten abhängigkeitsfreien **MCP-Servers** und der **Audit-CLI** können KI-Agenten diese Archive offline prüfen und eine **passive Sicherheitsüberprüfung nach 37 Regeln** durchführen.

> **Geltungsbereich:** Nutzung nur auf Websites, deren Eigentümer Sie sind oder die Sie ausdrücklich zum Testen autorisiert haben. Das Tool ist passiv: Es spielt keine Anfragen ab, nutzt nichts aus und sammelt/überträgt keine Cookies oder Token von Drittkonten. Prüfungsergebnisse belegen nicht die Ausnutzbarkeit; Überprüfen Sie sie manuell.

## Inhalt

- [Sprachen](#sprachen)
- [Highlights](#höhepunkte)
- [Installation](#installation)
- [Verwendung der Erweiterung](#verwendung-der-erweiterung)
- [Aufnahmemodi](#aufnahmemodi)
- [Archivformat](#archivformat)
- [Passives Sicherheitsaudit (CLI)](#passives-sicherheitsaudit-cli)
- [MCP-Server](#mcp-server)
- [Repository-Layout](#repository-layout)
- [Entwicklung und Tests](#entwicklung-und-tests)
- [Datenschutz und Sicherheit](#privatsphäre-und-sicherheit)
- [Lizenz](#lizenz)

## Höhepunkte

- **4 Aufnahmemodi** – **Leicht**, **Ausgewogen**, **Tief** und der Standardwert **Klonen**. Die Modi ändern nur die Anzahl der Reihen, die Größe und das Zeitbudget. 21 Funktionsumschaltungen und 8 Optionen für vertrauliche Daten bleiben unabhängig.
- **Optionale Projektadresse** – die Popup-Adressfelder beginnen leer. Lassen Sie sie leer, um alle HTTP(S)-Seiten und -Registerkarten aufzuzeichnen. Geben Sie Adressen ein, um die Erfassung auf diese Ursprünge zu beschränken.
- **Starten Sie in einem neuen Chrome-Fenster** – die Standardoption öffnet ein neues Chrome-Fenster, wenn die Aufzeichnung beginnt, und dort (oder später) geöffnete HTTP(S)-Registerkarten nehmen automatisch an der Sitzung teil.
- **Umfassende Sitzungserfassung** – HTTP(S)-Anfragen, Fetch/XHR-Bodys und Header, WebSocket/SSE-Ereignisse, HAR 1.2-Export, DOM/HTML-Snapshot, Formularfelder und Übermittlungen, localStorage/sessionStorage, Cookie-Flags (mit optionalen Werten), IndexedDB, Cache-Speicher, OPFS, Service Worker, Web-Sperren, Leistung, Konsolen- und Fehlerprotokolle, Screenshots.
- **Framework-Sichtbarkeit** – React-, Vue 2/3- und Angular-Komponentenbäume; `hookKinds` trennt Status/Ref/Effekt/Rückruf/Memo; Next.js Pages Router `#__NEXT_DATA__`-Extraktion.
- **Passive Sicherheitsüberprüfung nach 37 Regeln** – Geheimnisse, die an den Client weitergegeben werden, vom Browser verwendete LLM-API-Schlüssel, gemischte Inhalte, fehlender SRI/CSP, unsichere oder zu weit gefasste Cookies, CORS-Fehlkonfigurationen, zwischenspeicherbare vertrauliche Antworten, Passwortformulare, offengelegte Stapelspuren und Offenlegung von Informationen. Alle Beweise werden maskiert; Berichte in **20 Sprachen** als HTML, Markdown oder JSON (vollständiger Regeltext in Englisch und Türkisch, lokalisierte Berichts-Benutzeroberfläche mit englischen Regelbeschreibungen für die anderen 18).
- **MCP-Server- und Coding-Agent-Setup** – keine Abhängigkeiten über Node.js hinaus, JSON-RPC 2.0 über stdio. 9 Tools, 3 Ressourcen, 2 Eingabeaufforderungen. `scripts/setup-mcp.mjs` druckt oder schreibt fertige Konfigurationen für Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline und Zed.
- **Lokal und transparent** – kein Backend, keine Werbung, Analysen oder Telemetrie. Aufzeichnungen live in der browserlokalen IndexedDB; Archive werden als lokale ZIP-Dateien exportiert.

## Installation

### 1. Chrome-Erweiterung

Die Release-ZIP-Datei enthält nur die 17 Erweiterungsdateien (`manifest.json` und Erweiterungsskripte); Der MCP-Server, die CLI und die Tests bleiben im Repository.

1. [Laden Sie die neueste ZIP-Datei herunter](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (oder [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) direkt) und überprüfen Sie sie mit `SHA256SUMS.txt`.
2. Extrahieren Sie die ZIP-Datei. Es enthält einen `BBTR-Web-Inspector-8.3.0/`-Ordner.
3. Öffnen Sie `chrome://extensions` in Chrome und aktivieren Sie den **Entwicklermodus** in der oberen rechten Ecke.
4. Klicken Sie auf **Entpackt laden** und wählen Sie den extrahierten Ordner aus. Heften Sie das Erweiterungssymbol an Ihre Symbolleiste an.

Wenn Sie das Repository geklont haben, können Sie den Ordner `extension/` auf die gleiche Weise laden. Es gibt keine Chrome Web Store-Distribution.

### 2. MCP-Server und CLI

- Erfordert **Node.js 22 oder neuer** (`node --version`). Es gibt keine weiteren Abhängigkeiten; `npm install` wird nicht benötigt.
- Klonen Sie das Repository oder laden Sie die Release-ZIP-Datei herunter:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Generieren Sie eine Konfiguration für Ihren Codierungsagenten (fügen Sie `--write` hinzu, um projektlokale Dateien zu erstellen/zusammenzuführen):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Siehe [docs/CLIENTS.md](docs/CLIENTS.md) für jeden Client, [docs/MCP.md](docs/MCP.md) für die Serverreferenz und [Sprachen](#sprachen) für die README-Datei in anderen Sprachen.

## Sprachen

README-Übersetzungen: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Website-Übersetzungen sind verfügbar unter [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/de/).

## Verwendung der Erweiterung

1. Klicken Sie in der Symbolleiste auf das Symbol **BBTR Web Inspector**.
2. **Projektadresse (optional)** beginnt leer. Lassen Sie das Feld leer, um alle HTTP(S)-Seiten im Browser aufzuzeichnen. Um die Erfassung auf bestimmte Websites zu beschränken, geben Sie eine Adresse ein (z. B. `https://staging.example.com`); Fügen Sie bei Bedarf unter **Zusätzliche Projektadressen (optional)** weitere Ursprünge hinzu, einen pro Zeile.
3. Wählen Sie einen **Aufnahmemodus** und überprüfen Sie die Optionen unter **Aufnahmebereich**. Der Standardmodus ist **Klonen** und die 8 sensiblen Optionen sind standardmäßig aktiviert.
4. **Bei Beginn der Aufnahme ein neues Chrome-Fenster öffnen** ist standardmäßig aktiviert. Wenn Sie auf **Aufzeichnung starten** klicken, wird ein neues Chrome-Fenster geöffnet. Seiten, die Sie dort oder in späteren HTTP(S)-Registerkarten öffnen, werden aufgezeichnet. Deaktivieren Sie es, um weiterhin in Ihren vorhandenen Registerkarten zu arbeiten. Während der Aufnahme können Sie mit **Einen Screenshot dieser Registerkarte aufnehmen** einen Screenshot der aktuellen Registerkarte anhängen.
5. Klicken Sie auf **Aufnahme beenden**. Verwenden Sie in der Liste **Sitzungsarchiv** die Option **ZIP herunterladen**, um das Archiv herunterzuladen. **Löschen** entfernt die lokale Aufzeichnung. Alle Seitensitzungen werden als **Alle Seiten** aufgeführt.

> Die oben aufgeführten Popup-Beschriftungen sind zur besseren Lesbarkeit lokalisiert. Die Live-Popup-Benutzeroberfläche wird derzeit mit türkischen Labels ausgeliefert.

**Große Sitzungen.** Wenn eine Sitzung den Ereignis- oder Größenschwellenwert überschreitet, öffnet die Erweiterung ihre Download-Seite (`parts.html`). Von dort aus können Sie eine einzelne ZIP-Datei herunterladen, Teile und `index.json` in einen Ordner in Browsern schreiben, die `showDirectoryPicker` unterstützen, oder Dateien nacheinander herunterladen. So führen Sie Ordnerteile in einem ZIP64-Archiv zusammen, das der MCP-Server/CLI lesen kann:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Warnung zu sensiblen Daten:** Wenn sensible Optionen aktiviert sind (die Standardeinstellung in jedem Modus, einschließlich Klonen), kann das Archiv Klartext-Cookie- und Token-Werte, Speicher-/IndexedDB-Datensätze, Formularwerte, Framework-Status, Roh-HTML und HTTP/WebSocket/SSE-Header und -Körper enthalten. Schalten Sie alles aus, was Sie nicht benötigen, nutzen Sie Archive nur für Ihre eigenen Projekte und geben Sie sie nicht an Personen weiter, denen Sie nicht vertrauen. MCP-Tools schwärzen beim Lesen standardmäßig sensible Werte; Die Roharchivdatei verfügt nicht über diesen Schutz.

## Aufnahmemodi

Modi ändern nur Grenzwerte und Zeitüberschreitungen. Die Funktionsumschaltung (21 boolesche Optionen) und die 8 sensiblen Optionen bleiben in jedem Modus unabhängig.

| Modus | Am besten für | IndexedDB | DOM HTML / Knoten | Rahmen | Zeitüberschreitung |
| --- | --- | --- | --- | --- | --- |
| Licht | Schnelle, ressourcenschonende Erfassungen | 15 DBs · 60 Debug-Zeilen | 150 KB / 800 | 60 Komponenten · 12 Haken · Nächste Daten 30 KB | 3000 ms |
| Ausgewogen | Tägliche Entwicklung und Fehlerbehebung | 40 DBs · 120 Debug-Zeilen | 300 KB / 1200 | 120 Komponenten · 25 Haken · Nächste Daten 60 KB | 5000 ms |
| Tief | Komplexe SPAs und datenintensive Seiten | 50 DBs · 160 Debug-Zeilen | 400 KB / 1600 | 180 Komponenten · 40 Haken · Nächste Daten 100 KB | 7000 ms |
| Klonen **(Standard)** | Vollständigstes Archiv | 60 DBs · 200 Debug-Zeilen | 500 KB / 2000 | 240 Komponenten · 50 Haken · Nächste Daten 160 KB | 10000 ms |

Zusätzliche Budgets (IndexedDB-Zeilen, Cache-Speicher, OPFS, Framework-Snapshot-Intervall) werden in der `CAPTURE_MODES`-Tabelle in `extension/core.js` definiert und von `tests/extension-v82.test.cjs` überprüft.

**21 Funktionsoptionen::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 sensible Optionen (Standardeinstellung):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Archivformat

Die von der Erweiterung heruntergeladene ZIP-Datei (oder ihr extrahiertes Ordnerformat) enthält:

| Eintrag | Inhalt |
| --- | --- |
| `session.json` | Sitzungs-ID, Herkunft(en), Zeitbereich, Erfassungsmodus, Optionen, Framework-Informationen, Kategoriezusammenfassung |
| `summary.json` | Ereignisanzahl, Anforderungs-/Fehlerstatistiken, Median und p95-Timings |
| `events.json` | Alle Ereignisse (Kategorie, Art, Zeitstempel, Tab, Daten) |
| `report.html` | Interaktiver BBTR-Viewer oder ein skriptfreier maskierter statischer Bericht, wenn der Viewer nicht verfügbar ist |
| `ANALYSIS.md` | Markdown-Sitzungsanalyse (einschließlich Warnung vor sensiblen Daten) |
| `network.har` | HAR 1.2 (mit WebSocket/SSE `_bbtrRealtime`-Einträgen) |
| `categories/<category>.json` | Ereignisse pro Kategorie (wird als Lade-Fallback verwendet) |
| `screenshots/<event-id>.png` | Screenshots (extrahiert aus Daten-URLs in Ereignissen) |

Alle Seitensitzungen, die mit leeren Adressfeldern gestartet wurden, speichern `origin: null` und `origins: []` in `session.json`; Der MCP-Archivlader akzeptiert diese Form. Der Loader liest ZIP- (Store + Deflate, einschließlich ZIP64) und Ordnerarchive, kann auf `categories/*.json` zurückgreifen, validiert CRC/Größen, lehnt unsichere Namen und verschlüsselte Einträge ab und extrahiert **niemals** Archive auf die Festplatte.

## Passives Sicherheitsaudit (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Option | Werte | Standard |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Pfad der Berichtsdatei (übergeordnete Ordner werden erstellt) | Auf Standardausgabe drucken |
| `--fail-on` | Beenden Sie den Vorgang mit dem Code `2`, wenn ein Befund diesen Schweregrad oder darüber aufweist | aus |
| `--help`, `-h` / `--version`, `-v` | Hilfe / Version | — |

**Exit-Codes:** `0` erfolgreich, `1`-Fehler (ungültiges Argument, fehlendes/beschädigtes Archiv), `2` `--fail-on`-Schwellenwert überschritten.

**Sprachen:** 20 Sprachcodes plus Gebietsschema-Aliase wie `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Englisch und Türkisch enthalten vollständig übersetzte Regeltitel, Beschreibungen, Empfehlungen und Einschränkungen. Die anderen 18 Sprachen lokalisieren Berichtsüberschriften, Tabellenüberschriften, Schweregradbezeichnungen, Zusammenfassungsbezeichnungen und RTL-Richtung (Arabisch, Persisch); Regelbeschreibungen und Einschränkungen fallen auf Englisch zurück. Siehe [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Gruppen der 37 Regeln:**

- **Geheimnisse und LLM:** Geheimnisse in HTML, Anforderungsheader/-körper, Antwortkörper, URLs, Speicherwerte/-schlüssel und Framework-Status; Vom Browser und browserseitigem LLM-API-Verkehr verwendete API-Schlüssel des LLM-Anbieters; langlebige, fehlende `exp`- oder `alg=none`-JWTs.
- **Header und Browserrichtlinie:** CORS `*` + Anmeldeinformationen, CORS `null` Ursprung + Anmeldeinformationen, zwischenspeicherbare sensible/authentifizierte Antworten ohne `Cache-Control: no-store`, schwacher/fehlender CSP, fehlende Sicherheitsheader, fehlender SRI, `target="_blank"` ohne `noopener`, Serverbanner.
- **Transportsicherheit:** gemischter Inhalt (aktiv/passiv/anfordern), HTTP-Formularziele, Passwortfelder auf HTTP-Seiten, mit GET übermittelte Anmeldeinformationsfelder, ursprungsübergreifende Veröffentlichung von Passwortformularen, unsichere Ursprünge.
- **Cookies:** fehlende Secure-, HttpOnly-, SameSite-, `SameSite=None`-, zu weit gefasste übergeordnete Domänenbereiche und `__Host-`/`__Secure-`-Präfixverletzungen.
- **Offenlegung von Informationen:** öffentliche Quellzuordnungen und `sourceMappingURL`-Referenzen, Stack-/SQL-/Debug-Fehler in Antworten, vertrauliche Datei- oder Sicherungsanforderungen (`.env`, `.git`, Konfigurationen, Dumps).

Die vollständige Regelliste befindet sich in `RULES` innerhalb von `mcp/lib/audit.mjs` und wird auch als MCP-Ressource `bbtr://audit-rules` bereitgestellt. Alle Beweise werden maskiert; Rohe Geheimnisse, Cookies und Token werden niemals in Berichte geschrieben. HTML-Berichte sind skriptfrei, maskiert, in sich geschlossen und durch `Content-Security-Policy` geschützt.

**Einschränkungen:** Die Prüfung ist passiv und heuristisch. Es wird nur angezeigt, was die Erweiterung erfasst hat. HTTP-Antwortheader des Hauptdokuments werden normalerweise nicht erfasst (bestätigen Sie die Ergebnisse fehlender Header mit `curl` oder DevTools). HTML-Prüfungen basieren auf Regex anhand des erfassten HTML-Snapshots. Die Erkenntnisse belegen nicht die Ausnutzbarkeit.

## MCP-Server

`mcp/server.mjs` ist ein abhängigkeitsfreier MCP-Server, der durch Zeilenumbrüche getrenntes JSON-RPC 2.0 über stdio spricht. Protokollversionen: `2025-06-18` (Standard), `2025-03-26`, `2024-11-05`. Archivpfade können absolut oder relativ zu `BBTR_ARCHIVE_DIR` sein (Standard: das Arbeitsverzeichnis des Servers).

Beispielhafte Client-Konfiguration (Claude Code/Cursor `.mcp.json`-Stil):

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

**9 Werkzeuge:**

| Werkzeug | Was es tut | Notizen |
| --- | --- | --- |
| `bbtr_open_archive` | Sitzungsmetadaten, Herkunft(en), Zeitbereich, Modus, Optionen, Flags für vertrauliche Daten, Frameworks, Kategorien, Dateien | Beginnen Sie hier |
| `bbtr_query_events` | Paginierte Ereignisse, gefiltert nach Kategorie/Art/Tab/Zeit/Text | Rohe Ereignisdaten (lokale Analyse) |
| `bbtr_search` | Volltextsuche über Veranstaltungen hinweg | Kompakte Streichhölzer |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Sensible Header-Werte und URL-Parameter werden geschwärzt; Körper brauchen `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Werte werden geschwärzt, es sei denn, `includeValues: true` wird explizit übergeben |
| `bbtr_forms` | Formularfelder und Übermittlungen | Werte standardmäßig geschwärzt |
| `bbtr_framework` | React/Vue/Angular/Nächste Snapshots | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Passives Audit mit 37 Regeln (`json` / `md`, 20 Sprachen) | Beweise immer maskiert |
| `bbtr_export_report` | Schreibt Offline-HTML + Markdown-Berichtsdateien | Weigert sich, in einen extrahierten Archivordner zu schreiben |

**Ressourcen:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Eingabeaufforderungen:** `security-review` und `session-debug` (beide akzeptieren `archive` und `lang`; Antwortsprache kann eine der 20 unterstützten Sprachen sein).

Vollständige Parametertabellen, Client-Setup, ein Beispiel-Agent-Workflow und Fehlerbehebung: [docs/MCP.md](docs/MCP.md) · [Coding-Agent-Setup](docs/CLIENTS.md).

## Repository-Layout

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

## Entwicklung und Tests

Voraussetzung: Node.js 22+ (entwickelt auf Node 26). Keine Laufzeitabhängigkeiten.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: Erweiterungsverhalten unter Node VM/DOM-Mocks (keine echten Chromium- oder Gerätetests).
- `tests/all-pages.test.cjs`: Erfassung aller Seiten mit leerer Adresse, neues Chrome-Fenster beim Start, Export aller Seiten und MCP-Loader-/Audit-/Berichtskompatibilität.
- `tests/mcp.test.cjs`: Archivlader, Audit, Berichte, 20 Sprachen, CLI, MCP-Server (stdio) und Schwärzung.
- `tests/pack.test.cjs`: überprüft, ob die Release-ZIP-Datei nur die 17 Erweiterungsdateien enthält.
- `tests/site.test.cjs`: statische Site-Links, Meta-Tags, Sitemap und Beispielberichte.
- `tests/helpers/fixtures.cjs`: synthetische Geheimnisse und ein umfangreiches Testarchiv mit 28 Ereignissen.

Das Paketierungsskript bündelt nur die 17 auf der Zulassungsliste aufgeführten Dateien und schlägt bei fehlenden oder unerwarteten Dateien fehl. CI erstellt die ZIP-Datei, stellt GitHub-Seiten bereit und hängt die ZIP-Datei und die Prüfsumme an getaggte GitHub-Versionen an.

## Privatsphäre und Sicherheit

- **Keine Telemetrie, kein Backend.** Die Erweiterung sendet Daten nirgendwo hin. Aufzeichnungen bleiben in der browserlokalen IndexedDB.
- **Archive können vertrauliche Daten enthalten.** Die Standardeinstellung ist aktiviert; Schränken Sie den Umfang ein und überprüfen Sie das Archiv, bevor Sie es freigeben.
- **MCP/CLI verwenden keinen Netzwerkzugriff.** Sie lesen nur lokale Dateien; Berichte werden nur geschrieben, wenn `--out` / `outPath` explizit angegeben wird.
- **Verantwortungsbewusster Umgang.** Nur Ihre eigenen Websites oder Ziele dürfen Sie schriftlich testen. Siehe [PRIVACY.md](PRIVACY.md) und [SECURITY.md](SECURITY.md).

Für Schwachstellenberichte verwenden Sie bitte **Sicherheit → Schwachstelle melden** im GitHub-Repository, anstatt ein öffentliches Problem zu öffnen.

## Lizenz

MIT – Copyright (c) 2026 ByBrawe. Siehe [LICENSE](LICENSE).

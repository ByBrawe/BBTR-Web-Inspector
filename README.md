# BBTR Web Inspector

**Capture. Inspect. Harden.**

[All languages](#languages) · [Website](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP guide](docs/MCP.md) · [Coding agent setup](docs/CLIENTS.md) · [Releases](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [MIT License](LICENSE)

BBTR Web Inspector is a Chrome Manifest V3 extension that records a web session **locally**: network traffic, DOM, storage, forms, screenshots and framework state. Its bundled dependency-free **MCP server** and **audit CLI** let AI agents inspect those archives offline and run a **37-rule passive security audit**.

> **Scope:** Use only on sites you own or are explicitly authorized to test. The tool is passive: it does not replay requests, exploit anything, or harvest/transfer cookies or tokens from third-party accounts. Audit findings do not prove exploitability; verify them manually.

## Contents

- [Languages](#languages)
- [Highlights](#highlights)
- [Installation](#installation)
- [Using the extension](#using-the-extension)
- [Capture modes](#capture-modes)
- [Archive format](#archive-format)
- [Passive security audit (CLI)](#passive-security-audit-cli)
- [MCP server](#mcp-server)
- [Repository layout](#repository-layout)
- [Development and tests](#development-and-tests)
- [Privacy and security](#privacy-and-security)
- [License](#license)

## Highlights

- **4 capture modes** — **Light**, **Balanced**, **Deep** and the default **Clone**. Modes change only row, size and time budgets; 21 feature toggles and 8 sensitive-data options stay independent.
- **Optional project address** — the popup address fields start empty. Leave them blank to record all HTTP(S) pages and tabs; enter addresses to limit capture to those origins.
- **Start in a new Chrome window** — the default-on option opens a fresh Chrome window when recording starts, and HTTP(S) tabs opened there (or later) join the session automatically.
- **Comprehensive session capture** — HTTP(S) requests, fetch/XHR bodies and headers, WebSocket/SSE events, HAR 1.2 export, DOM/HTML snapshot, form fields and submits, localStorage/sessionStorage, cookie flags (with optional values), IndexedDB, Cache Storage, OPFS, Service Workers, Web Locks, performance, console and error logs, screenshots.
- **Framework visibility** — React, Vue 2/3 and Angular component trees; `hookKinds` separates state/ref/effect/callback/memo; Next.js Pages Router `#__NEXT_DATA__` extraction.
- **37-rule passive security audit** — secrets leaking to the client, LLM API keys used from the browser, mixed content, missing SRI/CSP, insecure or overbroad cookies, CORS misconfigurations, cacheable sensitive responses, password forms, exposed stack traces and information disclosure. All evidence is masked; reports in **20 languages** as HTML, Markdown or JSON (full rule text in English and Turkish, localized report UI with English rule descriptions for the other 18).
- **MCP server and coding-agent setup** — zero dependencies beyond Node.js, JSON-RPC 2.0 over stdio. 9 tools, 3 resources, 2 prompts. `scripts/setup-mcp.mjs` prints or writes ready configs for Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline and Zed.
- **Local and transparent** — no backend, ads, analytics or telemetry. Recordings live in browser-local IndexedDB; archives are exported as local ZIP files.

## Installation

### 1. Chrome extension

The release ZIP contains only the 17 extension files (`manifest.json` and extension scripts); the MCP server, CLI and tests stay in the repository.

1. [Download the latest ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (or [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) directly) and verify it with `SHA256SUMS.txt`.
2. Extract the ZIP. It contains a `BBTR-Web-Inspector-8.3.0/` folder.
3. Open `chrome://extensions` in Chrome and enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extracted folder. Pin the extension icon to your toolbar.

If you cloned the repository, you can load the `extension/` folder the same way. There is no Chrome Web Store distribution.

### 2. MCP server and CLI

- Requires **Node.js 22 or newer** (`node --version`). There are no other dependencies; `npm install` is not needed.
- Clone the repository or download the release ZIP:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Generate a config for your coding agent (add `--write` to create/merge project-local files):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- See [docs/CLIENTS.md](docs/CLIENTS.md) for every client, [docs/MCP.md](docs/MCP.md) for the server reference, and [Languages](#languages) for the README in other languages.

## Languages

README translations: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Website translations are available at [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/en/).

## Using the extension

1. Click the **BBTR Web Inspector** icon in the toolbar.
2. **Project address (optional)** starts empty. Leave it blank to record all HTTP(S) pages in the browser. To limit capture to specific sites, enter an address (e.g. `https://staging.example.com`); add more origins, one per line, under **Additional project addresses (optional)** if needed.
3. Pick a **capture mode** and review the options under **Capture scope**. The default mode is **Clone** and the 8 sensitive options are on by default.
4. **Open a new Chrome window when recording starts** is checked by default. Clicking **Start recording** opens a new Chrome window; pages you open there or in later HTTP(S) tabs are recorded. Uncheck it to keep working in your existing tabs. During recording you can use **Capture a screenshot of this tab** to attach a screenshot of the current tab.
5. Click **Stop recording**. In the **Session archive** list, use **Download ZIP** to download the archive; **Delete** removes the local recording. All-pages sessions are listed as **All pages**.

> The popup labels above are localized for readability; the live popup UI currently ships with Turkish labels.

**Large sessions.** When a session exceeds the event or size threshold, the extension opens its download page (`parts.html`). From there you can download a single ZIP, write parts and `index.json` into a folder in browsers that support `showDirectoryPicker`, or download files sequentially. To merge folder parts into one ZIP64 archive that the MCP server/CLI can read:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Sensitive data warning:** With sensitive options enabled (the default in every mode, including Clone), the archive may contain plaintext cookie and token values, storage/IndexedDB records, form values, framework state, raw HTML and HTTP/WebSocket/SSE headers and bodies. Turn off what you do not need, use archives only for your own projects and do not share them with people you do not trust. MCP tools redact sensitive values by default when reading; the raw archive file does not have that protection.

## Capture modes

Modes change only limits and timeouts. Feature toggles (21 boolean options) and the 8 sensitive options remain independent in every mode.

| Mode | Best for | IndexedDB | DOM HTML / nodes | Framework | Timeout |
| --- | --- | --- | --- | --- | --- |
| Light | Fast, low-resource captures | 15 DBs · 60 debug rows | 150 KB / 800 | 60 components · 12 hooks · Next data 30 KB | 3000 ms |
| Balanced | Everyday development and debugging | 40 DBs · 120 debug rows | 300 KB / 1200 | 120 components · 25 hooks · Next data 60 KB | 5000 ms |
| Deep | Complex SPAs and data-heavy pages | 50 DBs · 160 debug rows | 400 KB / 1600 | 180 components · 40 hooks · Next data 100 KB | 7000 ms |
| Clone **(default)** | Most complete archive | 60 DBs · 200 debug rows | 500 KB / 2000 | 240 components · 50 hooks · Next data 160 KB | 10000 ms |

Additional budgets (IndexedDB rows, Cache Storage, OPFS, framework snapshot interval) are defined in the `CAPTURE_MODES` table in `extension/core.js` and verified by `tests/extension-v82.test.cjs`.

**21 feature options:** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 sensitive options (default on):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Archive format

The ZIP downloaded by the extension (or its extracted folder form) contains:

| Entry | Content |
| --- | --- |
| `session.json` | Session id, origin(s), time range, capture mode, options, framework info, category summary |
| `summary.json` | Event counts, request/error stats, median and p95 timings |
| `events.json` | All events (category, kind, timestamp, tab, data) |
| `report.html` | Interactive BBTR viewer, or a script-free escaped static report when the viewer is unavailable |
| `ANALYSIS.md` | Markdown session analysis (including sensitive-data warning) |
| `network.har` | HAR 1.2 (with WebSocket/SSE `_bbtrRealtime` entries) |
| `categories/<category>.json` | Events per category (used as loading fallback) |
| `screenshots/<event-id>.png` | Screenshots (extracted from data URLs in events) |

All-pages sessions started with blank address fields store `origin: null` and `origins: []` in `session.json`; the MCP archive loader accepts this shape. The loader reads ZIP (store + deflate, including ZIP64) and folder archives, can fall back to `categories/*.json`, validates CRC/sizes, rejects unsafe names and encrypted entries, and **never extracts** archives to disk.

## Passive security audit (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Option | Values | Default |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Report file path (parent folders are created) | print to stdout |
| `--fail-on` | Exit with code `2` if any finding is at or above this severity | off |
| `--help`, `-h` / `--version`, `-v` | Help / version | — |

**Exit codes:** `0` success, `1` error (invalid argument, missing/corrupt archive), `2` `--fail-on` threshold crossed.

**Languages:** 20 language codes plus locale aliases such as `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. English and Turkish include fully translated rule titles, descriptions, recommendations and limitations. The other 18 languages localize report headings, table headers, severity labels, summary labels and RTL direction (Arabic, Persian); rule descriptions and limitations fall back to English. See [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Groups of the 37 rules:**

- **Secrets and LLM:** secrets in HTML, request headers/bodies, response bodies, URLs, storage values/keys and framework state; LLM provider API keys used from the browser and browser-side LLM API traffic; long-lived, missing-`exp` or `alg=none` JWTs.
- **Headers and browser policy:** CORS `*` + credentials, CORS `null` origin + credentials, cacheable sensitive/authenticated responses without `Cache-Control: no-store`, weak/missing CSP, missing security headers, missing SRI, `target="_blank"` without `noopener`, server banners.
- **Transport security:** mixed content (active/passive/request), HTTP form targets, password fields on HTTP pages, credential fields submitted with GET, password forms posting cross-origin, insecure origins.
- **Cookies:** missing Secure, HttpOnly, SameSite, `SameSite=None`, overly broad parent-domain scoping and `__Host-`/`__Secure-` prefix violations.
- **Information disclosure:** public source maps and `sourceMappingURL` references, stack/SQL/debug errors in responses, sensitive file or backup requests (`.env`, `.git`, configs, dumps).

The full rule list lives in `RULES` inside `mcp/lib/audit.mjs` and is also exposed as the MCP resource `bbtr://audit-rules`. All evidence is masked; raw secrets, cookies and tokens are never written to reports. HTML reports are script-free, escaped, self-contained and protected by a `Content-Security-Policy`.

**Limitations:** The audit is passive and heuristic. It only sees what the extension captured; main-document HTTP response headers are usually not captured (confirm missing-header findings with `curl` or DevTools). HTML checks are regex-based over the captured HTML snapshot. Findings do not prove exploitability.

## MCP server

`mcp/server.mjs` is a dependency-free MCP server speaking newline-delimited JSON-RPC 2.0 over stdio. Protocol versions: `2025-06-18` (default), `2025-03-26`, `2024-11-05`. Archive paths may be absolute or relative to `BBTR_ARCHIVE_DIR` (default: the server working directory).

Example client configuration (Claude Code / Cursor `.mcp.json` style):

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

**9 tools:**

| Tool | What it does | Notes |
| --- | --- | --- |
| `bbtr_open_archive` | Session metadata, origin(s), time range, mode, options, sensitive-data flags, frameworks, categories, files | Start here |
| `bbtr_query_events` | Paginated events filtered by category/kind/tab/time/text | Raw event data (local analysis) |
| `bbtr_search` | Full-text search across events | Compact matches |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Sensitive header values and URL params are redacted; bodies need `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Values are redacted unless `includeValues: true` is passed explicitly |
| `bbtr_forms` | Form fields and submissions | Values redacted by default |
| `bbtr_framework` | React/Vue/Angular/Next snapshots | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | 37-rule passive audit (`json` / `md`, 20 languages) | Evidence always masked |
| `bbtr_export_report` | Writes offline HTML + Markdown report files | Refuses to write inside an extracted archive folder |

**Resources:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Prompts:** `security-review` and `session-debug` (both take `archive` and `lang`; reply language can be any of the 20 supported languages).

Full parameter tables, client setup, an example agent workflow and troubleshooting: [docs/MCP.md](docs/MCP.md) · [coding agent setup](docs/CLIENTS.md).

## Repository layout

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

## Development and tests

Requirement: Node.js 22+ (developed on Node 26). No runtime dependencies.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: extension behaviour under Node VM/DOM mocks (not real Chromium or device tests).
- `tests/all-pages.test.cjs`: blank-address all-pages capture, new Chrome window on start, all-pages export and MCP loader/audit/report compatibility.
- `tests/mcp.test.cjs`: archive loader, audit, reports, 20 languages, CLI, MCP server (stdio) and redaction.
- `tests/pack.test.cjs`: verifies the release ZIP contains only the 17 extension files.
- `tests/site.test.cjs`: static site links, meta tags, sitemap and sample reports.
- `tests/helpers/fixtures.cjs`: synthetic secrets and a rich 28-event test archive.

The packaging script only bundles the 17 allow-listed files and fails on missing or unexpected files. CI builds the ZIP, deploys GitHub Pages and attaches the ZIP and checksum to tagged GitHub Releases.

## Privacy and security

- **No telemetry, no backend.** The extension sends data nowhere. Recordings stay in browser-local IndexedDB.
- **Archives can contain sensitive data.** Defaults are on; narrow the scope and review the archive before sharing.
- **MCP/CLI use no network access.** They read local files only; reports are written only when `--out` / `outPath` is provided explicitly.
- **Responsible use.** Only your own sites or targets you are authorized in writing to test. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

For vulnerability reports, please use **Security → Report a vulnerability** on the GitHub repository instead of opening a public issue.

## License

MIT — Copyright (c) 2026 ByBrawe. See [LICENSE](LICENSE).

# BBTR Web Inspector MCP Server — English Guide

`mcp/server.mjs` is a dependency-free [Model Context Protocol](https://modelcontextprotocol.io/) server that exposes BBTR Web Inspector archives to AI agents. It speaks newline-delimited JSON-RPC 2.0 over stdin/stdout (stdio), needs nothing beyond Node.js, makes no network requests and never extracts archives to disk.

> **Scope:** Only analyze archives from sites you own or are explicitly authorized to test. The tool is passive; it sends no requests, does not exploit anything, and is not built to harvest or transfer third-party session cookies or tokens. Findings do not prove exploitability.

[Turkish version](MCP.tr.md) · [README](../README.md) · [Coding agent setup](CLIENTS.md)

## Contents

- [Requirements and quick start](#requirements-and-quick-start)
- [Client configuration](#client-configuration)
- [Operating model and safety](#operating-model-and-safety)
- [Tools](#tools)
- [Resources](#resources)
- [Prompts](#prompts)
- [Example agent workflow](#example-agent-workflow)
- [Archive format and loading rules](#archive-format-and-loading-rules)
- [CLI usage (without an MCP client)](#cli-usage-without-an-mcp-client)
- [Protocol details](#protocol-details)
- [Troubleshooting](#troubleshooting)

## Requirements and quick start

- **Node.js 22+** (`node --version`).
- A repository copy, or at least the `mcp/` folder. Server files: `mcp/server.mjs`, `mcp/lib/archive.mjs`, `mcp/lib/audit.mjs`, `mcp/lib/report.mjs`.
- A BBTR archive exported from the extension (`.zip`) or its extracted folder form.

You can try the server directly over stdio:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}' | node mcp/server.mjs
```

(MCP clients send the `notifications/initialized` notification after `initialize`; clients handle this automatically.)

The server reads one environment variable for path resolution:

| Variable | Meaning | Default |
| --- | --- | --- |
| `BBTR_ARCHIVE_DIR` | Folder used to resolve relative archive paths (`~` is expanded) | The server working directory (`process.cwd()`) |

Relative paths resolve under `BBTR_ARCHIVE_DIR`; **absolute paths** are the most reliable option. Example:

```bash
BBTR_ARCHIVE_DIR=/home/user/bbtr-archives node /opt/BBTR-Web-Inspector/mcp/server.mjs
```

Windows PowerShell:

```powershell
$env:BBTR_ARCHIVE_DIR = "C:\Users\User\bbtr-archives"
node "C:\tools\BBTR-Web-Inspector\mcp\server.mjs"
```

## Client configuration

The command is the same in every client: `node <absolute-path>/mcp/server.mjs`. Using `/` as the path separator avoids JSON escaping issues on Windows.

Fastest setup: run `node scripts/setup-mcp.mjs --client <name>` (or `--client all`) to print ready configs for Claude Code, Claude Desktop, Cursor, VS Code, Codex CLI, Gemini CLI, Windsurf, Cline and Zed. Add `--write --root <project>` to create or merge `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json`. Full guide: [docs/CLIENTS.md](CLIENTS.md).

### Claude Desktop

`claude_desktop_config.json` (Windows: `%APPDATA%\Claude\claude_desktop_config.json`, macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`):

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

### Cursor

Project-level `.cursor/mcp.json` or user-level `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives" }
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "bbtr-web-inspector": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives" }
    }
  }
}
```

### Other clients

Any client with MCP stdio transport can use the same `command` + `args` + `env` trio. Copy `.mcp.json.example` from the repository and adjust the paths. If your client does not set `cwd`, set `BBTR_ARCHIVE_DIR` or pass absolute archive paths in tool calls.

## Operating model and safety

The server instructs clients to: open the archive with `bbtr_open_archive`, run the passive check with `bbtr_security_audit`, verify findings with `bbtr_network`, `bbtr_storage`, `bbtr_forms`, `bbtr_framework`, `bbtr_query_events` or `bbtr_search`, and optionally write a report with `bbtr_export_report`.

- **Read-only tools:** 8 tools carry `readOnlyHint: true`; `bbtr_export_report` sets `readOnlyHint: false` and writes only to the explicitly given `outPath`.
- **No network:** The server makes no HTTP/DNS/socket calls; it uses the local filesystem only.
- **No extraction:** ZIP contents are read in memory and never unpacked to disk.
- **Redaction:**
  - `bbtr_network` redacts sensitive headers and secret URL parameters; bodies are omitted unless `includeBodies: true`.
  - `bbtr_storage` redacts cookie and storage values unless `includeValues: true`.
  - `bbtr_forms` redacts form values unless `includeValues: true`.
  - `bbtr_security_audit` and all report formats **always** mask evidence (e.g. `sk-…Kk`); raw cookies/tokens are never written.
  - `bbtr_query_events` and `bbtr_search` may return raw compact event data for local analysis. Use them with trusted archives and only when needed.
- **Path safety:** `bbtr_export_report` refuses to write inside an extracted archive folder; the archive loader rejects `..`, absolute paths, backslashes and encrypted entries.
- **Boundary:** Passive review for your own sites or authorized test environments. Findings are not proof of exploitability; always verify agent output manually.

## Tools

Every tool takes an `archive` argument. Defaults below match the schema in `mcp/server.mjs`.

### `bbtr_open_archive`

Returns an overview: session metadata, origin(s), time range, capture mode, options, sensitive-data flags, detected frameworks, categories, file list and totals. Call this first.

```json
{ "archive": "session.zip" }
```

### `bbtr_query_events`

Paginated event listing.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `category` | string (e.g. `network`, `console`) | all |
| `kind` | string | all |
| `tabId` | number | all |
| `from`, `to` | epoch milliseconds | unbounded |
| `text` | string (search inside events) | — |
| `limit` | 1–200 | 25 |
| `offset` | ≥ 0 | 0 |
| `maxChars` | 80–8000 | 400 |

Returned event data is raw/compact; cap output size with `maxChars`.

### `bbtr_search`

Case-insensitive full-text search across all events.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `query` | string (required, non-empty) | — |
| `categories` | string array | all |
| `limit` | 1–100 | 20 |
| `maxChars` | 80–4000 | 500 |

Matches are compact context snippets and may contain raw event data.

### `bbtr_network`

Summarizes network events in different views.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `mode` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | `requests` |
| `limit` | 1–300 (default 15 for `slowest`) | 50 |
| `offset` | ≥ 0 | 0 |
| `includeBodies` | boolean | `false` |
| `maxBodyChars` | 1–20000 | 1000 |

`requests`: request list and metadata. `exchanges`: captured request/response pairs (bodies only with `includeBodies: true`). `errors`: failed requests and HTTP errors. `slowest`: slowest requests. `domains`: domain summary. `realtime`: WebSocket/SSE events. Sensitive request headers (`Authorization`, `Cookie`, API-key headers, etc.) and secret URL parameters are redacted in every mode.

### `bbtr_storage`

Returns storage, cookie and browser API records.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `section` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | `all` |
| `includeValues` | boolean | `false` |
| `limit` | 1–500 | 100 |
| `maxValueChars` | 1–4000 | 400 |

Values are redacted by default; `includeValues: true` must be passed explicitly for local analysis only.

### `bbtr_forms`

Returns form field snapshots and submissions.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `includeValues` | boolean | `false` |
| `limit` | 1–200 | 50 |
| `maxValueChars` | 1–1000 | 300 |

### `bbtr_framework`

Returns React, Vue 2/3, Angular and Next.js framework snapshots.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `framework` | `react`, `vue2`, `vue3`, `angular`, `next` | all |
| `includeData` | boolean | `true` |
| `limit` | 1–20 | 3 |
| `maxChars` | 200–100000 | 20000 |

`includeData: false` returns summary/header information only. Framework state may contain secrets; avoid sharing data dumps unless needed.

### `bbtr_security_audit`

Runs the 37-rule passive security audit.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `lang` | 20 codes: `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` (locale aliases accepted) | `en` |
| `minSeverity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `format` | `json`, `md` | `json` |

The result contains findings sorted by severity, severity counts, rule ids, masked evidence and recommendations. Some findings (e.g. missing security headers) rely only on captured client-side evidence and can be false positives because main-document response headers are normally not captured.

### `bbtr_export_report`

Writes the audit result as an offline, script-free, escaped, print-friendly HTML and/or Markdown report.

| Parameter | Type / values | Default |
| --- | --- | --- |
| `archive` | string (required) | — |
| `outPath` | string (required) | — |
| `format` | `both`, `html`, `md` | `both` |
| `lang` | 20 codes: `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` (locale aliases accepted) | `en` |
| `minSeverity` | `critical`, `high`, `medium`, `low`, `info` | `info` |

`outPath` behaviour:

- `format: "both"` and an extensionless/directory path → `<outPath>/bbtr-security-report.html` and `<outPath>/bbtr-security-report.md`.
- `format: "both"` and a path ending in `.html`/`.md` → `<base>.html` and `<base>.md`.
- Single format with a file path → that exact file is written.

Missing directories are created. If the archive was loaded as a folder and the target is inside that folder, the tool refuses to write. The HTML report carries a `Content-Security-Policy`, uses no `<script>`, loads no external assets and masks all evidence.

## Resources

| URI | Content |
| --- | --- |
| `bbtr://guide` | Workflow, safety boundary and redaction summary for agents |
| `bbtr://archive-format` | BBTR archive entries, fields and loading behaviour |
| `bbtr://audit-rules` | The 37 rules with id, title, severity and description |

Resources are read with `resources/list` and `resources/read`. An unknown resource URI returns error `-32002`.

## Prompts

| Prompt | Arguments | Purpose |
| --- | --- | --- |
| `security-review` | `archive`, `lang` (20 languages, default `en`) | Agent workflow that opens the archive, runs the audit, verifies findings with evidence and proposes prioritized fixes plus regression tests |
| `session-debug` | `archive`, `lang` (20 languages, default `en`) | Debugging-oriented workflow (network errors, console, form flow, state) |

Prompts are fetched with `prompts/get`; the client passes the text to the agent, which then makes the tool calls.

## Example agent workflow

```text
User: "What should I fix in this archive from a security perspective?"

Agent:
1. bbtr_open_archive { archive: "C:/archives/session.zip" }
2. bbtr_security_audit { archive: "...", lang: "en", minSeverity: "medium" }
3. For high/medium findings:
   - bbtr_network { archive, mode: "exchanges", includeBodies: false }
   - bbtr_storage { archive, section: "local" }
   - bbtr_forms { archive }
   - bbtr_framework { archive, includeData: false }
   - bbtr_search { archive, query: "api.openai.com" }
4. On request: bbtr_export_report { archive, outPath: "C:/reports/session", lang: "en" }
5. Summarizes findings with evidence; marks uncertain ones as "verify manually".
```

Sample `tools/call`:

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"bbtr_security_audit","arguments":{"archive":"C:/archives/session.zip","lang":"en","minSeverity":"high"}}}
```

## Archive format and loading rules

An archive is a ZIP file or a folder. The ZIP loader:

- Supports **store** and **deflate** compression plus **ZIP64** central directories and extra fields; rejects encrypted entries.
- Rejects entry names containing `..`, absolute paths, drive letters or backslashes; verifies extracted size and CRC32.
- **Never extracts** entries to disk; reads them in memory and caches per file (`noCache` is intended for tests/tools).
- Reads `session.json`, `events.json` and `summary.json` first. If `events.json` is missing or invalid, it tries to combine events from `categories/*.json`.
- Applies the same rules to folder archives.

Expected entries: `session.json`, `summary.json`, `events.json`, `network.har`, `categories/<category>.json`, `screenshots/<id>.png`. `report.html` and `ANALYSIS.md` are optional when report generation is off; legacy archives using `ANALIZ.md` remain readable. When large-content extraction is enabled, events reference content-addressed files under `dom/<sha256>.html` and `sources/<sha256>.<ext>` via `{file, bytes, sha256}`; the loader resolves those references from the archive and warns when a referenced file is missing. All-pages sessions recorded with blank address fields store `origin: null` and `origins: []` in `session.json`; the loader accepts this shape and audit origin-based checks are skipped when no session origin is present. Tools keep working with the available data if screenshots or some fields are missing and report what is absent.

The extension's split export for large sessions (`index.json` + `part-00001.zip`, ...) is not a single archive; merge it first:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
```

## CLI usage (without an MCP client)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [--format md|html|json] [--lang <code>] [--min-severity <level>] [--out <file>] [--fail-on <level>]
```

- `--format`: `md` (default), `html`, `json`.
- `--lang`: 20 languages — `en` (default), `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv`; locale aliases such as `en-US`, `tr-TR`, `pt-BR`, `zh-CN` are accepted. English and Turkish include full rule translations; the other 18 localize report UI labels and RTL direction (Arabic, Persian) and fall back to English for rule descriptions and limitations.
- `--min-severity`: `critical`, `high`, `medium`, `low`, `info` (default `info`).
- `--out <file>`: writes the report to a file (creates parent folders); otherwise prints to stdout.
- `--fail-on <level>`: exit code `2` when any finding is at or above this level.
- Exit codes: `0` success, `1` error, `2` threshold crossed.
- `--help` and `--version` are supported (`bbtr-audit` is the `package.json` bin entry).

## Protocol details

- **Transport:** stdio; one JSON-RPC 2.0 message per line (JSON-RPC batch arrays are supported).
- **Protocol versions:** if the client requests a supported version (`2025-06-18`, `2025-03-26`, `2024-11-05`), that version is returned; otherwise the default `2025-06-18` is returned.
- **Methods:** `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `resources/templates/list`, `prompts/list`, `prompts/get`.
- **Errors:** unknown method `-32601`, invalid params/tool name `-32602`, unknown resource `-32002`, parse error `-32700`, invalid request `-32600`.
- **Tool failures:** archive/validation failures return `result.isError: true` with text starting `"Archive error: ..."` instead of a JSON-RPC protocol error, so the agent can report them.
- **Notifications:** requests without `id` are notifications and receive no response.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Client cannot start the server | `node` may not be on PATH; set `command` to the absolute node path (e.g. `C:/Program Files/nodejs/node.exe`). Make sure Node is 22+. |
| `Archive not found` | Wrong path or `BBTR_ARCHIVE_DIR` is not set. Use an absolute path or add the `env` block. |
| `Archive error: ...` | ZIP is corrupt, encrypted, contains unsafe entry names, or is not a BBTR archive. Re-export from the extension. |
| Missing-header findings look suspicious | Main-document HTTP response headers are not captured; verify with `curl -I` or DevTools. |
| Too much / raw data returned | Lower `limit`, `maxChars`, `maxValueChars`, `maxBodyChars`; keep `includeValues` and `includeBodies` at their default `false`. |
| Report cannot be written | `outPath` may be inside the archive folder; choose a path outside it. |

See also: [README](../README.md) · [Coding agent setup](CLIENTS.md) · [Integrations](INTEGRATIONS.md).

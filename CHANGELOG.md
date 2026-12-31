# Changelog

All notable changes to BBTR Web Inspector are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Extension

- Export customization on the **Parçalı aktarım** page: choose categories, skip oversized events (`256 KB` / `1 MB` / `5 MB`), truncate large text fields (`16 KB` / `64 KB` / `256 KB`), and optionally omit `report.html` + `ANALYSIS.md`.
- Large DOM snapshots and source/network text bodies can be written to content-addressed `dom/<sha256>.html` and `sources/<sha256>.<ext>` files with exact duplicate reuse; events keep references, HAR uses `_bbtrFile`, and the original IndexedDB session is unchanged.
- Filters apply to single ZIP, folder export and sequential mobile parts with empty filtered pages skipped and filtered counts in `session.json`, `summary.json` and `index.json`. `ANALIZ.md` was renamed to `ANALYSIS.md`; legacy archives remain readable.

### MCP server and audit

- Expanded the passive security audit from 29 to 37 rules with English/Turkish catalogs: cacheable sensitive responses, password/token fields submitted with GET, cross-origin password forms, CORS `null` origin with credentials, exposed stack traces/SQL/debug errors, long-lived or unsigned JWTs, overbroad cookie domains and prefix violations, and requests for sensitive files or backups.
- JWT inspection decodes captured tokens offline, masks every token in evidence and reports missing/long expiry or `alg=none`; new checks never send requests and remain passive.

## [8.3.0] — 2026-12-30

### Extension

- Project address fields in the popup are now optional and empty by default (no automatic fill from the active tab). Leaving them blank records all HTTP(S) pages and tabs; entering one or more addresses limits capture to those origins as before. Worker scope, network metadata, cookies, screenshots, BATCH events and tab joining all support originless all-pages sessions.
- Added the **Open a new Chrome window when recording starts** checkbox (checked by default, preference saved with settings). Starting a recording opens a new Chrome window; with no eligible open tab the session still starts when this option is on, and HTTP(S) tabs opened later join via `tabs.onCreated` / `tabs.onUpdated`.
- Popup active-session and archive titles show **All pages** for all-pages sessions. Static reports, Markdown analysis, parts page and viewer show the same fallback.
- HAR creator version updated to 8.3.0.

### MCP, archive loader and audit

- Archive loader accepts `session.json` with `origin: null` and `origins: []` for all-pages sessions. MCP tools, audit, reports and CLI work with these archives; audit origin checks are skipped unless a session origin is present.
- Added 20-language support (`en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv`) with locale aliases (`en-US`, `tr-TR`, `zh-CN`, ...). English and Turkish keep full rule translations; the other 18 localize report headings, table headers, severity/summary labels and RTL direction (Arabic, Persian) with English fallback for rule descriptions and limitations.
- Added `scripts/setup-mcp.mjs` (`npm run setup:mcp`) generating ready configs for Claude Code, Claude Desktop, Cursor, VS Code, Codex CLI, Gemini CLI, Windsurf, Cline and Zed; `--write` merges project-local `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json` only, `--json` for automation.
- Added `docs/CLIENTS.md` and `docs/CLIENTS.tr.md` coding-agent and CLI setup guides; English documentation is now the GitHub default (`README.md` English, `README.tr.md` Turkish, `README.en.md` stable pointer).

### Documentation, site and release

- README, privacy policy, site pages, `llms.txt` and `llms-full.txt` updated for optional addresses/all-pages capture, new-window start, 20 languages, coding-agent setup and version 8.3.0.

## [8.2.0] — 2026-12-30

### Extension

- Added four capture modes — Light, Balanced, Deep and Clone (default) — that adjust IndexedDB, Cache Storage, OPFS, HTML/DOM, framework snapshot and extension timeout budgets. Feature checkboxes and the 8 sensitive-data options stay independent in every mode.
- Added `hookKinds` (`state`, `ref`, `effect`, `callback`, `memo`) to React hook capture.
- Added Next.js Pages Router state extraction from `#__NEXT_DATA__` (bounded by mode `nextDataMax`).
- Widened the popup layout for the capture mode selector, option groups and session archive list.
- Fixed ZIP extraction/capture budget handling for the new mode limits; sensitive options remain on by default with an explicit warning in the popup.

### Passive security audit and reports

- Added the 29-rule bilingual (English/Turkish) passive audit in `mcp/lib/audit.mjs`: secret scanning (HTML, request header/body, response body, URL, storage values/keys, framework state), browser-side LLM API key/API usage, CORS wildcard + credentials, CSP, missing security headers, SRI, `target="_blank"` without `noopener`, server banners, mixed content, insecure form targets, password forms over HTTP, insecure origins, cookie attribute checks, source maps and `sourceMappingURL`.
- All evidence is masked; raw secrets, cookies and tokens are never written to audit output.
- Added standalone report renderers in `mcp/lib/report.mjs`: script-free, escaped, self-contained HTML with `Content-Security-Policy`, Markdown and JSON.
- Added `bbtr-audit` CLI (`mcp/audit.mjs`) with `--format`, `--lang`, `--min-severity`, `--out`, `--fail-on` (exit code 2) and archive error handling.

### MCP server

- Added dependency-free stdio MCP server `mcp/server.mjs` (JSON-RPC 2.0, newline-delimited, batch support, protocol versions `2025-06-18`, `2025-03-26`, `2024-11-05`).
- 9 tools: `bbtr_open_archive`, `bbtr_query_events`, `bbtr_search`, `bbtr_network`, `bbtr_storage`, `bbtr_forms`, `bbtr_framework`, `bbtr_security_audit`, `bbtr_export_report`.
- 3 resources: `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`. 2 prompts: `security-review`, `session-debug`.
- Default redaction for network headers/URL secret parameters, storage/cookie values and form values; explicit `includeValues` / `includeBodies` opt-ins; report export refuses to write inside extracted archive folders.
- Added archive loader `mcp/lib/archive.mjs` supporting ZIP store/deflate/ZIP64, folder archives and `categories/*.json` fallback, with CRC/size checks, path validation, in-memory per-file caching and no disk extraction.

### Packaging, CI and documentation

- Added `scripts/pack-extension.mjs`: allow-listed 17-file release ZIP (`BBTR-Web-Inspector-<version>/` prefix, double-click friendly deflate/store) plus `SHA256SUMS.txt`.
- Added GitHub Actions workflows for CI, GitHub Pages deployment and tagged GitHub Releases.
- Added automated tests: ported legacy extension suites (26 tests), MCP/audit/CLI tests, packaging tests and static site checks.
- Added multilingual documentation (Turkish/English README, MCP guides, changelog, privacy, security, contributing, integrations) and a static Turkish/English GitHub Pages site with SEO metadata, `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt` and synthetic sample reports.

## Earlier versions

These earlier milestones are summarized from the behaviour covered by the retained test suites; no release notes were previously published.

- **8.1.1** — Large-session part download retry keeps the same part state after a failure.
- **8.1.0** — Added `download.js` helper with safe file names and fallback handling; added `parts.html` download page with sequential per-tap ZIP downloads, `index.json`, and directory export mode; improved mobile HTML/CSS and guarded browser APIs.
- **7.1 / 8.0** — Raised IndexedDB and extended-storage limits; added IndexedDB schema/row capture, structured-clone value types, row previews with key retention, inventory deduplication, Cache Storage/OPFS/Service Worker capture gating; all feature options default on; raw HTML snapshot on change and richer error capture.
- **7.0** — Sensitive option defaults and warnings, all-site `http://*/*` and `https://*/*` manifest scope, form value snapshots/submits/field changes, React/Vue/Angular framework state capture, `beacon` handling, ZIP category export and schema `dumpAny` support.

[8.3.0]: https://github.com/ByBrawe/BBTR-Web-Inspector/releases/tag/v8.3.0
[8.2.0]: https://github.com/ByBrawe/BBTR-Web-Inspector/releases/tag/v8.2.0

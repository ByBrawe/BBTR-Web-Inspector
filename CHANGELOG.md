# Changelog

All notable changes to BBTR Web Inspector are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [8.2.0] — 2026-12-30

### Extension

- Added four capture modes — `hafif` (light), `dengeli` (balanced), `derin` (deep) and `klon` (clone, default) — that adjust IndexedDB, Cache Storage, OPFS, HTML/DOM, framework snapshot and extension timeout budgets. Feature checkboxes and the 8 sensitive-data options stay independent in every mode.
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

[8.2.0]: https://github.com/ByBrawe/BBTR-Web-Inspector/releases/tag/v8.2.0

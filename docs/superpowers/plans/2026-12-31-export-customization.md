# Export Customization Implementation Plan

Spec: `docs/superpowers/specs/2026-12-31-export-customization-design.md`

## Task 1 — Export filtering and archive options (`extension/export.js`)
- Preserve legacy `BBTREXPORT.build(session, events)` output/format when no options are passed, except `ANALIZ.md` is renamed `ANALYSIS.md`.
- Add `BBTREXPORT.filter(raw, options)` and `BBTREXPORT.contentOptions(options)`/defaults:
  - categories allow-list (`categories` array or null = all)
  - `textLimit` chars recursive trim on event `data` strings (skip screenshot `png`), suffix `…[BBTR: N karakter kısaltıldı]`
  - `maxEventBytes` compact UTF-8 event size skip after trimming
  - `report !== false`: emit/omit `report.html` + `ANALYSIS.md`
  - `extract !== false`: move DOM `data.html` to `dom/<sha256>.html`, other large text strings in `data` to `sources/<sha256>.<ext>`, replace with `{file, bytes, sha256, length?, truncated?}` references and dedupe globally by sha256
- Add sync pure-JS SHA-256 + UTF-8 encoder fallback. No new extension files.
- Build with options: compute filtered summary (byCategory from actual events), session metadata copy reflecting exported counts/categories/bytes plus `export` filter stats, add content files as ZIP entries, render optional report using file references, keep HAR valid with `_bbtrFile` for extracted bodies.
- Update `markdown` to read preserved DOM metadata after extraction and produce `ANALYSIS.md`.

## Task 2 — MCP compatibility (`mcp/lib/archive.mjs`, docs/fixtures)
- Accept `dom/*.html` and `sources/*.{txt,html,json,js,css}` in archive loader.
- Resolve `{file, sha256}` content references recursively from archive entries to text before audit/MCP tools consume events; tolerate missing refs with a warning.
- Update MCP instructions and docs/README/site llms entry list from `ANALIZ.md` to `ANALYSIS.md` and document optional report/separate files.

## Task 3 — Paged scan helper (`extension/db.js`)
- Add `BBTRDB.scan(id)` using a single cursor pass to aggregate total scanned, per-category count/bytes, size-threshold counts, and strings-over-text-limit estimate without materializing all events.
- Export `scan` from `BBTRDB`.

## Task 4 — Parts page filter UI and all export paths (`extension/parts.html`, `extension/parts.js`, `extension/popup.css`)
- Add filter panel: category checkboxes with count/approx size, Tümünü seç/Temizle, event-size select, text-limit select, `Rapor oluştur` checkbox, `Büyük metinleri ayrı dosyalara yaz` checkbox, preview summary.
- Defaults: all categories selected, thresholds off, report on, extract on. Zero selected categories disables export buttons and shows warning.
- Apply same options to Tek ZIP, folder export, sequential parts; filter per raw page, skip empty filtered pages, count raw scanned events for integrity checks, track exported counts separately, include filter summary in `index.json`/index download.
- Clear status before `showDirectoryPicker`; keep retry-safe state commits after download.

## Task 5 — Tests and verification
- Export VM tests: category filter, trim suffix, size skip order, extraction+dedup (`dom/<hash>.html`, `sources/`), report off omits both report files, legacy compact regression unchanged, `ANALYSIS.md` rename.
- Parts VM tests: filters apply to single/folder/sequential, empty filtered pages skipped, zero-selection disables buttons, index filtered counts, retry safety.
- MCP test: loader resolves extracted refs and reads archive without report.
- Update existing ANALIZ references/fixtures. Run full `node --test`, pack 17 files, review diff, commit and push.

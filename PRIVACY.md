# Privacy Policy

**BBTR Web Inspector v8.3.0 — effective 2026-12-30**

BBTR Web Inspector is designed to keep your data on your own device. This policy explains what the extension, MCP server, CLI and documentation site do with data.

## Short version

- **We do not collect, receive, sell or share any data.**
- There is **no backend, no account, no analytics, no advertising and no telemetry**.
- Recordings stay in your browser's local IndexedDB until you delete them or export them.
- Archives are exported to your local disk as ZIP files. The MCP server and CLI only read files you point them to and write reports only where you ask.
- The static documentation site is hosted by GitHub Pages; we do not add cookies, analytics or third-party trackers.

## 1. Chrome extension

### Data the extension accesses

To record a web session on sites you choose, the extension uses these Chrome permissions: `storage`, `unlimitedStorage`, `scripting`, `webRequest`, `cookies`, `activeTab`, `downloads`, and host permissions `http://*/*` and `https://*/*`.

Depending on the capture options you enable, the extension reads and stores in your browser:

- Network request metadata (method, URL, status, timings, errors) and, when enabled, request/response headers and bodies; WebSocket/SSE events.
- Page DOM/HTML snapshots, user interaction events, screenshots you request or that are captured by enabled options, console and error logs, performance metrics.
- Browser storage: localStorage, sessionStorage, cookie flags and values (when `cookies` is enabled), IndexedDB, Cache Storage, OPFS, Service Worker registrations, Web Locks, Storage API estimates.
- Form fields and submissions (values when `formValues` is enabled).
- Framework component state for React, Vue, Angular and Next.js (when `frameworkState` is enabled).
- Session metadata such as origin(s), capture mode, selected options and timestamps.

**Sensitive options are on by default.** Eight sensitive options (`storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`) are enabled by default, and the popup warns that recordings may contain plaintext cookies, tokens, storage records, form values, framework state, raw HTML and HTTP headers/bodies. Turn off any you do not need before recording.

### Where the data goes

- All recordings are stored locally in the browser's IndexedDB.
- Exported archives are saved to your device through Chrome's downloads API or a folder picker you choose.
- Deleting a recording in the popup removes it from local browser storage. Uninstalling the extension or clearing extension data also removes local recordings.
- The extension does **not** transmit data to the author or any third party. There is no telemetry or remote logging.

### Site access

The extension declares broad host permissions so it can run on any HTTP(S) site the user chooses to inspect. It only records sessions you explicitly start. The popup's project address fields are optional and empty by default: when left blank, the session records all HTTP(S) pages and tabs in the browser; when addresses are entered, capture is limited to those origins. The **Open a new Chrome window when recording starts** option (on by default) opens a new Chrome window when recording starts; HTTP(S) tabs opened in that window or later join the same local session. Use it only on sites you own or are authorized to test.

## 2. MCP server, audit CLI and reports

- `mcp/server.mjs` and `mcp/audit.mjs` run locally and make **no network requests**.
- They read only the archive files you pass as arguments (ZIP or folder). Archives are read in memory and never extracted to disk.
- Reports are written only where you explicitly specify (`--out` or `outPath`). Audit output and reports mask sensitive evidence by default.
- Some tool outputs (`bbtr_query_events`, `bbtr_search`, or storage/form/network values when you explicitly opt in with `includeValues` / `includeBodies`) can contain raw session data for local analysis. You control the archive and the MCP client you connect; the MCP client (e.g. an AI agent or IDE) may process tool output according to its own terms and privacy policy.
- `integrations/` tools are optional, operate on local files only and make no network calls.

## 3. Documentation site

The site at <https://bybrawe.github.io/BBTR-Web-Inspector/> is a static site hosted on GitHub Pages.

- We serve no cookies, run no analytics, load no external fonts, scripts or trackers.
- As with any web host, GitHub may process technical information such as IP addresses, request logs and user-agent strings to deliver and secure GitHub Pages. See the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- The site links to GitHub and to the release ZIP. Following those links is subject to GitHub's terms and privacy policy.

## 4. Children

The tool is intended for developers and security professionals and is not directed at children.

## 5. Changes to this policy

Changes will be published in this file in the repository and reflected in the changelog. Material changes will be noted in a release. Continued use after a change means you accept the updated policy.

## 6. Contact

Questions or concerns about privacy: open a GitHub issue at <https://github.com/ByBrawe/BBTR-Web-Inspector/issues> or use the contact link in the repository profile. For security issues, see [SECURITY.md](SECURITY.md).

**Author:** Ömer Nuri TEKTAŞ (ByBrawe) · **License:** MIT

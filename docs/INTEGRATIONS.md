# Optional Integrations

The `integrations/` folder contains small, optional, offline/developer tools that are **not** part of the extension release ZIP and are **not** required by the MCP server or audit CLI. They run only on local files and never send data over the network.

[← README (English)](../README.md) · [README (Turkish)](../README.tr.md) · [Coding agent setup](CLIENTS.md)

## `merge-parts.py` — reassemble split exports

Large sessions exported from the extension's `parts.html` page as a folder (`index.json` + `part-00001.zip`, ...) can be merged into one ZIP64 archive that the MCP server and audit CLI can load. Requires Python 3.9+ and only the standard library.

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

- Validates session id, part numbering, event counts and ZIP integrity.
- Streams events through a temporary SQLite database so the whole session is not loaded into memory.
- Writes to a new output path only; it refuses to overwrite an existing file.
- The merged archive contains `session.json`, `events.json`, per-part `parts/<n>/report.html` links and screenshots.

## `analyze.mjs` — offline extended analysis

Reads an **extracted** archive folder and writes a single, script-free BBTR viewer HTML report enriched with optional source-map locations and backend timing logs. Requires Node.js 22+ (uses the extension modules already in this repository).

```bash
node integrations/analyze.mjs <extracted-folder> report-plus.html [build-dir|-] [backend.jsonl]
```

- `build-dir` (optional, `-` to skip): folder containing production source maps. `resolveLocation` resolves stack-frame locations against `.map` files, with path-containment and realpath checks so files outside the build folder are never read.
- `backend.jsonl` (optional): JSONL log produced by `backend.mjs`, `backend.php` or compatible tooling. Rows inside the session time window are merged into the report as `backend` events (`server-request` or `process` metrics).
- Output file is created with exclusive flag (`wx`) and does not overwrite existing reports.
- Exported helpers: `resolveLocation(event, build, cache)`, `backendRows(raw, session)`, `analyze(root, out, dir, logs)`.

## `backend.mjs` — Express timing middleware and process sampler

Optional Node.js helpers for correlating backend timings with a BBTR session. Store only method, route template, status and duration — never request bodies or headers.

```js
import fs from "node:fs";
import { diagnosticTiming, sampleProcess } from "./integrations/backend.mjs";

const append = (row) => fs.appendFileSync("backend.jsonl", JSON.stringify(row) + "\n");
app.use(diagnosticTiming(append));          // Express middleware
const stop = sampleProcess(append, 5000);   // call stop() to end sampling
```

- `diagnosticTiming(write)` returns Express middleware that reports `{at, method, route, status, durationMs}` on response finish. Unmatched routes are recorded as `"unmatched"`; route templates are used instead of raw URLs.
- `sampleProcess(write, intervalMs = 5000)` calls `write` with process metrics (`at`, `cpuOneCorePercent`, `rssMiB`, `heapMiB`) and returns a stop function. Nothing is written to disk by these helpers; you provide the `write` callback.

## `backend.php` — PHP timing helper

A small PHP template for recording method, route template, status and duration to a JSONL file. Include it in your own application only after reviewing it; adapt paths and file permissions to your environment. Never log request bodies, headers or query strings.

## `diagnostics.mjs` — browser-side diagnostic adapters

Opt-in browser helpers that dispatch `bbtr:diagnostic` custom events which a BBTR-compatible page hook can capture. Includes state/observable/Vue/Pinia/React Profiler/hydration adapters, console wrapping and helpers for operation/channel/react-binding metadata. Field projection skips keys that look sensitive (password, secret, cookie, session, token, key, auth, e-mail, phone, name, card, pin, code, etc.). Only pass non-sensitive test values. These are optional adapters for your own application; the extension works without them.

## `pack-assets.py` — attach explicitly selected public build assets

Creates a new archive that copies a BBTR recording and adds explicitly chosen public build files under `build/`, plus a `build-inventory.json`. Requires Python 3.9+ and only the standard library.

```bash
python integrations/pack-assets.py recording.zip public-build-folder out.zip --styles --images --fonts --maps --html --wasm
```

- JavaScript/MJS files are included by default; styles, images, fonts, maps, HTML and WASM are opt-in per flag.
- Skips symlinks, dotfiles, `node_modules`, and files outside the public build folder.
- Rejects invalid archive entry paths in the source recording.

## Safety notes

- Use these tools only on your own projects and archives from sites you are authorized to test.
- Treat archives and build outputs as potentially sensitive; they can contain plaintext cookies, tokens, form values and state.
- None of these tools is needed to run the extension, the MCP server (`mcp/server.mjs`) or the audit CLI (`mcp/audit.mjs`).

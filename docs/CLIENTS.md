# Coding agent and CLI setup

BBTR Web Inspector ships a zero-dependency stdio MCP server (`mcp/server.mjs`) and an offline audit CLI (`mcp/audit.mjs`). Both run on Node.js 22 or newer and need no `npm install`.

## Quick setup

From a clone of this repository:

```bash
# Print configs for every supported client
node scripts/setup-mcp.mjs

# Configure one client or a comma-separated list
node scripts/setup-mcp.mjs --client claude,cursor,vscode

# Create/merge project-local configs (.mcp.json, .cursor/mcp.json, .vscode/mcp.json)
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write --root D:/work/my-app

# Custom archive folder (default: $BBTR_ARCHIVE_DIR or ~/BBTR-archives)
node scripts/setup-mcp.mjs --client all --archive-dir D:/work/bbtr-archives

# Machine-readable output for your own bootstrap scripts
node scripts/setup-mcp.mjs --client all --json
```

The helper resolves the absolute path of `mcp/server.mjs` and prints ready-to-paste JSON (or TOML for Codex). `--write` only touches project-local files and preserves other MCP servers already in those files. Global user configs are never modified automatically; copy the printed entry into the file shown for your client and restart it.\n\nThis repository also ships a root `.mcp.json` for Claude Code that starts `mcp/server.mjs` with a path relative to the repository root (`BBTR_ARCHIVE_DIR=./archives`). For other clients or other projects, use the helper to generate absolute paths.

Supported `--client` values: `claude` (Claude Code), `claude-desktop`, `cursor`, `vscode` (GitHub Copilot agent mode), `codex` (Codex CLI), `gemini` (Gemini CLI), `windsurf`, `cline`, `zed`, or `all`. Aliases: `claude-code`, `vs-code`, `codex-cli`, `gemini-cli`.

## CLI usage without MCP

```bash
# Run directly
node mcp/audit.mjs archive.zip --format html --lang tr --out report-tr.html
node mcp/audit.mjs archive.zip --format json --min-severity medium --fail-on high
node mcp/audit.mjs --list-rules --lang en

# Optionally expose binaries on PATH (bbtr-mcp, bbtr-audit)
npm link
bbtr-audit archive.zip --format markdown --lang en
```

`--lang` accepts 20 language codes (see [Languages](#languages)). The CLI exits with code `0` on success, `2` when `--fail-on` is triggered, and `1` for usage or archive errors.

## Client configs

All configs start the server with `node <absolute-path>/mcp/server.mjs` and set `BBTR_ARCHIVE_DIR` so agents can find exported ZIP archives. Without `BBTR_ARCHIVE_DIR`, MCP tools accept an explicit archive path.

### Claude Code

Project file: `.mcp.json` in the repository root (generated with `--client claude --write`).

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
    }
  }
}
```

Claude Code picks up `.mcp.json` when you open the project. You can also register it from the CLI:

```bash
claude mcp add bbtr-web-inspector -- node D:/tools/BBTR-Web-Inspector/mcp/server.mjs
```

### Claude Desktop

Config file:

- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

Merge the printed `mcpServers` entry, then restart Claude Desktop.

### Cursor

Project file: `.cursor/mcp.json` (`--client cursor --write`), or global `~/.cursor/mcp.json`. Use the same `mcpServers` JSON shape as Claude Code.

### VS Code (GitHub Copilot agent mode)

Project file: `.vscode/mcp.json` (`--client vscode --write`). VS Code uses a `servers` object with an explicit `type`:

```json
{
  "servers": {
    "bbtr-web-inspector": {
      "type": "stdio",
      "command": "node",
      "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
    }
  }
}
```

Open the file and use the **Start** code lens above the server entry, or run **MCP: List Servers** from the Command Palette. You can also add it with `code --add-mcp '{"name":"bbtr-web-inspector","command":"node","args":["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"]}'`.

### Codex CLI

Config file: `~/.codex/config.toml`. Append the TOML block printed by the helper:

```toml
[mcp_servers.bbtr-web-inspector]
command = "node"
args = ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"]
env = { BBTR_ARCHIVE_DIR = "D:/tools/bbtr-archives" }
```

### Gemini CLI

Config file: `~/.gemini/settings.json`. Merge the `mcpServers` entry into the existing JSON:

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
    }
  }
}
```

### Windsurf

Config file: `~/.codeium/windsurf/mcp_config.json`. Use the same `mcpServers` shape shown above, then refresh MCP servers from Windsurf settings.

### Cline

Open Cline's **MCP Servers** panel and add a stdio server, or merge the `mcpServers` entry into Cline's `cline_mcp_settings.json` (the helper prints the usual path for your OS).

### Zed

Merge the `context_servers` entry into Zed's `settings.json`:

```json
{
  "context_servers": {
    "bbtr-web-inspector": {
      "command": {
        "path": "node",
        "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
        "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
      }
    }
  }
}
```

## Typical agent workflow

1. Install the extension ZIP from the [latest release](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest), open `chrome://extensions`, enable Developer mode and choose **Load unpacked**.
2. Start a recording. Project address fields are optional: leave them blank to record all HTTP(S) pages, or enter origins to limit capture. The **Open a new Chrome window when recording starts** checkbox opens a fresh Chrome window when recording starts.
3. Use the site you own or are authorized to test, then stop the recording and export the ZIP.
4. Point your coding agent at the ZIP (or place it in `BBTR_ARCHIVE_DIR`) and ask it to open the archive, run the security audit, and explain or fix findings. Example prompts:

```text
List the exported BBTR archives and open the newest one.
Run the passive security audit in English and summarize high-severity findings.
Export the audit report as HTML in Turkish and save the path for me.
```

## Languages

Report UI labels, severity labels, direction (including RTL for Arabic, Persian and Hebrew-style layouts where applicable) and prompts support 20 languages:

`en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv`.

English and Turkish include fully translated rule titles, descriptions, recommendations and limitations. The other 18 languages localize report chrome (headings, table headers, severity labels, summary labels, RTL direction) and keep rule descriptions/limitations in English as a fallback. Locale aliases such as `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `zh-TW`, `de-DE` are normalized to their base code.

## Verification and troubleshooting

```bash
node mcp/audit.mjs --version
node mcp/audit.mjs --help
node scripts/setup-mcp.mjs --client codex
```

- **Server not listed in the client:** confirm the absolute path in `args`, that `node --version` reports 22 or newer, and restart the client after editing its config.
- **Archive not found:** set `BBTR_ARCHIVE_DIR` to the folder containing exported ZIPs, or pass the full path to `bbtr_open_archive`.
- **Windows paths:** forward slashes (`D:/tools/...`) work in JSON and TOML; the setup helper prints them in that form.
- **Security:** the MCP server and CLI only read local archives you provide. They do not fetch URLs or execute captured scripts. Use the extension and archives only for sites you own or are authorized to test.

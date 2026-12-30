#!/usr/bin/env node
// Zero-dependency helper that prints (and optionally writes project-local) MCP client configs for BBTR Web Inspector.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..");
const SERVER_PATH = path.join(REPO, "mcp", "server.mjs");
const NAME = "bbtr-web-inspector";
const VERSION = "8.3.0";

const PROJECT_CLIENTS = ["claude", "cursor", "vscode"];
const GLOBAL_CLIENTS = ["claude-desktop", "codex", "gemini", "windsurf", "cline", "zed"];
const ALL_CLIENTS = [...PROJECT_CLIENTS, ...GLOBAL_CLIENTS];
const ALIASES = {
  "claude-code": "claude",
  "vs-code": "vscode",
  "codex-cli": "codex",
  "gemini-cli": "gemini",
};

const HELP = `BBTR Web Inspector MCP setup helper v${VERSION}

Usage:
  node scripts/setup-mcp.mjs [options]

Options:
  --client <name>        Client to configure: all (default), ${ALL_CLIENTS.join(", ")}
                         Aliases: claude-code, vs-code, codex-cli, gemini-cli. Comma-separated lists allowed.
  --archive-dir <dir>    Folder where AI agents read exported session archives.
                         Default: $BBTR_ARCHIVE_DIR or ~/BBTR-archives
  --root <dir>           Project root for project-local configs (default: current directory)
  --write                Write project-local configs only:
                           claude  -> <root>/.mcp.json
                           cursor  -> <root>/.cursor/mcp.json
                           vscode  -> <root>/.vscode/mcp.json
                         Existing JSON is merged; other servers are preserved. Global configs are never written.
  --json                 Print machine-readable JSON instead of text.
  -h, --help             Show this help.

Global client configs (Claude Desktop, Codex, Gemini, Windsurf, Cline, Zed) are always printed only;
copy the snippet into the file shown on your machine and restart the client.
`;

function slash(p) {
  return String(p).replace(/\\/g, "/");
}

function parseArgs(argv) {
  const opts = {
    client: "all",
    write: false,
    json: false,
    help: false,
    root: process.cwd(),
    archiveDir: process.env.BBTR_ARCHIVE_DIR || path.join(os.homedir(), "BBTR-archives"),
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${arg} requires a value.`);
      return argv[++i];
    };
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--write") opts.write = true;
    else if (arg === "--json") opts.json = true;
    else if (arg === "--client") opts.client = value();
    else if (arg === "--root") opts.root = path.resolve(value());
    else if (arg === "--archive-dir") opts.archiveDir = path.resolve(value());
    else throw new Error(`Unknown option: ${arg}`);
  }
  return opts;
}

function resolveClients(raw) {
  const tokens = String(raw || "all").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!tokens.length) tokens.push("all");
  const selected = new Set();
  for (const token of tokens) {
    if (token === "all") {
      for (const c of ALL_CLIENTS) selected.add(c);
      continue;
    }
    const name = ALIASES[token] || token;
    if (!ALL_CLIENTS.includes(name)) {
      throw new Error(`Unknown client "${token}". Choose from: all, ${ALL_CLIENTS.join(", ")}.`);
    }
    selected.add(name);
  }
  return ALL_CLIENTS.filter((c) => selected.has(c));
}

function paths(opts) {
  const home = os.homedir();
  const platform = process.platform;
  const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming");
  const server = slash(path.resolve(SERVER_PATH));
  const archiveDir = slash(path.resolve(opts.archiveDir));
  const stdioBase = { command: "node", args: [server], env: { BBTR_ARCHIVE_DIR: archiveDir } };
  return {
    server,
    archiveDir,
    stdioBase,
    files: {
      claude: path.join(opts.root, ".mcp.json"),
      cursor: path.join(opts.root, ".cursor", "mcp.json"),
      vscode: path.join(opts.root, ".vscode", "mcp.json"),
      "claude-desktop":
        platform === "win32"
          ? path.join(appData, "Claude", "claude_desktop_config.json")
          : platform === "darwin"
            ? path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json")
            : path.join(home, ".config", "Claude", "claude_desktop_config.json"),
      codex: path.join(home, ".codex", "config.toml"),
      gemini: path.join(home, ".gemini", "settings.json"),
      windsurf: path.join(home, ".codeium", "windsurf", "mcp_config.json"),
      cline: platform === "win32"
        ? path.join(appData, "Code", "User", "globalStorage", "saoudrizwan.claude-dev", "settings", "cline_mcp_settings.json")
        : path.join(home, ".config", "Code", "User", "globalStorage", "saoudrizwan.claude-dev", "settings", "cline_mcp_settings.json"),
      zed: platform === "win32"
        ? path.join(appData, "Zed", "settings.json")
        : platform === "darwin"
          ? path.join(home, ".config", "zed", "settings.json")
          : path.join(home, ".config", "zed", "settings.json"),
    },
  };
}

function tomlString(s) {
  return JSON.stringify(String(s));
}

function codexToml(server, archiveDir) {
  return [
    `[mcp_servers.${NAME}]`,
    `command = "node"`,
    `args = [${tomlString(server)}]`,
    `env = { BBTR_ARCHIVE_DIR = ${tomlString(archiveDir)} }`,
    "",
  ].join("\n");
}

function buildConfigs(opts) {
  const P = paths(opts);
  const base = P.stdioBase;
  const vscodeBase = { type: "stdio", ...base };
  const project = {
    claude: { file: P.files.claude, config: { mcpServers: { [NAME]: base } } },
    cursor: { file: P.files.cursor, config: { mcpServers: { [NAME]: base } } },
    vscode: { file: P.files.vscode, config: { servers: { [NAME]: vscodeBase } } },
  };
  const global = {
    "claude-desktop": { file: P.files["claude-desktop"], format: "json", config: { mcpServers: { [NAME]: base } } },
    codex: { file: P.files.codex, format: "toml", content: codexToml(base.args[0], base.env.BBTR_ARCHIVE_DIR), config: { mcp_servers: { [NAME]: base } } },
    gemini: { file: P.files.gemini, format: "json", config: { mcpServers: { [NAME]: base } } },
    windsurf: { file: P.files.windsurf, format: "json", config: { mcpServers: { [NAME]: base } } },
    cline: { file: P.files.cline, format: "json", config: { mcpServers: { [NAME]: base } } },
    zed: {
      file: P.files.zed,
      format: "json",
      config: {
        context_servers: {
          [NAME]: {
            command: { path: base.command, args: base.args, env: base.env },
          },
        },
      },
    },
  };
  return { server: P.server, archiveDir: P.archiveDir, node: "node", project, global };
}

function mergeJson(file, merge) {
  let existing = {};
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, "utf8").trim();
    if (text) {
      try {
        existing = JSON.parse(text);
      } catch {
        throw new Error(`Existing ${file} is not valid JSON; refusing to overwrite it.`);
      }
    }
  }
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
    throw new Error(`Existing ${file} must contain a JSON object; refusing to overwrite it.`);
  }
  const next = merge(existing);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n", "utf8");
}

function writeProjectConfigs(root, names, configs) {
  const written = [];
  for (const name of names) {
    const entry = configs.project[name];
    if (!entry) continue;
    if (name === "vscode") {
      mergeJson(entry.file, (existing) => ({
        ...existing,
        servers: { ...(existing.servers && typeof existing.servers === "object" ? existing.servers : {}), [NAME]: entry.config.servers[NAME] },
      }));
    } else {
      mergeJson(entry.file, (existing) => ({
        ...existing,
        mcpServers: { ...(existing.mcpServers && typeof existing.mcpServers === "object" ? existing.mcpServers : {}), [NAME]: entry.config.mcpServers[NAME] },
      }));
    }
    written.push(entry.file);
  }
  return written;
}

function printHuman(opts, selected, configs, written) {
  const out = [];
  out.push(`BBTR Web Inspector MCP setup v${VERSION}`);
  out.push(`Server:      ${configs.server}`);
  out.push(`Archive dir: ${configs.archiveDir}`);
  out.push("");
  const projectNames = selected.filter((c) => PROJECT_CLIENTS.includes(c));
  if (projectNames.length) {
    out.push("Project-local configs (use --write to create/merge these files):");
    for (const name of projectNames) {
      const entry = configs.project[name];
      out.push("");
      out.push(`[${name}] ${entry.file}`);
      out.push(JSON.stringify(entry.config, null, 2));
    }
    out.push("");
  }
  const globalNames = selected.filter((c) => GLOBAL_CLIENTS.includes(c));
  if (globalNames.length) {
    out.push("Global client configs (print only; copy the entry into the file and restart the client):");
    for (const name of globalNames) {
      const entry = configs.global[name];
      out.push("");
      out.push(`[${name}] ${entry.file}`);
      out.push(entry.format === "toml" ? entry.content.trimEnd() : JSON.stringify(entry.config, null, 2));
      if (name === "cline") out.push("Note: Cline stores MCP settings in its extension settings UI; merge the mcpServers entry there.");
      if (name === "zed") out.push("Note: merge the context_servers entry into your Zed settings.json.");
      if (name === "gemini") out.push("Note: merge the mcpServers entry into your Gemini CLI settings.json.");
      if (name === "claude-desktop") out.push("Note: merge the mcpServers entry into claude_desktop_config.json.");
    }
    out.push("");
  }
  if (written && written.length) {
    out.push("Written:");
    for (const file of written) out.push(`- ${file}`);
    out.push("Restart or reload the client so it picks up the new MCP server.");
  } else if (opts.write) {
    out.push("No project-local client was selected; nothing was written.");
  }
  out.push("");
  out.push("Tip: run `node mcp/audit.mjs --version` or `bbtr-audit --version` to check the CLI, and set BBTR_ARCHIVE_DIR in your shell if you prefer a different archive folder.");
  return out.join("\n");
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`Error: ${err.message}\n\n${HELP}`);
    return 1;
  }
  if (opts.help) {
    console.log(HELP.trimEnd());
    return 0;
  }
  let selected;
  try {
    selected = resolveClients(opts.client);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
  try {
    const configs = buildConfigs(opts);
    const projectSelected = selected.filter((c) => PROJECT_CLIENTS.includes(c));
    const written = opts.write ? writeProjectConfigs(opts.root, projectSelected, configs) : [];
    if (opts.json) {
      const payload = {
        ok: true,
        name: NAME,
        version: VERSION,
        server: configs.server,
        archiveDir: configs.archiveDir,
        node: configs.node,
        clients: selected,
        written,
        project: Object.fromEntries(projectSelected.map((n) => [n, configs.project[n]])),
        global: Object.fromEntries(selected.filter((c) => GLOBAL_CLIENTS.includes(c)).map((n) => [n, configs.global[n]])),
      };
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(printHuman(opts, selected, configs, written));
    }
    return 0;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));

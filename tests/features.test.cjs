const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");

function runNode(args, opts = {}) {
  return spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", ...opts });
}

test("setup-mcp prints client configs for all supported clients and writes project-local files only", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-setup-"));
  const archiveDir = path.join(tmp, "archives");
  const projectRoot = path.join(tmp, "project");
  fs.mkdirSync(path.join(projectRoot, ".vscode"), { recursive: true });
  fs.writeFileSync(path.join(projectRoot, ".mcp.json"), JSON.stringify({ mcpServers: { other: { command: "other" } } }, null, 2));
  fs.writeFileSync(path.join(projectRoot, ".vscode", "mcp.json"), JSON.stringify({ servers: { other: { type: "stdio", command: "other" } } }, null, 2));

  const printed = runNode(["scripts/setup-mcp.mjs", "--client", "all", "--archive-dir", archiveDir, "--json"]);
  assert.equal(printed.status, 0, printed.stderr);
  const out = JSON.parse(printed.stdout);
  assert.equal(out.ok, true);
  assert.ok(path.isAbsolute(out.server) && fs.existsSync(out.server));
  assert.ok(out.server.endsWith("mcp/server.mjs"));
  assert.equal(out.archiveDir.replace(/\\/g, "/"), archiveDir.replace(/\\/g, "/"));
  assert.deepEqual(out.clients, ["claude", "cursor", "vscode", "claude-desktop", "codex", "gemini", "windsurf", "cline", "zed"]);
  for (const name of ["claude", "cursor", "vscode", "claude-desktop", "gemini", "windsurf", "cline", "zed"]) {
    const entry = (out.project && out.project[name]) || out.global[name];
    assert.ok(entry && entry.file, `config entry for ${name}`);
    assert.equal(entry.file.replace(/\\/g, "/").split("/").pop().length > 0, true);
  }
  assert.equal(out.project.claude.config.mcpServers["bbtr-web-inspector"].command, "node");
  assert.equal(out.project.claude.config.mcpServers["bbtr-web-inspector"].args[0], out.server);
  assert.equal(out.project.vscode.config.servers["bbtr-web-inspector"].type, "stdio");
  assert.equal(out.global.codex.format, "toml");
  assert.ok(out.global.codex.content.includes("[mcp_servers.bbtr-web-inspector]"));
  assert.ok(out.global.codex.content.includes(`args = ["${out.server}"]`));
  assert.equal(out.global.zed.config.context_servers["bbtr-web-inspector"].command.path, "node");
  assert.equal(out.global["claude-desktop"].config.mcpServers["bbtr-web-inspector"].command, "node");
  assert.equal(out.written.length, 0, "no files are written without --write");

  const written = runNode(["scripts/setup-mcp.mjs", "--client", "claude,vscode,codex", "--root", projectRoot, "--archive-dir", archiveDir, "--write", "--json"]);
  assert.equal(written.status, 0, written.stderr);
  const wout = JSON.parse(written.stdout);
  assert.equal(wout.written.length, 2);
  assert.deepEqual(wout.clients, ["claude", "vscode", "codex"]);
  const mergedClaude = JSON.parse(fs.readFileSync(path.join(projectRoot, ".mcp.json"), "utf8"));
  assert.ok(mergedClaude.mcpServers.other, "existing Claude servers preserved");
  assert.equal(mergedClaude.mcpServers["bbtr-web-inspector"].args[0], out.server);
  const mergedVscode = JSON.parse(fs.readFileSync(path.join(projectRoot, ".vscode", "mcp.json"), "utf8"));
  assert.ok(mergedVscode.servers.other, "existing VS Code servers preserved");
  assert.equal(mergedVscode.servers["bbtr-web-inspector"].type, "stdio");
  assert.ok(!fs.existsSync(path.join(projectRoot, ".cursor")), "unselected project clients are not created");
  assert.ok(fs.existsSync(path.join(root, ".mcp.json.example")));

  const help = runNode(["scripts/setup-mcp.mjs", "--help"]);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes("--client"));
  assert.ok(help.stdout.includes("--write"));
  const bad = runNode(["scripts/setup-mcp.mjs", "--client", "unknown"]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown client/);
  const badOpt = runNode(["scripts/setup-mcp.mjs", "--nope"]);
  assert.equal(badOpt.status, 1);
});

test("20-language registry, audit reports and CLI accept all supported languages", async () => {
  const i18n = await import(pathToFileURL(path.join(root, "mcp", "lib", "i18n.mjs")).href);
  const audit = await import(pathToFileURL(path.join(root, "mcp", "lib", "audit.mjs")).href);
  const report = await import(pathToFileURL(path.join(root, "mcp", "lib", "report.mjs")).href);
  const expected = ["en", "tr", "de", "fr", "es", "pt", "it", "nl", "pl", "ru", "uk", "ar", "fa", "hi", "zh", "ja", "ko", "id", "vi", "sv"];
  assert.deepEqual(i18n.LANGUAGE_CODES, expected);
  assert.equal(new Set(i18n.LANGUAGES.map((l) => l.code)).size, 20);
  assert.equal(i18n.LANGUAGES.length, 20);

  assert.equal(i18n.normalizeLang("tr-TR"), "tr");
  assert.equal(i18n.normalizeLang("zh_CN"), "zh");
  assert.equal(i18n.normalizeLang("pt-BR"), "pt");
  assert.equal(i18n.normalizeLang("de-DE"), "de");
  assert.equal(i18n.normalizeLang("EN-us"), "en");
  assert.equal(i18n.normalizeLang("unknown"), "en");
  assert.equal(i18n.normalizeLang(""), "en");
  assert.equal(i18n.isSupportedLang("ja-JP"), true);
  assert.equal(i18n.isSupportedLang("xx"), false);
  assert.equal(i18n.languageInfo("tr").name, "Turkish");
  assert.equal(i18n.languageInfo("ar").dir, "rtl");
  assert.equal(i18n.languageInfo("fa").dir, "rtl");
  assert.equal(i18n.languageInfo("en").dir, "ltr");

  const enLabels = i18n.labelsForLang("en");
  for (const code of expected) {
    const labels = i18n.labelsForLang(code);
    assert.equal(labels.lang, code);
    assert.equal(labels.dir, i18n.languageInfo(code).dir);
    assert.ok(labels.title && labels.findings && labels.summary, `labels for ${code}`);
    if (code !== "en") assert.notEqual(labels.findings, enLabels.findings, `report UI localized for ${code}`);
  }

  const archive = {
    session: { id: "lang-1", origin: "https://lang.test", origins: ["https://lang.test"], startedAt: 1700000000000, endedAt: 1700000002000, options: {}, categories: {} },
    events: [
      { at: 1700000000100, tabId: 1, category: "dom", kind: "html", data: { url: "https://lang.test/", html: '<html><head></head><body><script src="https://cdn.lang.test/x.js"></script></body></html>' } }
    ]
  };
  const enResult = audit.auditArchive(archive, { lang: "en" });
  const trResult = audit.auditArchive(archive, { lang: "tr" });
  assert.ok(enResult.findings.length >= 1);
  assert.ok(trResult.findings[0].title !== enResult.findings[0].title, "Turkish rule titles localized");

  for (const code of expected) {
    const result = audit.auditArchive(archive, { lang: code });
    assert.equal(result.lang, code);
    assert.ok(result.findings.length >= 1);
    const html = report.renderReport(result, "html");
    assert.ok(html.content.includes(`<html lang="${code}"`));
    if (i18n.languageInfo(code).dir === "rtl") assert.ok(html.content.includes('dir="rtl"'), `RTL direction for ${code}`);
    else assert.ok(!html.content.includes('dir="rtl"'), `LTR output for ${code}`);
    assert.ok(!/<script/i.test(html.content), "report stays script-free");
    const md = report.renderReport(result, "md");
    assert.ok(md.content.length > 100);
  }
  const fallbackResult = audit.auditArchive(archive, { lang: "de" });
  assert.equal(fallbackResult.findings[0].title, enResult.findings[0].title, "rule text falls back to English for de");
  assert.ok(fallbackResult.limitations.length && fallbackResult.limitations[0] === enResult.limitations[0]);
  assert.deepEqual(audit.listAuditRules("de").map((r) => r.rule), audit.listAuditRules("en").map((r) => r.rule));
  assert.equal(audit.LANGUAGE_CODES.length, 20);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-lang-"));
  const { makeZip } = require("./helpers/fixtures.cjs");
  const zipPath = path.join(tmp, "lang.zip");
  fs.writeFileSync(zipPath, makeZip([
    { name: "session.json", data: JSON.stringify(archive.session) },
    { name: "events.json", data: JSON.stringify(archive.events) }
  ]));
  for (const code of ["de", "tr", "ar", "pt-BR"]) {
    const r = runNode(["mcp/audit.mjs", zipPath, "--lang", code, "--format", "html"]);
    assert.equal(r.status, 0, r.stderr);
    const normalized = i18n.normalizeLang(code);
    assert.ok(r.stdout.includes(`<html lang="${normalized}"`), `CLI supports ${code}`);
  }
  const bad = runNode(["mcp/audit.mjs", zipPath, "--lang", "xx"]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /unsupported language/i);
  assert.ok(bad.stderr.includes("sv"));
});

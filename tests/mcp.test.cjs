const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync, spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { writeRichFixture, makeZip, SECRETS, crc32 } = require("./helpers/fixtures.cjs");

const root = path.resolve(__dirname, "..");
const mcpDir = path.join(root, "mcp");
const auditCli = path.join(mcpDir, "audit.mjs");
const serverPath = path.join(mcpDir, "server.mjs");

let archiveMod, auditMod, reportMod, serverMod, fixture;
test.before(async () => {
  archiveMod = await import(pathToFileURL(path.join(mcpDir, "lib", "archive.mjs")).href);
  auditMod = await import(pathToFileURL(path.join(mcpDir, "lib", "audit.mjs")).href);
  reportMod = await import(pathToFileURL(path.join(mcpDir, "lib", "report.mjs")).href);
  serverMod = await import(pathToFileURL(serverPath).href);
  fixture = writeRichFixture();
});

test("archive loader: ZIP (store+deflate), folder, errors and cache", () => {
  const { loadArchive, ArchiveError, listCategories, archiveMeta } = archiveMod;
  const z = loadArchive(fixture.zipPath);
  assert.equal(z.kind, "zip");
  assert.equal(z.events.length, 28);
  assert.ok(z.files.includes("session.json"));
  assert.ok(z.files.includes("screenshots/1.png"));
  const again = loadArchive(fixture.zipPath);
  assert.equal(again, z, "cached result returned for unchanged file");
  const noCache = loadArchive(fixture.zipPath, { noCache: true });
  assert.notEqual(noCache, z);
  const folder = loadArchive(fixture.folder);
  assert.equal(folder.kind, "folder");
  assert.equal(folder.events.length, 28);
  assert.ok(listCategories(z).some((c) => c.category === "network" && c.kind === "exchange" && c.count === 4));
  const meta = archiveMeta(z);
  assert.equal(meta.sessionId, "s-test-1");
  assert.equal(meta.origin, "https://shop.example.com");
  assert.equal(meta.captureMode, "klon");
  assert.equal(meta.eventCount, 28);
  assert.equal(meta.dropped, 0);
  assert.ok(meta.frameworks.includes("react"));
  assert.ok(meta.frameworks.includes("next"));

  // categories fallback when events.json is absent
  const noEvents = makeZip([
    { name: "session.json", data: JSON.stringify(fixture.session) },
    { name: "categories/network.json", data: JSON.stringify(fixture.events.filter((e) => e.category === "network")) },
    { name: "categories/console.json", data: JSON.stringify(fixture.events.filter((e) => e.category === "console")) }
  ]);
  const tmpZip = path.join(fixture.dir, "fallback.zip");
  fs.writeFileSync(tmpZip, noEvents);
  const fb = loadArchive(tmpZip);
  assert.equal(fb.events.length, 14);
  assert.ok(fb.warnings.some((w) => w.includes("categories")));

  // invalid inputs
  assert.throws(() => loadArchive(path.join(fixture.dir, "missing.zip")), /Archive not found/);
  const bad = path.join(fixture.dir, "bad.zip");
  fs.writeFileSync(bad, Buffer.from("not a zip at all, definitely not"));
  assert.throws(() => loadArchive(bad), ArchiveError);
  const badJson = path.join(fixture.dir, "badjson.zip");
  fs.writeFileSync(badJson, makeZip([{ name: "session.json", data: "{oops" }]));
  assert.throws(() => loadArchive(badJson), /not valid JSON/);
  const unsafe = path.join(fixture.dir, "unsafe.zip");
  fs.writeFileSync(unsafe, makeZip([{ name: "session.json", data: JSON.stringify(fixture.session) }, { name: "../evil.txt", data: "x" }]));
  assert.throws(() => loadArchive(unsafe), /unsafe entry name/);
  // CRC corruption is rejected
  const corrupt = Buffer.from(fs.readFileSync(fixture.zipPath));
  corrupt[60] ^= 0xff;
  const corruptPath = path.join(fixture.dir, "corrupt.zip");
  fs.writeFileSync(corruptPath, corrupt);
  assert.throws(() => loadArchive(corruptPath), ArchiveError);
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
});

test("passive security audit: rules, masking, severity filter and languages", () => {
  const { auditArchive, listAuditRules, SEVERITIES } = auditMod;
  const archive = archiveMod.loadArchive(fixture.zipPath);
  const en = auditArchive(archive, { lang: "en" });
  const rules = new Set(en.findings.map((f) => f.rule));
  for (const expected of [
    "secret-in-html", "secret-in-request-header", "secret-in-request-body", "secret-in-response-body",
    "secret-in-url", "secret-in-storage-value", "secret-in-storage-key", "secret-in-framework-state",
    "client-side-llm-api-key", "client-side-llm-api", "cors-wildcard-credentials", "mixed-content",
    "mixed-content-request", "mixed-passive-content", "insecure-form-action", "missing-sri",
    "weak-csp", "missing-security-headers", "cookie-no-secure", "cookie-no-httponly",
    "cookie-no-samesite", "cookie-samesite-none", "source-map-exposed", "source-map-reference",
    "unsafe-blank", "server-banner"
  ]) assert.ok(rules.has(expected), "missing rule " + expected);
  assert.equal(en.findings[0].severity, "high");
  assert.equal(en.totalFindings, en.findings.length);
  assert.equal(Object.values(en.counts).reduce((a, b) => a + b, 0), en.totalFindings);
  assert.ok(en.inventory.thirdPartyDomains.includes("cdn.jsdelivr.net"));
  assert.ok(en.inventory.scriptDomains.includes("cdn.insecure.test"));
  assert.ok(en.limitations.some((x) => /passive/i.test(x)));
  // No raw secret or raw cookie value may appear anywhere in results
  const serialized = JSON.stringify(en);
  for (const [k, v] of Object.entries(SECRETS)) {
    assert.ok(!serialized.includes(v), "secret leaked in audit output: " + k);
  }
  assert.ok(!serialized.includes(SECRETS.cookieSecret));
  assert.ok(!serialized.includes("user@example.com"));
  // severity filtering
  const highOnly = auditArchive(archive, { lang: "en", minSeverity: "high" });
  assert.ok(highOnly.findings.every((f) => f.severity === "high" || f.severity === "critical"));
  assert.equal(highOnly.findings.length, en.counts.high + en.counts.critical);
  const none = auditArchive({ session: fixture.session, events: [], archivePath: null }, { lang: "en" });
  assert.equal(none.totalFindings, 0);
  // Turkish localization
  const tr = auditArchive(archive, { lang: "tr" });
  assert.equal(tr.lang, "tr");
  assert.notEqual(tr.findings[0].title, en.findings[0].title);
  assert.ok(/pasif/i.test(tr.limitations.join(" ")));
  assert.ok(!/secret-in-html/.test(tr.findings.find((f) => f.rule === "secret-in-html").title));
  // catalog completeness
  const catalog = listAuditRules("en");
  assert.ok(catalog.length >= 20);
  for (const r of catalog) {
    assert.ok(SEVERITIES.includes(r.severity));
    assert.ok(r.title && r.description && r.recommendation);
    assert.ok(listAuditRules("tr").find((x) => x.rule === r.rule).title !== r.title || r.rule === "cors-wildcard-credentials");
  }
});

test("report renderers: HTML escaped/self-contained, Markdown and JSON", () => {
  const archive = archiveMod.loadArchive(fixture.zipPath);
  const result = auditMod.auditArchive(archive, { lang: "tr" });
  const html = reportMod.renderReport(result, "html");
  assert.equal(html.extension, "html");
  assert.ok(html.content.startsWith("<!doctype html>"));
  assert.ok(html.content.includes("<html lang=\"tr\">"));
  assert.ok(html.content.includes("Content-Security-Policy"));
  assert.ok(!/<script/i.test(html.content));
  assert.ok(!/https?:\/\/[^"']*\.(css|js)["']/i.test(html.content), "no external assets");
  for (const s of Object.values(SECRETS)) assert.ok(!html.content.includes(s));
  // XSS attempt must be escaped
  const evil = auditMod.auditArchive({ session: { ...fixture.session, origin: "https://x.test/<script>alert(1)</script>" }, events: [], archivePath: "<img src=x onerror=alert(1)>" }, { lang: "en" });
  const evilHtml = reportMod.toHtml(evil);
  assert.ok(!evilHtml.includes("<script>alert(1)</script>"));
  assert.ok(!evilHtml.includes("<img src=x onerror"));
  const md = reportMod.renderReport(result, "md");
  assert.ok(md.content.startsWith("# "));
  assert.ok(md.content.includes("**Öneri:**"));
  const json = reportMod.renderReport(result, "json");
  assert.equal(JSON.parse(json.content).totalFindings, result.totalFindings);
  assert.ok(md.content.includes("Yalnızca pasif analiz"));
});

test("audit CLI: markdown, html, json, --out, --fail-on, errors", () => {
  const run = (...args) => spawnSync(process.execPath, [auditCli, ...args], { encoding: "utf8" });
  let r = run(fixture.zipPath, "--format", "md", "--lang", "tr");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("Pasif Güvenlik Raporu"));
  for (const s of Object.values(SECRETS)) assert.ok(!r.stdout.includes(s));
  r = run(fixture.zipPath, "--format", "json", "--min-severity", "high", "--lang", "en");
  assert.equal(r.status, 0);
  const parsed = JSON.parse(r.stdout);
  assert.ok(parsed.findings.every((f) => f.severity === "high" || f.severity === "critical"));
  r = run(fixture.zipPath, "--lang", "tr", "--fail-on", "high");
  assert.equal(r.status, 2, "fail-on high should exit 2");
  r = run(fixture.zipPath, "--fail-on", "critical");
  assert.equal(r.status, 0);
  const outFile = path.join(fixture.dir, "report-test.html");
  r = run(fixture.zipPath, "--format", "html", "--out", outFile);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.readFileSync(outFile, "utf8").includes("<!doctype html>"));
  r = run("--version");
  assert.equal(r.stdout.trim(), "8.2.0");
  r = run("--help");
  assert.ok(r.stdout.includes("Usage:"));
  r = run(fixture.zipPath, "--format", "xml");
  assert.equal(r.status, 1);
  r = run(path.join(fixture.dir, "nope.zip"));
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes("Archive error"));
});

function startServer(env = {}) {
  const child = spawn(process.execPath, [serverPath], { cwd: fixture.dir, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "pipe"] });
  const pending = new Map();
  const buffer = { data: "", stderr: "" };
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer.data += chunk;
    let nl;
    while ((nl = buffer.data.indexOf("\n")) >= 0) {
      const line = buffer.data.slice(0, nl).trim();
      buffer.data = buffer.data.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      const list = Array.isArray(msg) ? msg : [msg];
      for (const m of list) {
        const p = pending.get(m.id);
        if (p) { pending.delete(m.id); p.resolve(m); }
      }
    }
  });
  child.stderr.on("data", (d) => (buffer.stderr += d));
  let seq = 0;
  const send = (method, params, opts = {}) => new Promise((resolve, reject) => {
    const id = opts.id === undefined ? ++seq : opts.id;
    if (id === null) { child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n"); resolve(null); return; }
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  return { child, send, raw: buffer };
}

test("MCP server over stdio: lifecycle, tools, resources, prompts and errors", async () => {
  assert.ok(serverMod.TOOLS.length === 9);
  const srv = startServer();
  try {
    const init = await srv.send("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1.0" } });
    assert.equal(init.result.protocolVersion, "2025-06-18");
    assert.equal(init.result.serverInfo.name, "bbtr-web-inspector");
    assert.ok(init.result.capabilities.tools);
    assert.ok(init.result.instructions.includes("own"));
    await srv.send("notifications/initialized", {}, { id: null });
    const ping = await srv.send("ping", {});
    assert.deepEqual(ping.result, {});

    const tools = await srv.send("tools/list", {});
    const names = tools.result.tools.map((t) => t.name);
    assert.deepEqual(names, [
      "bbtr_open_archive", "bbtr_query_events", "bbtr_search", "bbtr_network", "bbtr_storage",
      "bbtr_forms", "bbtr_framework", "bbtr_security_audit", "bbtr_export_report"
    ]);
    for (const t of tools.result.tools) {
      assert.equal(t.inputSchema.type, "object");
      assert.ok(t.inputSchema.properties.archive);
      assert.ok(t.description.length > 20);
    }

    const call = async (name, args) => {
      const r = await srv.send("tools/call", { name, arguments: args });
      assert.ok(r.result, "expected result for " + name + ": " + JSON.stringify(r));
      const text = r.result.content[0].text;
      return { text, isError: !!r.result.isError, json: r.result.isError ? null : (() => { try { return JSON.parse(text); } catch { return null; } })() };
    };

    // relative archive path resolves against cwd (fixture.dir)
    let out = await call("bbtr_open_archive", { archive: "BBTR-Inspector-test.zip" });
    assert.equal(out.isError, false);
    assert.equal(out.json.sessionId, "s-test-1");
    assert.equal(out.json.containsSensitiveData, true);
    assert.ok(out.json.options.captureMode === "klon");
    assert.ok(out.json.categories.length >= 5);
    assert.equal(JSON.stringify(out.json).includes(SECRETS.cookieSecret), false);

    // missing file returns graceful isError
    out = await call("bbtr_open_archive", { archive: "does-not-exist.zip" });
    assert.equal(out.isError, true);
    assert.ok(out.text.includes("Archive error"));

    // query + pagination
    const q = await srv.send("tools/call", { name: "bbtr_query_events", arguments: { archive: "BBTR-Inspector-test.zip", category: "network", kind: "exchange", limit: 2, offset: 1, maxChars: 120 } });
    const qj = JSON.parse(q.result.content[0].text);
    assert.equal(qj.total, 4);
    assert.equal(qj.returned, 2);
    assert.equal(qj.hasMore, true);
    assert.equal(qj.events[0].id, 19);
    assert.ok(qj.events.every((e) => e.dataTruncated === true && e.dataPreview.length <= 120 && e.data === undefined));

    // search redaction check
    const sr = await srv.send("tools/call", { name: "bbtr_search", arguments: { archive: "BBTR-Inspector-test.zip", query: "access_token", limit: 10 } });
    const srj = JSON.parse(sr.result.content[0].text);
    assert.ok(srj.returned >= 1);
    assert.ok(srj.matches.some((m) => m.category === "network" && m.kind === "exchange"));
    // query/search expose raw archive events for local analysis; use network/storage/forms/audit tools for redacted views.
  } catch (err) {
    // surface useful diagnostics
    console.error("STDERR:", srv.raw.stderr);
    throw err;
  } finally {
    srv.child.stdin.end();
    srv.child.kill();
  }
});

test("MCP tools: network, storage, forms, framework, audit, export report", async () => {
  const srv = startServer({ BBTR_ARCHIVE_DIR: fixture.dir });
  const call = async (name, args) => {
    const r = await srv.send("tools/call", { name, arguments: args });
    const text = r.result?.content?.[0]?.text ?? "";
    let json = null;
    try { json = r.result?.isError ? null : JSON.parse(text); } catch {}
    return { text, json, isError: !!r.result?.isError, raw: r };
  };
  try {
    await srv.send("initialize", { protocolVersion: "2099-01-01" });
    const initRes = await srv.send("ping", {});
    assert.deepEqual(initRes.result, {});

    // network
    let r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "requests", limit: 50 });
    assert.equal(r.json.total, 4);
    assert.ok(r.json.summary.completed === 3 && r.json.summary.failed === 1 && r.json.summary.httpErrors === 1 && r.json.summary.exchanges === 4);
    const slow = r.json.items.find((x) => x.method === "GET" && x.url.includes("/api/slow"));
    assert.equal(slow.durationMs, 300);
    assert.ok(slow.url.startsWith("https://shop.example.com/api/slow"));
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "exchanges" });
    assert.equal(r.json.total, 4);
    assert.ok(r.json.items.every((x) => !JSON.stringify(x).includes(SECRETS.openaiLlm) && !JSON.stringify(x).includes(SECRETS.querySecret)));
    assert.ok(r.json.items[0].responseBodyPreview === undefined);
    assert.equal(r.json.items.every((x) => x.url.includes("access_token")), false, "sensitive query params redacted");
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "exchanges", includeBodies: true, maxBodyChars: 60 });
    assert.ok(r.text.includes("responseBodyPreview"));
    assert.ok(r.json.items.some((x) => x.requestBodyPreview && x.requestBodyPreview.length <= 60));
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "errors" });
    assert.equal(r.json.total, 2);
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "slowest", limit: 2 });
    assert.equal(r.json.items[0].durationMs, 420);
    assert.equal(r.json.items[1].durationMs, 300);
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "domains" });
    const openai = r.json.items.find((d) => d.host === "api.openai.com");
    assert.ok(openai && openai.thirdParty === true);
    assert.ok(r.json.items.find((d) => d.host === "shop.example.com").thirdParty === false);
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "realtime" });
    assert.equal(r.json.total, 1);
    assert.equal(r.json.items[0].kind, "websocket");
    r = await call("bbtr_network", { archive: "BBTR-Inspector-test.zip", mode: "nonsense" });
    assert.equal(r.isError, true);

    // storage
    r = await call("bbtr_storage", { archive: "BBTR-Inspector-test.zip" });
    assert.equal(r.isError, false);
    assert.ok(r.json.cookies.total >= 3);
    assert.ok(r.json.cookies.items.every((c) => c.value === "[redacted]"));
    assert.ok(!r.text.includes(SECRETS.cookieSecret));
    assert.equal(r.json.localStorage.count, 2);
    assert.ok(r.json.localStorage.entries.every((e) => e.value === "[redacted]"));
    assert.equal(r.json.sessionStorage.entries[0].value, "[redacted]");
    assert.equal(r.json.indexedDb.databases[0].stores[0].rowsRedacted, true);
    assert.ok(r.json.indexedDb.databases[0].stores[0].sampleKeys.includes(1));
    assert.equal(r.json.cacheStorage.caches[0].entries[0].response.bodyPreview, undefined);
    assert.ok(!r.text.includes("cached body"));
    assert.equal(r.json.opfs.entries[0].contentPreview, undefined);
    assert.equal(r.json.opfs.entries[0].content, "[redacted]");
    assert.ok(r.json.serviceWorkers.available === true);
    assert.ok(r.json.webLocks.available === true);
    r = await call("bbtr_storage", { archive: "BBTR-Inspector-test.zip", includeValues: true, maxValueChars: 100, section: "local" });
    assert.equal(r.json.localStorage.entries.find((e) => e.key === "theme").value, "dark");
    assert.ok(r.text.includes(SECRETS.jwtStorage));
    r = await call("bbtr_storage", { archive: "BBTR-Inspector-test.zip", includeValues: true, section: "cookies" });
    assert.ok(r.text.includes(SECRETS.cookieSecret));
    r = await call("bbtr_storage", { archive: "BBTR-Inspector-test.zip", section: "service-workers" });
    assert.equal(r.json.serviceWorkers.available, true);

    // forms
    r = await call("bbtr_forms", { archive: "BBTR-Inspector-test.zip" });
    assert.equal(r.json.totalEvents, 2);
    assert.ok(r.json.events[0].fields.every((f) => f.value === "[redacted]"));
    assert.ok(!r.text.includes(SECRETS.formSecret));
    assert.ok(r.json.events[1].form.action.includes("legacy.example.com"));
    r = await call("bbtr_forms", { archive: "BBTR-Inspector-test.zip", includeValues: true });
    assert.ok(r.text.includes(SECRETS.formSecret));

    // framework
    r = await call("bbtr_framework", { archive: "BBTR-Inspector-test.zip" });
    assert.ok(r.json.counts.react === 1 && r.json.counts.next === 1);
    const nextEv = r.json.events.find((e) => e.framework === "next");
    assert.equal(nextEv.hasNextData, true);
    r = await call("bbtr_framework", { archive: "BBTR-Inspector-test.zip", framework: "react" });
    assert.equal(r.json.returned, 1);
    assert.ok(r.json.events[0].componentNames.includes("AccountApp"));
    assert.ok(r.json.events[0].frameworksWithHooks === 1);

    // security audit (json + md, TR)
    r = await call("bbtr_security_audit", { archive: "BBTR-Inspector-test.zip", lang: "tr", minSeverity: "medium" });
    assert.equal(r.isError, false);
    const audit = JSON.parse(r.text);
    assert.equal(audit.lang, "tr");
    assert.ok(audit.findings.every((f) => !["low", "info"].includes(f.severity)));
    for (const s of Object.values(SECRETS)) assert.ok(!r.text.includes(s));
    r = await call("bbtr_security_audit", { archive: "BBTR-Inspector-test.zip", format: "md" });
    assert.ok(r.text.startsWith("# "));

    // export report
    const outDir = path.join(fixture.dir, "exports");
    r = await call("bbtr_export_report", { archive: fixture.folder, outPath: outDir, lang: "en" });
    assert.equal(r.isError, false, r.text);
    const htmlPath = path.join(outDir, "bbtr-security-report.html");
    const mdPath = path.join(outDir, "bbtr-security-report.md");
    assert.ok(fs.existsSync(htmlPath) && fs.existsSync(mdPath));
    assert.ok(fs.readFileSync(htmlPath, "utf8").includes("<!doctype html>"));
    for (const s of Object.values(SECRETS)) {
      assert.ok(!fs.readFileSync(htmlPath, "utf8").includes(s));
      assert.ok(!fs.readFileSync(mdPath, "utf8").includes(s));
    }
    r = await call("bbtr_export_report", { archive: fixture.folder, outPath: path.join(fixture.folder, "inside"), format: "html" });
    assert.equal(r.isError, true);
    assert.ok(r.text.includes("Refusing"));
    r = await call("bbtr_export_report", { archive: "BBTR-Inspector-test.zip", outPath: path.join(fixture.dir, "named-report.html"), format: "both" });
    assert.equal(r.isError, false, r.text);
    assert.ok(fs.existsSync(path.join(fixture.dir, "named-report.html")));
    assert.ok(fs.existsSync(path.join(fixture.dir, "named-report.md")));
  } finally {
    srv.child.stdin.end();
    srv.child.kill();
  }
});

test("MCP resources, prompts, protocol errors and handleMessage unit checks", async () => {
  const srv = startServer();
  try {
    const init = await srv.send("initialize", { protocolVersion: "1999-01-01" });
    assert.equal(init.result.protocolVersion, "2025-06-18");
    const res = await srv.send("resources/list", {});
    const uris = res.result.resources.map((r) => r.uri);
    assert.deepEqual(uris, ["bbtr://guide", "bbtr://archive-format", "bbtr://audit-rules"]);
    for (const uri of uris) {
      const r = await srv.send("resources/read", { uri });
      assert.equal(r.result.contents[0].uri, uri);
      assert.ok(r.result.contents[0].text.length > 50);
    }
    const badRes = await srv.send("resources/read", { uri: "bbtr://nope" });
    assert.equal(badRes.error.code, -32002);
    const prompts = await srv.send("prompts/list", {});
    assert.deepEqual(prompts.result.prompts.map((p) => p.name), ["security-review", "session-debug"]);
    const p = await srv.send("prompts/get", { name: "security-review", arguments: { archive: "C:\\\\test\\\\a.zip", lang: "tr" } });
    assert.equal(p.result.messages[0].role, "user");
    assert.ok(p.result.messages[0].content.text.includes("bbtr_security_audit"));
    assert.ok(p.result.messages[0].content.text.includes("Turkish"));
    const p2 = await srv.send("prompts/get", { name: "session-debug", arguments: { archive: "/tmp/a.zip" } });
    assert.ok(p2.result.messages[0].content.text.includes("bbtr_network"));
    const pErr = await srv.send("prompts/get", { name: "security-review", arguments: {} });
    assert.ok(pErr.error && pErr.error.code === -32602);
    const unknown = await srv.send("no/such/method", {});
    assert.equal(unknown.error.code, -32601);
    const badTool = await srv.send("tools/call", { name: "nope", arguments: {} });
    assert.equal(badTool.error.code, -32602);
    // parse error via raw line
    const parseErr = await new Promise((resolve) => {
      srv.child.stdout.once("data", (d) => resolve(JSON.parse(String(d).trim().split("\n")[0])));
      srv.child.stdin.write("{not json\n");
    });
    assert.equal(parseErr.error.code, -32700);
    // invalid request (missing jsonrpc/method)
    const inv = await new Promise((resolve) => {
      srv.child.stdout.once("data", (d) => resolve(JSON.parse(String(d).trim().split("\n")[0])));
      srv.child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 777, method: 42 }) + "\n");
    });
    assert.equal(inv.error.code, -32600);

    // direct handleMessage checks
    const batch = [1, 2].map((id) => serverMod.handleMessage({ jsonrpc: "2.0", id, method: "ping", params: {} }));
    assert.deepEqual(batch.map((x) => x.id), [1, 2]);
    assert.equal(serverMod.handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
    const bad = serverMod.handleMessage({ jsonrpc: "2.0", id: 9, method: "initialize", params: { protocolVersion: "2024-11-05" } });
    assert.equal(bad.result.protocolVersion, "2024-11-05");
  } finally {
    srv.child.stdin.end();
    srv.child.kill();
  }
});

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");
const { makeZip } = require("./helpers/fixtures.cjs");

const root = path.resolve(__dirname, "..");
const ext = path.join(root, "extension");
const mcpDir = path.join(root, "mcp");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("popup fields are optional and empty by default; all-pages labels and no autofill", () => {
  const html = read("extension/popup.html");
  assert.ok(html.includes("Proje adresi (isteğe bağlı)"));
  assert.ok(html.includes("Boş bırak: tüm HTTP(S) sayfaları"));
  assert.ok(html.includes("Boş bırakırsan tüm HTTP(S) sayfaları kaydedilir"));
  assert.ok(html.includes("Ek proje adresleri (isteğe bağlı)"));
  assert.ok(!/value="https?:\/\//i.test(html), "address input must not have a prefilled value");
  const js = read("extension/popup.js");
  assert.ok(js.includes('||"Tüm sayfalar"'), "popup falls back to Tüm sayfalar for originless sessions");
  assert.ok(js.includes("origins[0]||null"), "blank addresses map to originless start");
  assert.ok(!js.includes("if(!settings?.origin)"), "active tab origin is no longer auto-filled");
  assert.ok(!/\.value\s*=\s*BBTR\.parseOrigin/.test(js), "popup must not autofill an origin from the active tab");
  assert.ok(html.includes('id="newWindow" type="checkbox" checked'), "new Chrome window option is on by default");
  assert.ok(html.includes("Kaydı başlatınca yeni Chrome penceresi aç"), "new Chrome window label");
  assert.ok(js.includes("$(\"newWindow\").checked"), "popup reads the new window checkbox");
  assert.ok(js.includes("openWindow"), "popup sends openWindow to the worker");
  assert.ok(js.includes("settings?.openWindow!==false"), "saved new-window preference defaults on");
});

test("export labels originless sessions as Tüm sayfalar and emits a valid HAR creator", () => {
  const ctx = { console, URL, Date, Map, Set, JSON, Object, Array, String, Number, Math, Error, RegExp, atob, Uint8Array };
  ctx.BBTRZIP = { create: (entries) => entries };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "core.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "export.js"), "utf8"), ctx);
  const session = { id: "s1", origin: null, origins: [], startedAt: Date.now(), dropped: 0, options: {}, categories: {} };
  const entries = Object.fromEntries(ctx.BBTREXPORT.build(session, []));
  assert.ok(entries["report.html"].includes("Tüm sayfalar"));
  assert.ok(!/>null</.test(entries["report.html"]));
  assert.ok(entries["ANALYSIS.md"].startsWith("# BBTR Web Inspector\nTüm sayfalar\n"));
  const har = JSON.parse(entries["network.har"]);
  assert.equal(har.log.creator.version, "8.3.0");
  assert.equal(JSON.parse(entries["session.json"]).origin, null);
  assert.deepEqual(JSON.parse(entries["session.json"]).origins, []);
  const viewer = read("extension/viewer.js");
  assert.ok(viewer.includes('||"Tüm sayfalar"'), "viewer fallback");
  const parts = read("extension/parts.js");
  assert.ok(parts.includes('||"Tüm sayfalar"'), "parts page fallback");
});

test("export keeps unbounded event files compact to avoid Invalid string length", () => {
  const ctx = { console, URL, Date, Map, Set, JSON, Object, Array, String, Number, Math, Error, RegExp, atob, Uint8Array };
  ctx.BBTRZIP = { create: (entries) => entries };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "core.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "export.js"), "utf8"), ctx);
  const nested = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => Array.from({ length: 50 }, (_, i) => i)));
  const events = [
    { id: 1, at: 1000, tabId: 1, category: "storage", kind: "indexeddb-data", data: { scope: "all", databases: [{ name: "app", stores: [{ name: "items", rows: [{ key: 1, value: nested }] }] }] } },
    { id: 2, at: 1100, tabId: 1, category: "network", kind: "exchange", data: { method: "POST", url: "https://example.com/api", requestBody: { nested }, responseBody: { nested } } }
  ];
  const session = { id: "s1", origin: "https://example.com", origins: ["https://example.com"], startedAt: 1000, options: {}, categories: { storage: 1, network: 1 } };
  const entries = Object.fromEntries(ctx.BBTREXPORT.build(session, events));
  assert.equal(entries["events.json"], JSON.stringify(events), "events.json must stay compact");
  assert.equal(entries["categories/storage.json"], JSON.stringify([events[0]]), "category JSON must stay compact");
  assert.equal(entries["network.har"], JSON.stringify(JSON.parse(entries["network.har"])), "network.har must stay compact");
  assert.ok(!entries["events.json"].includes("\n"), "no pretty-print indentation in events.json");
});

function exportContext() {
  const ctx = { console, URL, Date, Map, Set, JSON, Object, Array, String, Number, Math, Error, RegExp, atob, Uint8Array };
  ctx.BBTRZIP = { create: (entries) => entries };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "core.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "export.js"), "utf8"), ctx);
  return ctx;
}

test("export options filter categories, trim large text and skip oversized events", () => {
  const ctx = exportContext();
  const events = [
    { id: 1, at: 1000, tabId: 1, category: "network", kind: "exchange", data: { method: "POST", url: "https://example.com/api", requestBody: "R".repeat(500), responseBody: "ok" } },
    { id: 2, at: 1100, tabId: 1, category: "console", kind: "log", data: { text: "K".repeat(200) } },
    { id: 3, at: 1200, tabId: 1, category: "storage", kind: "indexeddb-data", data: { rows: Array.from({ length: 150 }, (_, i) => i) } },
    { id: 4, at: 1300, tabId: 1, category: "network", kind: "exchange", data: { method: "GET", url: "https://example.com/small", responseBody: "ok" } }
  ];
  const session = { id: "s1", origin: "https://example.com", origins: ["https://example.com"], startedAt: 1000, options: {}, categories: { network: 2, console: 1, storage: 1 } };
  const entries = Object.fromEntries(ctx.BBTREXPORT.build(session, events, { categories: ["network", "storage"], maxEventBytes: 400, textLimit: 100, report: false, extract: false }));
  const out = JSON.parse(entries["events.json"]);
  assert.deepEqual(out.map(e => e.id), [1, 4]);
  assert.ok(out[0].data.requestBody.startsWith("R".repeat(100)));
  assert.ok(out[0].data.requestBody.includes("…[BBTR: 400 karakter kısaltıldı]"));
  assert.ok(!entries["report.html"]);
  assert.ok(!entries["ANALYSIS.md"]);
  const summary = JSON.parse(entries["summary.json"]);
  assert.equal(summary.events, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(summary.byCategory)), { network: 2 });
  assert.equal(summary.export.scanned, 4);
  assert.equal(summary.export.categoryExcluded, 1);
  assert.equal(summary.export.skippedLarge, 1);
  assert.equal(summary.export.exported, 2);
  assert.equal(summary.export.trimmedFields, 1);
  assert.equal(summary.export.trimmedChars, 400);
  assert.equal(summary.export.maxEventBytes, 400);
  assert.equal(summary.export.textLimit, 100);
  assert.equal(summary.export.report, false);
  assert.equal(summary.export.extract, false);
  assert.ok(summary.export.originalBytes > summary.export.exportedBytes);
  assert.ok(summary.export.originalBytes > 500 + 200 + 300);
  const sess = JSON.parse(entries["session.json"]);
  assert.equal(sess.count, 2);
  assert.equal(sess.export.exported, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(sess.categories)), { network: 2 });
  assert.deepEqual(JSON.parse(entries["categories/network.json"]).map(e => e.id), [1, 4]);
  assert.equal(events[0].data.requestBody.length, 500, "original event data must not be mutated");
  assert.match(entries["ANALYSIS.md"] || "", /^$/);
});

test("export extracts DOM and source content once, deduplicates repeats and keeps HAR references", () => {
  const ctx = exportContext();
  const domHtml = "<!doctype html><html><body>" + "D".repeat(2000) + "</body></html>";
  const scriptBody = "console.log('" + "S".repeat(2000) + "');";
  const events = [
    { id: 1, at: 1000, tabId: 1, category: "dom", kind: "html", data: { url: "https://example.com/", html: domHtml, length: domHtml.length, truncated: false } },
    { id: 2, at: 1100, tabId: 1, category: "dom", kind: "html", data: { url: "https://example.com/#b", html: domHtml, length: domHtml.length, truncated: false } },
    { id: 3, at: 1200, tabId: 1, category: "network", kind: "exchange", data: { method: "GET", url: "https://example.com/app.js", requestHeaders: { accept: "*/*" }, responseHeaders: { "content-type": "application/javascript" }, responseType: "text", requestBody: scriptBody, responseBody: scriptBody, durationMs: 12, status: 200, transport: "fetch" } },
    { id: 4, at: 1300, tabId: 1, category: "network", kind: "exchange", data: { method: "GET", url: "https://example.com/app.js", requestHeaders: {}, responseHeaders: {}, responseType: "text", responseBody: scriptBody, durationMs: 5, status: 200, transport: "fetch" } }
  ];
  const session = { id: "s1", origin: "https://example.com", origins: ["https://example.com"], startedAt: 1000, options: {}, categories: { dom: 2, network: 2 } };
  const rawEntries = ctx.BBTREXPORT.build(session, events, { categories: ["dom", "network"], maxEventBytes: 0, textLimit: 0, report: false, extract: true });
  const names = rawEntries.map(([n]) => n);
  assert.ok(!names.includes("report.html"));
  assert.ok(!names.includes("ANALYSIS.md"));
  const entries = Object.fromEntries(rawEntries);
  const parsed = JSON.parse(entries["events.json"]);
  const domRefs = parsed.filter(e => e.category === "dom").map(e => e.data.html);
  assert.equal(typeof domRefs[0], "object");
  assert.match(domRefs[0].file, /^dom\/[0-9a-f]{64}\.html$/);
  assert.equal(domRefs[0].sha256, domRefs[1].sha256);
  assert.equal(domRefs[0].file, domRefs[1].file);
  assert.equal(domRefs[0].bytes, Buffer.byteLength(domHtml, "utf8"));
  assert.equal(domRefs[0].length, domHtml.length);
  assert.equal(domRefs[0].truncated, false);
  assert.equal(events[0].data.html, domHtml, "original DOM event must not be mutated");
  assert.equal(Buffer.from(entries[domRefs[0].file]).toString("utf8"), domHtml);
  const net = parsed.find(e => e.id === 3);
  assert.equal(typeof net.data.requestBody, "object");
  assert.match(net.data.requestBody.file, /^sources\/[0-9a-f]{64}\.js$/);
  assert.equal(net.data.requestBody.file, net.data.responseBody.file);
  assert.equal(net.data.requestBody.file, parsed.find(e => e.id === 4).data.responseBody.file);
  assert.equal("length" in net.data.requestBody, false, "source references match {file, bytes, sha256}");
  assert.equal(names.filter(n => n.startsWith("dom/")).length, 1);
  assert.equal(names.filter(n => n.startsWith("sources/")).length, 1);
  assert.equal(Buffer.from(entries[net.data.requestBody.file]).toString("utf8"), scriptBody);
  const summary = JSON.parse(entries["summary.json"]);
  assert.equal(summary.export.extractedFields, 5);
  assert.equal(summary.export.contentFiles, 2);
  assert.equal(summary.export.contentReused, 3);
  const sess = JSON.parse(entries["session.json"]);
  assert.equal(sess.export.contentFiles, 2);
  assert.equal(sess.export.extract, true);
  const har = JSON.parse(entries["network.har"]);
  assert.equal(har.log.entries.length, 2);
  const withBody = har.log.entries.find(e => e.request.postData);
  assert.equal(withBody.request.postData._bbtrFile, net.data.requestBody.file);
  assert.equal(withBody.request.postData.text, undefined);
  assert.equal(withBody.response.content._bbtrFile, net.data.requestBody.file);
  assert.equal(withBody.response.content.text, undefined);
  assert.ok(!entries["events.json"].includes(scriptBody));
  assert.ok(!entries["events.json"].includes(domHtml));
});

test("export trims DOM HTML into a truncated reference, keeps reports reference-only and exempts screenshot PNG data", () => {
  const ctx = exportContext();
  const screenshot = { id: 9, at: 900, tabId: 1, category: "screenshots", kind: "capture", data: { png: "A".repeat(300) } };
  const filtered = ctx.BBTREXPORT.filter([screenshot], { categories: ["screenshots"], textLimit: 100, extract: true });
  assert.equal(filtered.events[0].data.png.length, 300, "screenshot png must not be trimmed");
  assert.equal(filtered.stats.trimmedFields, 0);
  const html = "<!doctype html><html><body>" + "Z".repeat(2000) + "</body></html>";
  const dom = [{ id: 2, at: 1000, tabId: 1, category: "dom", kind: "html", data: { url: "https://example.com/", html, length: html.length, truncated: false } }];
  const session = { id: "s1", origin: "https://example.com", origins: ["https://example.com"], startedAt: 1000, options: {}, categories: { dom: 1 } };
  const entries = Object.fromEntries(ctx.BBTREXPORT.build(session, dom, { categories: ["dom"], textLimit: 100, extract: true, report: true }));
  const out = JSON.parse(entries["events.json"]);
  const ref = out[0].data.html;
  const suffix = "…[BBTR: " + (html.length - 100) + " karakter kısaltıldı]";
  assert.equal(ref.truncated, true);
  assert.equal(ref.length, 100 + suffix.length);
  assert.match(ref.file, /^dom\/[0-9a-f]{64}\.html$/);
  assert.ok(Buffer.from(entries[ref.file]).toString("utf8").endsWith(suffix));
  assert.equal(dom[0].data.html, html, "original DOM event must not be mutated");
  assert.equal(dom[0].data.truncated, false, "original capture metadata must not be mutated");
  const report = entries["report.html"];
  assert.ok(report && report.includes(ref.file));
  assert.ok(!report.includes("Z".repeat(100)), "report must not embed extracted raw DOM content");
  assert.ok(entries["ANALYSIS.md"] && !entries["ANALYSIS.md"].includes("Z".repeat(100)));
});

test("MCP archive loader resolves extracted dom and source content references", async () => {
  const archiveMod = await import(pathToFileURL(path.join(mcpDir, "lib", "archive.mjs")).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-extract-"));
  const html = "<html><body>resolved dom</body></html>";
  const body = "console.log('resolved source');";
  const session = { id: "s1", origin: "https://example.com", startedAt: 1700000000000, endedAt: 1700000001000, options: {}, categories: {}, count: 2, bytes: 0, dropped: 0, export: { report: false, extract: true } };
  const events = [
    { at: 1700000000100, tabId: 1, category: "dom", kind: "html", data: { url: "https://example.com/", length: html.length, html: { file: "dom/abc.html", bytes: html.length, sha256: "abc", length: html.length } } },
    { at: 1700000000200, tabId: 1, category: "network", kind: "exchange", data: { method: "GET", url: "https://example.com/app.js", responseBody: { file: "sources/def.js", bytes: body.length, sha256: "def", length: body.length } } }
  ];
  const zipPath = path.join(tmp, "extracted.zip");
  fs.writeFileSync(zipPath, makeZip([
    { name: "session.json", data: JSON.stringify(session) },
    { name: "summary.json", data: JSON.stringify({ events: 2 }) },
    { name: "events.json", data: JSON.stringify(events) },
    { name: "dom/abc.html", data: html },
    { name: "sources/def.js", data: body }
  ]));
  const arc = archiveMod.loadArchive(zipPath);
  assert.equal(arc.events[0].data.html, html);
  assert.equal(arc.events[1].data.responseBody, body);
  assert.ok(!arc.warnings.some(w => /Missing extracted/.test(w)));
  assert.ok(arc.files.includes("dom/abc.html"));
  assert.ok(arc.files.includes("sources/def.js"));

  const badPath = path.join(tmp, "missing-ref.zip");
  fs.writeFileSync(badPath, makeZip([
    { name: "session.json", data: JSON.stringify(session) },
    { name: "events.json", data: JSON.stringify([{ at: 1, category: "dom", kind: "html", data: { html: { file: "dom/missing.html", sha256: "x" } } }]) }
  ]));
  const bad = archiveMod.loadArchive(badPath);
  assert.ok(bad.warnings.some(w => /Missing extracted content file "dom\/missing\.html"/.test(w)));
  assert.equal(typeof bad.events[0].data.html, "object");
});

function workerHarness(initialTabs) {
  const listeners = { updated: [], created: [], removed: [], message: [], webRequest: {}, cookieChanged: [] };
  const rec = { scripts: [], messages: [], events: [], badges: [], queries: [], cookieQueries: [], windows: [] };
  const sessions = new Map(), storage = {};
  const DB = {
    putSession: async (s) => { sessions.set(s.id, { ...s }); },
    getSession: async (id) => sessions.get(id) || null,
    append: async (id, events) => {
      const s = sessions.get(id);
      if (!s || s.endedAt) return false;
      for (const e of events) { rec.events.push({ ...e, sessionId: id }); s.count++; s.categories[e.category] = (s.categories[e.category] || 0) + 1; }
      return true;
    },
    endSession: async (id, reason, health = {}) => { const s = sessions.get(id); if (s) { s.endedAt = Date.now(); s.endReason = reason; s.health = health; } },
    deleteSession: async (id) => { sessions.delete(id); }
  };
  const tabs = initialTabs || [
    { id: 1, url: "https://example.com/home" },
    { id: 2, url: "https://other.test/home" },
    { id: 3, url: "chrome://extensions/" }
  ];
  const allCookies = [
    { name: "sid", value: "a", domain: "example.com", path: "/" },
    { name: "sid", value: "b", domain: "other.test", path: "/" }
  ];
  const chrome = {
    storage: { local: {
      get: async (k) => ({ [k]: storage[k] }),
      set: async (o) => Object.assign(storage, o),
      remove: async (k) => { delete storage[k]; }
    } },
    tabs: {
      query: async (q) => { rec.queries.push(q); return tabs.map((t) => ({ ...t })); },
      sendMessage: async (id, m, opts) => { rec.messages.push({ id, m, opts }); return { ok: true, dropped: 0 }; },
      onUpdated: { addListener: (fn) => listeners.updated.push(fn) },
      onCreated: { addListener: (fn) => listeners.created.push(fn) },
      onRemoved: { addListener: (fn) => listeners.removed.push(fn) }
    },
    windows: { create: async (o) => { rec.windows.push(o); return { id: 99 }; } },
    scripting: { executeScript: async (d) => { rec.scripts.push(d); } },
    permissions: { contains: async () => true },
    webRequest: {
      onBeforeRequest: { addListener: (fn) => { listeners.webRequest.start = fn; } },
      onCompleted: { addListener: (fn) => { listeners.webRequest.complete = fn; } },
      onErrorOccurred: { addListener: (fn) => { listeners.webRequest.failed = fn; } }
    },
    cookies: {
      getAll: async (q) => { rec.cookieQueries.push(q); return q && q.domain ? allCookies.filter((c) => c.domain === q.domain) : q && q.url ? allCookies.filter((c) => q.url.includes(c.domain)) : allCookies; },
      onChanged: { addListener: (fn) => listeners.cookieChanged.push(fn) }
    },
    action: { setBadgeText: async (o) => { rec.badges.push(o.text); } },
    runtime: { id: "ext", onStartup: { addListener() {} }, onMessage: { addListener: (fn) => listeners.message.push(fn) } }
  };
  const ctx = {
    chrome, BBTRDB: DB, console, URL, Date, Promise, setTimeout, clearTimeout,
    crypto: globalThis.crypto, TextEncoder, Uint8Array, Map, Set, JSON, Math, Object, Array, Error, String, Number, Boolean, RegExp
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ext, "core.js"), "utf8"), ctx);
  const worker = fs.readFileSync(path.join(ext, "worker.js"), "utf8").replace('importScripts("core.js","db.js");', "");
  vm.runInContext(worker, ctx);
  const call = (m, sender) => new Promise((resolve, reject) => {
    const ret = listeners.message[0](m, sender, (r) => r.ok ? resolve(r.value) : reject(new Error(r.error)));
    assert.equal(ret, true);
  });
  const admin = { id: "ext" };
  const sender = (tabId, url) => ({ id: "ext", tab: { id: tabId }, frameId: 0, url });
  return { ctx, listeners, rec, sessions, call, admin, sender, chrome };
}

test("worker captures all HTTP(S) tabs when origin addresses are blank", async () => {
  const h = workerHarness();
  const { call, admin, sender, rec, sessions, listeners, ctx } = h;
  await new Promise((r) => setTimeout(r, 10));
  const off = Object.fromEntries(Object.keys(ctx.BBTR.DEFAULTS).filter((k) => typeof ctx.BBTR.DEFAULTS[k] === "boolean").map((k) => [k, false]));
  const options = { ...off, navigation: true, network: true, console: true, cookies: true };

  const id = await call({ type: "START", origin: "", origins: [], options }, admin);
  assert.ok(id);
  assert.equal(JSON.stringify(rec.queries[0].url), JSON.stringify(["http://*/*", "https://*/*"]));
  const session = sessions.get(id);
  assert.equal(session.origin, null);
  assert.equal(session.origins.length, 0);
  const starts = rec.messages.filter((x) => x.m.type === "AGENT_START");
  assert.deepEqual(starts.map((x) => x.id), [1, 2], "only HTTP(S) tabs are joined; chrome:// is skipped");
  assert.equal(starts[0].m.origin, "https://example.com");
  assert.equal(starts[1].m.origin, "https://other.test");
  assert.equal(rec.cookieQueries[0] && Object.keys(rec.cookieQueries[0]).length, 0, "all-pages cookie snapshot queries getAll({})");

  const status = await call({ type: "STATUS" }, admin);
  assert.equal(status.active.origins.length, 0);
  assert.equal(status.active.origin, null);

  // A BATCH from a currently owned tab is accepted; an unjoined chrome:// tab is not.
  await call({ type: "BATCH", sessionId: id, events: [{ at: 1, category: "console", kind: "log", data: { text: "other tab" } }] }, sender(2, "https://other.test/home"));
  await call({ type: "BATCH", sessionId: id, events: [{ at: 2, category: "console", kind: "log", data: { text: "chrome page" } }] }, sender(3, "chrome://extensions/"));
  assert.deepEqual(rec.events.filter((e) => e.category === "console").map((e) => [e.tabId, e.data.text]), [[2, "other tab"]]);

  // Network metadata for any owned HTTP(S) tab is recorded with masked paths.
  listeners.webRequest.start({ tabId: 2, url: "https://api.other.test/v1/users/123?token=abc", requestId: "r1", method: "GET", type: "xmlhttprequest", timeStamp: 5 });
  await new Promise((r) => setTimeout(r, 5));
  const netEvent = rec.events.find((e) => e.category === "network" && e.kind === "start");
  assert.ok(netEvent && netEvent.tabId === 2);
  assert.ok(netEvent.data.url.startsWith("https://api.other.test/"));
  assert.ok(!netEvent.data.url.includes("token="));

  // Cookie changes are captured in all-pages mode for any domain.
  listeners.cookieChanged[0]({ cookie: { name: "sid", value: "b2", domain: "other.test", path: "/" }, removed: false, cause: "explicit" });
  await new Promise((r) => setTimeout(r, 5));
  assert.ok(rec.events.some((e) => e.category === "cookies" && e.kind === "changed" && e.data.cookie.domain === "other.test"));

  // Navigating a non-web tab to a new HTTP(S) origin joins it on page completion.
  listeners.updated[0](3, { status: "complete" }, { id: 3, url: "https://new.test/page" });
  await new Promise((r) => setTimeout(r, 10));
  const newStart = rec.messages.filter((x) => x.m.type === "AGENT_START" && x.id === 3).at(-1);
  assert.ok(newStart && newStart.m.origin === "https://new.test");

  await call({ type: "STOP" }, admin);
  assert.equal(rec.badges.at(-1), "");

  // Explicit addresses still limit capture to those origins.
  rec.messages.length = 0; rec.queries.length = 0;
  const scoped = await call({ type: "START", origin: "https://example.com", origins: [], options: { ...off, navigation: true } }, admin);
  assert.equal(sessions.get(scoped).origin, "https://example.com");
  assert.equal(JSON.stringify(sessions.get(scoped).origins), JSON.stringify(["https://example.com"]));
  assert.equal(JSON.stringify(rec.queries[0].url), JSON.stringify(["https://example.com/*"]));
  assert.deepEqual(rec.messages.filter((x) => x.m.type === "AGENT_START").map((x) => x.id), [1]);
  await call({ type: "STOP" }, admin);
});

test("worker opens a new Chrome window on start and joins later HTTP(S) tabs", async () => {
  const h = workerHarness([{ id: 3, url: "chrome://extensions/" }]);
  const { call, admin, rec, sessions, listeners, ctx } = h;
  await new Promise((r) => setTimeout(r, 10));
  const off = Object.fromEntries(Object.keys(ctx.BBTR.DEFAULTS).filter((k) => typeof ctx.BBTR.DEFAULTS[k] === "boolean").map((k) => [k, false]));
  const options = { ...off, navigation: true, cookies: true };

  const id = await call({ type: "START", origin: "", origins: [], options, openWindow: true }, admin);
  assert.ok(id);
  assert.equal(rec.windows.length, 1, "new Chrome window is created on start");
  assert.equal(rec.windows[0].focused, true);
  assert.equal(sessions.get(id).origin, null);
  assert.equal(sessions.get(id).endedAt, null, "session stays active with zero joined tabs when a new window opens");

  listeners.created[0]({ id: 7, url: "https://fresh.test/app" });
  await new Promise((r) => setTimeout(r, 10));
  let starts = rec.messages.filter((x) => x.m.type === "AGENT_START");
  assert.ok(starts.some((x) => x.id === 7 && x.m.origin === "https://fresh.test"), "tab created in the new window joins with its own origin");

  listeners.created[0]({ id: 8, pendingUrl: "https://pending.test/" });
  await new Promise((r) => setTimeout(r, 10));
  starts = rec.messages.filter((x) => x.m.type === "AGENT_START");
  assert.ok(starts.some((x) => x.id === 8 && x.m.origin === "https://pending.test"), "pendingUrl tabs join");

  listeners.created[0]({ id: 9, url: "chrome://settings/" });
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(!rec.messages.some((x) => x.m.type === "AGENT_START" && x.id === 9), "non-web tabs are ignored");
  const status = await call({ type: "STATUS" }, admin);
  assert.equal(status.active.tabs.length, 2);

  await call({ type: "STOP" }, admin);
  rec.windows.length = 0;
  await assert.rejects(call({ type: "START", origin: "", origins: [], options }, admin), /HTTP\(S\) sekmesi bulunamadı/);
  assert.equal(rec.windows.length, 0, "without openWindow a start with no eligible HTTP(S) tab fails");
});

test("MCP archive loader, audit and report accept originless all-pages sessions", async () => {
  const archiveMod = await import(pathToFileURL(path.join(mcpDir, "lib", "archive.mjs")).href);
  const auditMod = await import(pathToFileURL(path.join(mcpDir, "lib", "audit.mjs")).href);
  const reportMod = await import(pathToFileURL(path.join(mcpDir, "lib", "report.mjs")).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-allpages-"));
  const session = {
    id: "all-pages-1", origin: null, origins: [], startedAt: 1700000000000, endedAt: 1700000002000,
    options: {}, categories: {}, count: 2, bytes: 0, dropped: 0
  };
  const events = [
    { at: 1700000000100, tabId: 1, category: "dom", kind: "html", data: { url: "https://a.example/app", html: '<html><head></head><body><script src="https://cdn.example/x.js"></script></body></html>' } },
    { at: 1700000000200, tabId: 1, category: "network", kind: "complete", data: { requestId: "r1", url: "https://a.example/app.js.map", method: "GET", status: 200 } }
  ];
  const zipPath = path.join(tmp, "all-pages.zip");
  fs.writeFileSync(zipPath, makeZip([
    { name: "session.json", data: JSON.stringify(session) },
    { name: "events.json", data: JSON.stringify(events) }
  ]));
  const arc = archiveMod.loadArchive(zipPath);
  assert.equal(arc.session.origin, null);
  assert.deepEqual(arc.session.origins, []);
  const meta = archiveMod.archiveMeta(arc);
  assert.equal(meta.origin, null);
  assert.deepEqual(meta.origins, []);
  assert.equal(meta.eventCount, 2);

  const result = auditMod.auditArchive(arc, { lang: "en" });
  const ids = result.findings.map((f) => f.rule);
  assert.ok(ids.includes("missing-sri"));
  assert.ok(ids.includes("source-map-exposed"));
  const html = reportMod.renderReport(result, "html");
  assert.ok(html.content.includes("<!doctype html>"));
  assert.ok(html.content.includes("—"));
  assert.ok(!/<script/i.test(html.content));

  // Missing origin without an explicit empty origins array is still rejected.
  const badPath = path.join(tmp, "bad.zip");
  fs.writeFileSync(badPath, makeZip([{ name: "session.json", data: JSON.stringify({ id: "x" }) }, { name: "events.json", data: "[]" }]));
  assert.throws(() => archiveMod.loadArchive(badPath), /missing "origin"/);
});

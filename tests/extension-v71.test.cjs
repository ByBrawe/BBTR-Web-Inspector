const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const root = require("node:path").resolve(__dirname, "../extension") + "/";

test("core v8: all options default on, sensitive defaults, manifest, popup label", () => {
  delete globalThis.BBTR;
  require(root + "core.js");
  assert.equal(BBTR.DEFAULTS.extendedStorage, true);
  assert.equal(BBTR.DEFAULTS.htmlSnapshot, true);
  for (const k of Object.keys(BBTR.DEFAULTS)) if (typeof BBTR.DEFAULTS[k] === "boolean") assert.equal(BBTR.DEFAULTS[k], true, k);
  assert.ok(BBTR.SENSITIVE_OPTIONS.includes("extendedStorage"));
  assert.ok(BBTR.SENSITIVE_OPTIONS.includes("htmlSnapshot"));
  assert.equal(BBTR.hasSensitive(BBTR.DEFAULTS), true);
  assert.equal(BBTR.hasSensitive(Object.fromEntries(Object.keys(BBTR.DEFAULTS).filter(k => typeof BBTR.DEFAULTS[k] === "boolean").map(k => [k, false]))), false);
  const m = JSON.parse(fs.readFileSync(root + "manifest.json", "utf8"));
  assert.equal(m.version, "8.2.0");
  assert.ok(m.permissions.includes("downloads"));
  const popup = fs.readFileSync(root + "popup.js", "utf8");
  assert.ok(popup.includes("Cache/OPFS/Service Worker/Web Locks (hassas)"));
  assert.ok(popup.includes("Ham HTML snapshot (hassas)"));
  assert.match(fs.readFileSync(root + "popup.html", "utf8"), /Cache Storage\/OPFS/);
  assert.match(fs.readFileSync(root + "popup.html", "utf8"), /varsayılan olarak açıktır/i);
});

test("schema v7.1: raises limits, metadata, structured-clone value types, row preview keeps key", async () => {
  delete globalThis.BBTRSchemaDumpAny; delete globalThis.BBTRSchemaLimits;
  require(root + "schema.js");
  assert.equal(BBTRSchemaLimits.any.rows, 800);
  assert.equal(BBTRSchemaLimits.any.bytes, 320000);
  assert.equal(BBTRSchemaLimits.stores, 60);
  const values = [
    { id: 1, blob: new Blob(["merhaba"], { type: "text/plain" }), when: new Date("2026-01-02T03:04:05Z"), tags: new Set(["a", "b"]), meta: new Map([["x", 1]]), big: 10n, buf: new Uint8Array([1, 2, 3]) },
    { id: 2, huge: "x".repeat(9000) },
    { id: 3, name: "Can" }
  ];
  const factory = {
    open() {
      const req = {};
      setTimeout(() => {
        req.result = {
          objectStoreNames: ["users"], version: 2,
          transaction() {
            const tx = {};
            tx.objectStore = () => ({
              keyPath: "id", autoIncrement: false, indexNames: ["byName"],
              index: name => ({ name, keyPath: "name", unique: false, multiEntry: true }),
              openCursor() {
                const r = {}; let i = 0;
                const step = () => {
                  if (i >= values.length) { r.result = null; if (r.onsuccess) r.onsuccess(); return; }
                  const row = values[i++];
                  r.result = { key: row.id, value: row, continue: () => setTimeout(step, 1) };
                  if (r.onsuccess) r.onsuccess();
                };
                setTimeout(step, 1); return r;
              }
            });
            setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 80);
            return tx;
          },
          close() {}
        };
        if (req.onsuccess) req.onsuccess();
      }, 1);
      return req;
    }
  };
  const clean = x => x;
  const out = await BBTRSchemaDumpAny(factory, { name: "app", version: 2 }, clean, 400, 160000, 5000, 3000);
  assert.ok(out);
  assert.equal(out.name, "app");
  assert.equal(out.stats.stores, 1);
  assert.equal(out.stats.rows, 3);
  assert.equal(out.truncated, true);
  const store = out.stores[0];
  assert.equal(store.keyPath, "id");
  assert.equal(store.autoIncrement, false);
  assert.deepEqual(store.indexes, [{ name: "byName", keyPath: "name", unique: false, multiEntry: true }]);
  const r0 = store.rows[0].value;
  assert.equal(r0.blob.__type, "Blob");
  assert.equal(r0.blob.size, 7);
  assert.equal(r0.when.__type, "Date");
  assert.equal(r0.when.iso, "2026-01-02T03:04:05.000Z");
  assert.deepEqual(r0.tags, { __type: "Set", values: ["a", "b"] });
  assert.deepEqual(r0.meta, { __type: "Map", entries: [["x", 1]] });
  assert.deepEqual(r0.big, { __type: "BigInt", value: "10" });
  assert.equal(r0.buf.__type, "Uint8Array");
  assert.equal(r0.buf.bytes, 3);
  const r1 = store.rows[1];
  assert.equal(r1.key, 2);
  assert.equal(r1.clipped, true);
  assert.match(r1.preview, /huge/);
  assert.ok(r1.preview.length <= 5000);
  assert.equal(store.rows[2].value.name, "Can");
});

function contentHarness() {
  const batches = [];
  const ctx = {};
  const listeners = {};
  const win = {
    addEventListener(t, fn) { (listeners["w:" + t] ||= []).push(fn); },
    removeEventListener() {},
    dispatchEvent() { return true; },
    localStorage: { length: 0, key() { return null; }, getItem() { return null; } },
    sessionStorage: { length: 0, key() { return null; }, getItem() { return null; } }
  };
  const doc = {
    documentElement: { outerHTML: "<html><body><input name='q' value='x'></body></html>" }, title: "Test Sayfa",
    referrer: "https://ref.example/x", readyState: "complete", images: [],
    visibilityState: "visible", hidden: false,
    addEventListener(t, fn) { (listeners["d:" + t] ||= []).push(fn); },
    removeEventListener() {}, querySelectorAll() { return []; }
  };
  const cacheData = {
    "app-v1": [{
      req: { url: "https://example.com/app.js", method: "GET", headers: new Headers({ accept: "*/*" }) },
      res: {
        status: 200, statusText: "OK", type: "basic", redirected: false,
        headers: new Headers({ "content-type": "application/javascript" }),
        clone() { return this; }, text: async () => "console.log('ok')"
      }
    }]
  };
  const cachesObj = {
    async keys() { return Object.keys(cacheData); },
    async open(name) {
      return {
        async keys() { return (cacheData[name] || []).map(e => e.req); },
        async match(req) { return (cacheData[name] || []).find(e => e.req.url === req.url)?.res || null; }
      };
    }
  };
  const textFile = { size: 13, type: "text/plain", lastModified: 1, slice: (a, b) => ({ text: async () => "merhaba dünya".slice(a, b) }) };
  const opfsRoot = {
    async *entries() {
      yield ["notes.txt", { kind: "file", getFile: async () => textFile }];
      yield ["sub", { kind: "directory", async *entries() { yield ["data.json", { kind: "file", getFile: async () => ({ size: 7, type: "application/json", lastModified: 2, slice: () => ({ text: async () => '{"a":1}' }) }) }]; } }];
    }
  };
  const locksResult = { held: [{ name: "db-lock", mode: "exclusive", clientId: "c1" }], pending: [] };
  const nav = {
    userAgent: "test", language: "tr", languages: ["tr"], platform: "test", hardwareConcurrency: 4, deviceMemory: 8, onLine: true, maxTouchPoints: 0, cookieEnabled: true,
    storage: { estimate: async () => ({ usage: 100, quota: 1000, usageDetails: { indexedDB: 50 } }), persisted: async () => true, getDirectory: async () => opfsRoot },
    serviceWorker: {
      getRegistrations: async () => [{ scope: "https://example.com/", updateViaCache: "imports", active: { scriptURL: "https://example.com/sw.js", state: "activated" }, waiting: null, installing: null }],
      controller: { scriptURL: "https://example.com/sw.js", state: "activated" }
    },
    locks: { query: async () => locksResult }
  };
  const idbValues = [{ key: "u1", value: { name: "Ali", blob: new Blob(["hi"], { type: "text/plain" }), when: new Date("2026-01-01T00:00:00Z"), tags: new Set(["a"]), big: 10n } }];
  const indexedDBObj = {
    async databases() { return [{ name: "app", version: 1 }]; },
    open() {
      const req = {};
      setTimeout(() => {
        req.result = {
          version: 1, objectStoreNames: ["users"],
          transaction() {
            const tx = {};
            tx.objectStore = () => ({
              keyPath: "id", autoIncrement: false, indexNames: [],
              openCursor() {
                const r = {}; let i = 0;
                const step = () => { if (i >= idbValues.length) { r.result = null; if (r.onsuccess) r.onsuccess(); return; } const row = idbValues[i++]; r.result = { key: row.key, value: row.value, continue: () => setTimeout(step, 1) }; if (r.onsuccess) r.onsuccess(); };
                setTimeout(step, 1); return r;
              }
            });
            setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 60);
            return tx;
          },
          close() {}
        };
        if (req.onsuccess) req.onsuccess();
      }, 1);
      return req;
    }
  };
  Object.assign(ctx, {
    window: win, document: doc, location: { href: "https://example.com/app", origin: "https://example.com" },
    navigator: nav, caches: cachesObj, indexedDB: indexedDBObj,
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, screen: { width: 1920, height: 1080 },
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    performance: { now: () => 0, getEntriesByType: () => [] },
    MutationObserver: class { observe() {} disconnect() {} },
    getComputedStyle: () => ({}), scrollX: 0, scrollY: 0,
    URL, Headers, Blob, Promise, JSON, Map, Set, WeakMap, WeakSet, Uint8Array, ArrayBuffer, Intl, Date, Math, Error,
    setTimeout, clearTimeout, setInterval, clearInterval, console,
    chrome: {
      runtime: {
        id: "ext",
        onMessage: { addListener(fn) { listeners.message = fn; } },
        sendMessage: async msg => { if (msg.type === "BATCH") batches.push(msg.events); return { ok: true, value: true }; }
      }
    }
  });
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "core.js", "utf8"), ctx);
  vm.runInContext(fs.readFileSync(root + "schema.js", "utf8"), ctx);
  ctx.__listeners = listeners;
  vm.runInContext(fs.readFileSync(root + "observe.js", "utf8"), ctx);
  ctx.BBTRObserve = { observe() {}, delta() { return []; } };
  vm.runInContext(fs.readFileSync(root + "content.js", "utf8"), ctx);
  function send(m) {
    return new Promise((resolve, reject) => {
      const ret = listeners.message(m, { id: "ext" }, r => r.ok ? resolve(r.value) : reject(new Error(r.error)));
      assert.equal(ret, true);
    });
  }
  return { ctx, batches, cacheData, locksResult, send, listeners, doc };
}

test("content v7.1: indexedDb + extendedStorage capture, value types, delta events, inventory dedupe", async () => {
  const h = contentHarness();
  const options = {
    network: false, navigation: false, dom: false, scripts: false, performance: false, errors: false,
    storage: false, appState: false, console: false, styles: false, images: false, animations: false,
    screenshots: false, storageValues: false, cookies: false, httpBodies: false, formValues: false,
    frameworkState: false, indexedDb: true, extendedStorage: true
  };
  await h.send({ type: "AGENT_START", sessionId: "s1", origin: "https://example.com", options });
  await new Promise(r => setTimeout(r, 300));
  h.cacheData["app-v2"] = [{
    req: { url: "https://example.com/v2.json", method: "GET", headers: new Headers() },
    res: { status: 200, statusText: "OK", type: "basic", redirected: false, headers: new Headers({ "content-type": "application/json" }), clone() { return this; }, text: async () => '{"v":2}' }
  }];
  h.locksResult.held = [];
  await h.send({ type: "AGENT_STOP", sessionId: "s1" });
  const events = h.batches.flat();
  const inventories = events.filter(e => e.category === "storage" && e.kind === "inventory");
  assert.ok(inventories.length >= 2, "initial + delta inventory");
  const first = inventories[0].data;
  assert.ok(first.indexedDbData, "initial inventory carries full IndexedDB dump (indexedDb-only option runs takeStorage)");
  const row = first.indexedDbData[0].stores[0].rows[0];
  assert.equal(row.key, "u1");
  assert.equal(row.value.blob.__type, "Blob");
  assert.equal(row.value.when.__type, "Date");
  assert.equal(row.value.tags.__type, "Set");
  assert.equal(row.value.big.__type, "BigInt");
  assert.equal(first.indexedDbData[0].stats.rows, 1);
  assert.ok(first.extended, "initial inventory carries extended storage");
  assert.equal(first.extended.cacheStorage.caches[0].name, "app-v1");
  assert.equal(first.extended.cacheStorage.caches[0].entries[0].response.body, "console.log('ok')");
  assert.ok(first.extended.opfs.entries.some(e => e.path === "notes.txt" && e.content === "merhaba dünya"));
  assert.ok(first.extended.opfs.entries.some(e => e.path === "sub/data.json" && e.content === '{"a":1}'));
  assert.equal(first.extended.serviceWorkers.registrations[0].active.scriptURL, "https://example.com/sw.js");
  assert.equal(first.extended.webLocks.held[0].name, "db-lock");
  assert.equal(first.storageApi.estimate.usage, 100);
  assert.equal(first.storageApi.persisted, true);
  // Later inventory must not duplicate heavy dumps.
  const later = inventories.at(-1).data;
  assert.equal(later.indexedDbData, undefined);
  assert.equal(later.extended, undefined);
  assert.ok(later.indexedDbSummary);
  assert.ok(later.extendedSummary.includes("cacheStorage"));
  // Delta events only include changed subsystems.
  const cacheEv = events.filter(e => e.category === "storage" && e.kind === "cache-storage");
  assert.ok(cacheEv.length >= 1);
  assert.ok(cacheEv.at(-1).data.caches.some(c => c.name === "app-v2"));
  assert.ok(cacheEv.at(-1).data.caches.some(c => c.name === "app-v1"), "delta is a full cache-storage subsystem snapshot");
  const lockEv = events.filter(e => e.category === "storage" && e.kind === "web-locks");
  assert.ok(lockEv.length >= 1);
  assert.deepEqual(lockEv.at(-1).data.held, []);
  assert.equal(events.filter(e => e.kind === "indexeddb-data").length, 0, "unchanged IndexedDB produces no delta");
});

test("content v7.1: extendedStorage off => no Cache/OPFS capture, no sensitive extended data", async () => {
  const h = contentHarness();
  const options = {
    network: false, navigation: false, dom: false, scripts: false, performance: false, errors: false,
    storage: true, appState: false, console: false, styles: false, images: false, animations: false,
    screenshots: false, storageValues: false, cookies: false, httpBodies: false, formValues: false,
    frameworkState: false, indexedDb: false, extendedStorage: false
  };
  await h.send({ type: "AGENT_START", sessionId: "s2", origin: "https://example.com", options });
  await new Promise(r => setTimeout(r, 120));
  await h.send({ type: "AGENT_STOP", sessionId: "s2" });
  const events = h.batches.flat();
  const inv = events.find(e => e.category === "storage" && e.kind === "inventory");
  assert.ok(inv);
  assert.equal(inv.data.extended, undefined);
  assert.equal(inv.data.indexedDbData, undefined);
  assert.equal(events.filter(e => ["cache-storage", "opfs", "service-workers", "web-locks"].includes(e.kind)).length, 0);
});

test("worker v7.1: extendedStorage gates Cache/OPFS/SW/Locks batches; inventory accepted", async () => {
  delete require.cache[require.resolve(root + "core.js")];
  const listeners = {};
  const rec = { events: [] };
  const sessions = new Map(), storage = {};
  const DB = {
    putSession: async s => { sessions.set(s.id, { ...s }); },
    getSession: async id => sessions.get(id) || null,
    append: async (id, events) => { const s = sessions.get(id); if (!s || s.endedAt) return false; for (const e of events) rec.events.push(e); return true; },
    endSession: async (id) => { const s = sessions.get(id); if (s) s.endedAt = Date.now(); },
    deleteSession: async () => {}
  };
  const tabs = [{ id: 1, url: "https://example.com/home" }];
  const chrome = {
    storage: { local: { get: async k => ({ [k]: storage[k] }), set: async o => Object.assign(storage, o), remove: async k => { delete storage[k]; } } },
    tabs: { query: async () => tabs.map(t => ({ ...t })), sendMessage: async () => ({ ok: true }), onUpdated: { addListener() {} }, onRemoved: { addListener() {} } },
    scripting: { executeScript: async () => {} },
    permissions: { contains: async () => true },
    webRequest: { onBeforeRequest: { addListener() {} }, onCompleted: { addListener() {} }, onErrorOccurred: { addListener() {} } },
    action: { setBadgeText: async () => {} },
    runtime: { id: "ext", onStartup: { addListener() {} }, onMessage: { addListener: fn => { listeners.message = fn; } } }
  };
  const ctx = { chrome, BBTRDB: DB, console, URL, Date, Promise, setTimeout, clearTimeout, crypto: globalThis.crypto, JSON };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "core.js", "utf8"), ctx);
  vm.runInContext(fs.readFileSync(root + "worker.js", "utf8").replace('importScripts("core.js","db.js");', ""), ctx);
  const call = (m, sender) => new Promise((resolve, reject) => listeners.message(m, sender, r => r.ok ? resolve(r.value) : reject(new Error(r.error))));
  const admin = { id: "ext" }, agent = { id: "ext", tab: { id: 1 }, frameId: 0, url: "https://example.com/home" };
  await new Promise(r => setTimeout(r, 10));
  const off = Object.fromEntries(Object.keys(ctx.BBTR.DEFAULTS).filter(k => typeof ctx.BBTR.DEFAULTS[k] === "boolean").map(k => [k, false]));
  const opts = { ...off, extendedStorage: true };
  const id = await call({ type: "START", origin: "https://example.com", origins: [], options: opts }, admin);
  await call({ type: "BATCH", sessionId: id, events: [
    { at: 1, category: "storage", kind: "cache-storage", data: { caches: [] } },
    { at: 2, category: "storage", kind: "opfs", data: { entries: [] } },
    { at: 3, category: "storage", kind: "service-workers", data: { registrations: [] } },
    { at: 4, category: "storage", kind: "web-locks", data: { held: [] } },
    { at: 5, category: "storage", kind: "indexeddb-data", data: { databases: [] } },
    { at: 6, category: "storage", kind: "value-change", data: {} },
    { at: 7, category: "storage", kind: "inventory", data: {} }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.kind), ["cache-storage", "opfs", "service-workers", "web-locks", "inventory"]);
  await call({ type: "STOP" }, admin);

  // dom/html gating: htmlSnapshot on accepts dom:html; off rejects it while dom:snapshot still accepted.
  rec.events.length = 0;
  const id2 = await call({ type: "START", origin: "https://example.com", origins: [], options: { ...off, dom: true, htmlSnapshot: true } }, admin);
  await call({ type: "BATCH", sessionId: id2, events: [
    { at: 1, category: "dom", kind: "html", data: { html: "<html></html>" } },
    { at: 2, category: "dom", kind: "snapshot", data: { tree: null } }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.kind), ["html", "snapshot"]);
  await call({ type: "STOP" }, admin);
  rec.events.length = 0;
  const id3 = await call({ type: "START", origin: "https://example.com", origins: [], options: { ...off, dom: true, htmlSnapshot: false } }, admin);
  await call({ type: "BATCH", sessionId: id3, events: [
    { at: 1, category: "dom", kind: "html", data: { html: "<html></html>" } },
    { at: 2, category: "dom", kind: "snapshot", data: { tree: null } }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.kind), ["snapshot"]);
  await call({ type: "STOP" }, admin);
});

test("content v8: all defaults on => raw HTML snapshot on change, rich environment, error message/stack", async () => {
  const h = contentHarness();
  const options = { ...h.ctx.BBTR.DEFAULTS };
  assert.equal(Object.values(options).filter(v => typeof v === "boolean").every(v => v === true), true);
  await h.send({ type: "AGENT_START", sessionId: "s8", origin: "https://example.com", options });
  await new Promise(r => setTimeout(r, 150));
  for (const fn of h.listeners["w:error"] || []) fn({ error: new Error("boom"), message: "boom", filename: "https://example.com/app.js", lineno: 3, colno: 4 });
  for (const fn of h.listeners["w:unhandledrejection"] || []) fn({ reason: new Error("reject-old") });
  h.doc.documentElement.outerHTML = "<html><body><p>yeni icerik</p></body></html>";
  await h.send({ type: "AGENT_STOP", sessionId: "s8" });
  const events = h.batches.flat();
  const htmls = events.filter(e => e.category === "dom" && e.kind === "html");
  assert.ok(htmls.length >= 2, "initial + changed raw HTML snapshots");
  assert.match(htmls[0].data.html, /value='x'/);
  assert.match(htmls.at(-1).data.html, /yeni icerik/);
  assert.equal(typeof htmls.at(-1).data.length, "number");
  assert.equal(htmls.at(-1).data.truncated, false);
  const env = events.find(e => e.category === "navigation" && e.kind === "environment");
  assert.ok(env);
  assert.equal(env.data.title, "Test Sayfa");
  assert.match(env.data.referrer, /ref\.example/);
  assert.equal(env.data.readyState, "complete");
  assert.equal(typeof env.data.timezoneOffset, "number");
  assert.equal(env.data.cookieEnabled, true);
  assert.equal(env.data.webdriver, false);
  const err = events.find(e => e.category === "errors" && e.kind === "window-error");
  assert.ok(err);
  assert.equal(err.data.message, "boom");
  assert.match(err.data.stack, /boom/);
  assert.equal(err.data.line, 3);
  const rej = events.find(e => e.category === "errors" && e.kind === "unhandled-rejection");
  assert.ok(rej);
  assert.equal(rej.data.message, "reject-old");
  assert.match(rej.data.stack, /reject-old/);
});

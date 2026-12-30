const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const root = require("node:path").resolve(__dirname, "../extension") + "/";

function freshCore() {
  delete globalThis.BBTR;
  delete require.cache[require.resolve(root + "core.js")];
  require(root + "core.js");
  return globalThis.BBTR;
}

test("core v8.2: capture modes, defaults, options validation, popup/viewer/version", () => {
  const BBTR = freshCore();
  assert.equal(BBTR.DEFAULTS.captureMode, "klon");
  for (const [k, v] of Object.entries(BBTR.DEFAULTS)) {
    if (k === "captureMode") continue;
    assert.equal(v, true, k);
  }
  assert.deepEqual(BBTR.CAPTURE_MODE_LIST.map(m => m.key), ["hafif", "dengeli", "derin", "klon"]);
  for (const k of ["hafif", "dengeli", "derin", "klon"]) {
    assert.equal(BBTR.captureMode(k), k);
    assert.ok(BBTR.CAPTURE_MODES[k]);
  }
  assert.equal(BBTR.captureMode("yok"), "klon");
  assert.equal(BBTR.captureMode(null), "klon");
  assert.equal(BBTR.mode("yok").idb.stores, 60);
  assert.equal(BBTR.mode("hafif").idb.stores, 15);
  assert.equal(BBTR.mode("dengeli").cache.entryChars, 6000);
  assert.equal(BBTR.mode("derin").opfs.depth, 10);
  assert.equal(BBTR.mode("klon").framework.nextDataMax, 160000);
  assert.equal(BBTR.mode("klon").extTimeoutMs, 10000);
  assert.equal(BBTR.mode("hafif").dom.htmlMax, 150000);
  const o = BBTR.options({ captureMode: "bozuk", network: false, dom: "yes" });
  assert.equal(o.captureMode, "klon");
  assert.equal(o.network, false);
  assert.equal(o.dom, true);
  assert.equal(BBTR.options({ captureMode: "hafif" }).captureMode, "hafif");

  const m = JSON.parse(fs.readFileSync(root + "manifest.json", "utf8"));
  assert.equal(m.version, "8.3.0");
  assert.ok(m.permissions.includes("downloads"));
  assert.ok(fs.readFileSync(root + "export.js", "utf8").includes('version:"8.3.0"'));
  const html = fs.readFileSync(root + "popup.html", "utf8");
  assert.match(html, /id="captureMode"/);
  assert.match(html, /id="modeHint"/);
  const popup = fs.readFileSync(root + "popup.js", "utf8");
  assert.ok(popup.includes("CAPTURE_MODE_LIST"));
  assert.ok(popup.includes("captureMode"));
  const viewer = fs.readFileSync(root + "viewer.js", "utf8");
  assert.ok(viewer.includes("let left=2000;"));
  assert.ok(viewer.includes("n++>2000"));
  const css = fs.readFileSync(root + "popup.css", "utf8");
  assert.ok(css.includes("width:640px"), "popup desktop width widened");
  assert.ok(css.includes("repeat(auto-fit,minmax(250px,1fr))"), "options grid responsive columns");
  assert.ok(css.includes("@media (max-width:400px){body.page{"), "narrow media query scoped to body.page");
  assert.ok(!css.includes("@media (max-width:400px){html,body{"), "media query must not lock popup width");
});

function fakeIdbFactory(values) {
  return {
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
}

test("schema v8.2: klon defaults and custom mode limit profile applied to rows/store/serialize", async () => {
  const BBTR = freshCore();
  delete globalThis.BBTRSchema; delete globalThis.BBTRSchemaDump;
  delete globalThis.BBTRSchemaDumpAny; delete globalThis.BBTRSchemaLimits;
  delete require.cache[require.resolve(root + "schema.js")];
  require(root + "schema.js");
  assert.equal(BBTRSchemaLimits.stores, 60);
  assert.equal(BBTRSchemaLimits.rowChars, 16000);
  assert.equal(BBTRSchemaLimits.timeoutMs, 4000);
  assert.equal(BBTRSchemaLimits.anyTimeoutMs, 5000);
  assert.deepEqual(BBTRSchemaLimits.debug, { rows: 200, bytes: 160000 });
  assert.deepEqual(BBTRSchemaLimits.any, { rows: 800, bytes: 320000 });
  assert.deepEqual(BBTRSchemaLimits.ser, { nodes: 5000, string: 12000, array: 500, keys: 300 });

  const values = [
    { id: 1, huge: "x".repeat(5000), arr: Array.from({ length: 20 }, (_, i) => i) },
    { id: 2, name: "Can" }
  ];
  const clean = x => x;
  // Custom hafif profile: rowChars 4000 + serialize string 4000/array 10.
  const hafif = { ...BBTR.mode("hafif").idb, stores: 1 };
  const out = await BBTRSchemaDumpAny(fakeIdbFactory(values), { name: "app", version: 2 }, clean, undefined, undefined, undefined, undefined, hafif);
  assert.ok(out);
  const row0 = out.stores[0].rows[0];
  assert.equal(row0.clipped, true, "row clipped by hafif rowChars 4000");
  assert.ok(row0.preview.length <= 4000);
  // Klon profile keeps the same row (under 16K) and serializes 20 array items.
  const outK = await BBTRSchemaDumpAny(fakeIdbFactory(values), { name: "app", version: 2 }, clean, undefined, undefined, undefined, undefined, BBTR.mode("klon").idb);
  const k0 = outK.stores[0].rows[0];
  assert.equal(k0.clipped, undefined);
  assert.equal(k0.value.arr.length, 20);
  assert.equal(k0.value.huge.length, 5000);

  // Store slicing follows supplied profile (1 of 3 stores).
  const stores = ["a", "b", "c"];
  const factory = {
    open() {
      const req = {};
      setTimeout(() => {
        req.result = {
          objectStoreNames: stores, version: 1,
          transaction(names) {
            const tx = { names };
            tx.objectStore = name => ({ keyPath: "id", autoIncrement: false, indexNames: [], openCursor() { const r = {}; setTimeout(() => { r.result = null; if (r.onsuccess) r.onsuccess(); }, 1); return r; } });
            setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 40);
            return tx;
          },
          close() {}
        };
        if (req.onsuccess) req.onsuccess();
      }, 1);
      return req;
    }
  };
  const one = await BBTRSchemaDumpAny(factory, { name: "app", version: 1 }, clean, undefined, undefined, undefined, undefined, { ...BBTR.mode("klon").idb, stores: 1 });
  assert.equal(one.stores.length, 1);
  assert.equal(one.stats.storesTotal, 3);
  assert.equal(one.truncated, true);
  // schema() metadata helper respects profile store limit too.
  const meta = await BBTRSchema(factory, { name: "bbtr.debug.app", version: 1 }, clean, { ...BBTR.mode("klon").idb, stores: 1 });
  assert.equal(meta.stores.length, 1);
});

function makeContentHarness(overrides = {}) {
  const batches = [];
  const ctx = {};
  const listeners = {};
  const configs = [];
  const win = {
    addEventListener(t, fn) { (listeners["w:" + t] ||= []).push(fn); },
    removeEventListener() {},
    dispatchEvent(ev) {
      if (ev && ev.type === "bbtr:page-config") { try { configs.push(JSON.parse(ev.detail)); } catch (_) {} }
      return true;
    },
    localStorage: { length: 0, key() { return null; }, getItem() { return null; } },
    sessionStorage: { length: 0, key() { return null; }, getItem() { return null; } }
  };
  const doc = {
    documentElement: { outerHTML: overrides.html || "<html><body><input name='q' value='x'></body></html>" },
    body: overrides.body || null,
    title: "Test Sayfa", referrer: "https://ref.example/x", readyState: "complete", images: [],
    visibilityState: "visible", hidden: false,
    addEventListener(t, fn) { (listeners["d:" + t] ||= []).push(fn); },
    removeEventListener() {}, querySelectorAll() { return []; }
  };
  const cacheData = overrides.cacheData || {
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
  const defaultOpfsRoot = {
    async *entries() {
      yield ["notes.txt", { kind: "file", getFile: async () => textFile }];
    }
  };
  const nav = {
    userAgent: "test", language: "tr", languages: ["tr"], platform: "test", hardwareConcurrency: 4, deviceMemory: 8, onLine: true, maxTouchPoints: 0, cookieEnabled: true,
    storage: {
      estimate: async () => ({ usage: 100, quota: 1000, usageDetails: { indexedDB: 50 } }),
      persisted: async () => true,
      getDirectory: async () => overrides.opfsRoot || defaultOpfsRoot
    },
    serviceWorker: {
      getRegistrations: async () => [{ scope: "https://example.com/", updateViaCache: "imports", active: { scriptURL: "https://example.com/sw.js", state: "activated" }, waiting: null, installing: null }],
      controller: { scriptURL: "https://example.com/sw.js", state: "activated" }
    },
    locks: { query: async () => ({ held: [{ name: "db-lock", mode: "exclusive", clientId: "c1" }], pending: [] }) }
  };
  const indexedDBObj = { async databases() { return []; }, open() { return {}; } };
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
  return { ctx, batches, cacheData, send, listeners, doc, configs };
}

function boolOff(ctx) {
  return Object.fromEntries(Object.keys(ctx.BBTR.DEFAULTS).filter(k => typeof ctx.BBTR.DEFAULTS[k] === "boolean").map(k => [k, false]));
}

function longBody(n) { return "A".repeat(n); }

test("content v8.2 klon: cache 60/500/200/16K/300K limits", async () => {
  const cacheData = {};
  for (let c = 0; c < 61; c++) {
    const entries = [];
    const count = c === 0 ? 201 : (c < 3 ? 200 : 1);
    for (let i = 0; i < count; i++) {
      const url = `https://example.com/c${c}/e${i}.txt`;
      const body = c === 0 && i === 0 ? longBody(30000) : "k";
      entries.push({
        req: { url, method: "GET", headers: new Headers() },
        res: {
          status: 200, statusText: "OK", type: "basic", redirected: false,
          headers: new Headers({ "content-type": "text/plain" }),
          clone() { return this; }, text: async () => body
        }
      });
    }
    cacheData["cache-" + c] = entries;
  }
  const h = makeContentHarness({ cacheData });
  const opts = { ...boolOff(h.ctx), storage: true, extendedStorage: true, captureMode: "klon" };
  await h.send({ type: "AGENT_START", sessionId: "c82", origin: "https://example.com", options: opts });
  await h.send({ type: "AGENT_STOP", sessionId: "c82" });
  const events = h.batches.flat();
  const inv = events.find(e => e.category === "storage" && e.kind === "inventory");
  assert.ok(inv, "inventory event");
  const cs = inv.data.extended.cacheStorage;
  assert.equal(cs.totalCaches, 61);
  assert.equal(cs.truncated, true);
  assert.equal(cs.caches.length, 60);
  assert.equal(cs.entries, 500);
  assert.equal(cs.caches[0].entries.length, 200);
  assert.equal(cs.caches[0].truncated, true);
  assert.equal(cs.caches[0].entries[0].response.body.length, 16000);
  assert.equal(cs.caches[0].entries[0].response.bodyTruncated, true);
  assert.equal(cs.caches[0].entries[1].response.bodySkipped, "limit");
  const totalBodies = cs.caches.reduce((n, c) => n + c.entries.reduce((m, e) => m + (e.response?.body?.length || 0), 0), 0);
  assert.equal(totalBodies, 16000);
});

function fileOf(text, type = "text/plain", size = text.length) {
  return {
    kind: "file",
    getFile: async () => ({
      size, type, lastModified: 1,
      slice(a, b) { return { text: async () => text.slice(a, Math.min(b, text.length)) }; }
    })
  };
}

test("content v8.2 klon: OPFS 400/12/16K/400K/2MB limits", async () => {
  // 10 nested directories with a file at depth 10 (allowed only when depth limit >= 10).
  let deep = fileOf("derin");
  for (let i = 10; i >= 1; i--) {
    const child = deep;
    deep = { kind: "directory", async *entries() { yield ["d" + (i + 1), child]; } };
  }
  // Rename: root -> d1 -> ... -> d10 -> deep.txt
  let chain = fileOf("derin");
  for (let i = 10; i >= 1; i--) {
    const child = chain;
    const name = i === 10 ? "deep.txt" : "d" + (i + 1);
    chain = { kind: "directory", async *entries() { yield [name, child]; } };
  }
  const entries = [["d1", chain]];
  entries.push(["big.txt", fileOf(longBody(30000), "text/plain", 1500000)]);
  entries.push(["huge.txt", fileOf("H", "text/plain", 2500000)]);
  for (let i = 0; i < 24; i++) entries.push(["bulk" + i + ".txt", fileOf(longBody(20000), "text/plain", 20000)]);
  entries.push(["limit.txt", fileOf("son", "text/plain", 3)]);
  for (let i = 0; i < 400; i++) entries.push(["f" + i + ".txt", fileOf("x", "text/plain", 1)]);
  const opfsRoot = {
    async *entries() { for (const e of entries) yield e; }
  };
  const h = makeContentHarness({ opfsRoot });
  const opts = { ...boolOff(h.ctx), storage: true, extendedStorage: true, captureMode: "klon" };
  await h.send({ type: "AGENT_START", sessionId: "o82", origin: "https://example.com", options: opts });
  await h.send({ type: "AGENT_STOP", sessionId: "o82" });
  const inv = h.batches.flat().find(e => e.category === "storage" && e.kind === "inventory");
  const op = inv.data.extended.opfs;
  assert.equal(op.entries.length, 400);
  assert.equal(op.truncated, true);
  assert.equal(op.totalEntries, 400);
  const deepEntry = op.entries.find(e => e.path.endsWith("deep.txt"));
  assert.ok(deepEntry, "depth 10 entry captured");
  assert.equal(deepEntry.content, "derin");
  const big = op.entries.find(e => e.path === "big.txt");
  assert.equal(big.content.length, 16000);
  assert.equal(big.contentLength, 1500000);
  assert.equal(big.contentTruncated, true);
  const huge = op.entries.find(e => e.path === "huge.txt");
  assert.equal(huge.contentOmitted, "too-large");
  assert.equal(huge.content, undefined);
  const limit = op.entries.find(e => e.path === "limit.txt");
  assert.equal(limit.contentSkipped, "limit");
  const totalContent = op.entries.reduce((n, e) => n + (e.content?.length || 0), 0);
  assert.equal(totalContent, 400000);
});

test("content v8.2 modes: klon HTML 500K + skeleton 2000; hafif 150K + 800; next framework accepted", async () => {
  const html = "<html><body>" + "a".repeat(600000) + "</body></html>";
  const makeChildren = n => Array.from({ length: n }, () => ({
    tagName: "DIV", ownerDocument: null, id: "", shadowRoot: null, children: [],
    getAttribute() { return null; }, classList: []
  }));
  const bigBody = { tagName: "BODY", ownerDocument: null, id: "", shadowRoot: null, getAttribute() { return null; }, classList: [], children: makeChildren(2200) };

  const h = makeContentHarness({ html, body: bigBody });
  const opts = { ...boolOff(h.ctx), dom: true, htmlSnapshot: true, navigation: true, frameworkState: true, captureMode: "klon" };
  await h.send({ type: "AGENT_START", sessionId: "h82", origin: "https://example.com", options: opts });
  for (const fn of h.listeners["w:bbtr:page-hook"] || []) fn({ detail: JSON.stringify({ type: "framework", framework: "next", url: "https://example.com/app", nextData: { props: { pageProps: { x: 1 } } } }) });
  await h.send({ type: "AGENT_STOP", sessionId: "h82" });
  const events = h.batches.flat();
  const htmlEv = events.find(e => e.category === "dom" && e.kind === "html");
  assert.ok(htmlEv);
  assert.equal(htmlEv.data.html.length, 500000);
  assert.equal(htmlEv.data.length, html.length);
  assert.equal(htmlEv.data.truncated, true);
  const snap = events.find(e => e.category === "dom" && e.kind === "snapshot");
  assert.ok(snap);
  assert.equal(snap.data.elements, 2000);
  const next = events.find(e => e.category === "framework" && e.kind === "next");
  assert.ok(next, "next framework event accepted");
  assert.equal(next.data.nextData.props.pageProps.x, 1);
  // page-config dispatched to page MAIN hook includes framework limits.
  const cfg = h.configs.find(c => c.frameworkState === true);
  assert.ok(cfg && cfg.framework);
  assert.equal(cfg.framework.intervalMs, 2000);
  assert.equal(cfg.framework.nextDataMax, 160000);

  // Hafif mode: HTML 150K, skeleton 800.
  const h2 = makeContentHarness({ html, body: bigBody });
  const opts2 = { ...opts, captureMode: "hafif" };
  await h2.send({ type: "AGENT_START", sessionId: "h82b", origin: "https://example.com", options: opts2 });
  await h2.send({ type: "AGENT_STOP", sessionId: "h82b" });
  const ev2 = h2.batches.flat();
  const htmlEv2 = ev2.find(e => e.category === "dom" && e.kind === "html");
  assert.equal(htmlEv2.data.html.length, 150000);
  const snap2 = ev2.find(e => e.category === "dom" && e.kind === "snapshot");
  assert.equal(snap2.data.elements, 800);
});

function loadHook(custom = {}) {
  const emitted = [];
  const winListeners = {};
  function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; }
  function FakeWS(url) { this.url = url; this.listeners = {}; }
  FakeWS.prototype.addEventListener = function (t, fn) { (this.listeners[t] ||= []).push(fn); };
  FakeWS.prototype.send = function () {};
  function FakeES(url) { this.url = url; this.listeners = {}; this.readyState = 1; }
  FakeES.prototype.addEventListener = function (t, fn) { (this.listeners[t] ||= []).push(fn); };
  const rawConsole = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
  const win = {
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    dispatchEvent(ev) {
      if (ev.type === "bbtr:page-hook") { emitted.push(JSON.parse(ev.detail)); return true; }
      for (const fn of winListeners[ev.type] || []) fn(ev);
      return true;
    },
    fetch: async () => ({ status: 200, headers: new Headers({ "content-type": "application/json" }), clone() { return { text: async () => "{}" }; } }),
    console: rawConsole, WebSocket: FakeWS, EventSource: FakeES,
    Storage: function () {}, localStorage: {}, sessionStorage: {}
  };
  const documentObj = custom.document || { querySelectorAll() { return []; } };
  const ctx = {
    window: win, console: rawConsole, location: { href: "http://localhost:3000/next" },
    navigator: { sendBeacon() { return true; } }, document: documentObj,
    CustomEvent, URL, Headers, Request, FormData, Blob, TextDecoder, WeakMap, WeakSet, Promise,
    setTimeout, clearTimeout, setInterval, clearInterval
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "hook.js", "utf8"), ctx);
  const config = obj => win.dispatchEvent(new CustomEvent("bbtr:page-config", { detail: JSON.stringify(obj) }));
  return { ctx, win, emitted, config };
}

test("hook v8.2: hookKinds state/ref/effect/memo/callback and custom framework limits", async () => {
  const BBTR = freshCore();
  const hookChain = (arr) => {
    let head = null;
    for (let i = arr.length - 1; i >= 0; i--) head = { memoizedState: arr[i], next: head };
    return head;
  };
  const cb = () => 1, memoVal = ["memo", []]; // useCallback -> [fn, deps]; useMemo -> [value, deps]
  const AppFiber = {
    tag: 0, type: function App() {}, key: "root", memoizedProps: { title: "T" },
    memoizedState: hookChain([
      "counter", 42, { create() {}, destroy() {} }, { current: 5 }, [cb, []], [memoVal, []]
    ]),
    sibling: null,
    child: { tag: 0, type: function ChildCard() {}, memoizedProps: { id: 7 }, memoizedState: null, sibling: null, child: null }
  };
  const rootFiber = { tag: 3, child: AppFiber, sibling: null };
  const reactEl = { nodeName: "DIV", __reactContainer$abc: rootFiber };
  const h = loadHook({ document: { querySelectorAll() { return [reactEl]; } } });
  // Partial framework config: only components=1 must override, other fields keep Klon defaults.
  h.config({ frameworkState: true, framework: { ...BBTR.mode("klon").framework, components: 1, intervalMs: 150 } });
  await new Promise(r => setTimeout(r, 650));
  const fw = h.emitted.filter(e => e.type === "framework" && e.framework === "react");
  assert.ok(fw.length >= 1, "react snapshot emitted");
  assert.equal(fw[0].components.length, 1, "components limited by framework config");
  const app = fw[0].components[0];
  assert.equal(app.name, "App");
  assert.deepEqual(app.hooks, ["counter", 42, "[effect]", { current: 5 }, ["[function:cb]", []], [["memo", []], []]]);
  assert.deepEqual(app.hookKinds, ["state", "state", "effect", "ref", "callback", "memo"]);
  // intervalMs 150: after mutation a new snapshot arrives well before old 4000ms interval.
  AppFiber.memoizedState.memoizedState = "counter-2";
  await new Promise(r => setTimeout(r, 400));
  const newer = h.emitted.filter(e => e.type === "framework" && e.framework === "react").at(-1);
  assert.equal(newer.components[0].hooks[0], "counter-2");
  h.config({ frameworkState: false });
});

test("hook v8.2: Next.js __NEXT_DATA__ captured with limit/truncation", async () => {
  const BBTR = freshCore();
  const nextObj = { props: { pageProps: { title: "Merhaba", items: [1, 2, 3] } }, query: { slug: "a" } };
  const nextDoc = {
    querySelectorAll() { return []; },
    getElementById(id) { return id === "__NEXT_DATA__" ? { textContent: JSON.stringify(nextObj) } : null; }
  };
  const h = loadHook({ document: nextDoc });
  h.config({ frameworkState: true, framework: BBTR.mode("klon").framework });
  await new Promise(r => setTimeout(r, 650));
  const fw = h.emitted.find(e => e.type === "framework" && e.framework === "next");
  assert.ok(fw, "next snapshot emitted");
  assert.equal(fw.nextData.props.pageProps.title, "Merhaba");
  assert.deepEqual(fw.nextData.props.pageProps.items, [1, 2, 3]);
  assert.notEqual(fw.truncated, true);
  h.config({ frameworkState: false });

  // nextDataMax smaller than serialized data => truncated string fallback.
  const h2 = loadHook({ document: nextDoc });
  h2.config({ frameworkState: true, framework: { ...BBTR.mode("klon").framework, nextDataMax: 30 } });
  await new Promise(r => setTimeout(r, 650));
  const fw2 = h2.emitted.find(e => e.type === "framework" && e.framework === "next");
  assert.ok(fw2);
  assert.equal(typeof fw2.nextData, "string");
  assert.equal(fw2.nextData.length, 30);
  assert.equal(fw2.truncated, true);
  h2.config({ frameworkState: false });
});

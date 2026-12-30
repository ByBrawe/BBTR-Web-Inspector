const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const root = require("node:path").resolve(__dirname, "../extension") + "/";

test("core v7: sensitive option defaults, all-site manifest, popup labels", () => {
  delete globalThis.BBTR;
  require(root + "core.js");
  for (const key of ["formValues", "frameworkState", "indexedDb"]) {
    assert.equal(BBTR.DEFAULTS[key], true, key);
    assert.equal(BBTR.hasSensitive({ ...BBTR.DEFAULTS, [key]: true }), true, key);
    assert.ok(BBTR.SENSITIVE_OPTIONS.includes(key), key);
  }
  assert.equal(BBTR.hasSensitive(BBTR.DEFAULTS), true);
  const m = JSON.parse(fs.readFileSync(root + "manifest.json", "utf8"));
  assert.equal(m.version, "8.3.0");
  assert.deepEqual(m.host_permissions, ["http://*/*", "https://*/*"]);
  assert.ok(m.permissions.includes("cookies"));
  const popup = fs.readFileSync(root + "popup.js", "utf8");
  for (const label of ["Form değerleri (hassas)", "React/Vue state (hassas)", "IndexedDB kayıtları (hassas)"]) assert.ok(popup.includes(label), label);
  assert.match(fs.readFileSync(root + "popup.html", "utf8"), /form değerleri/);
});

test("hook v7: beacon, framework state (React/Vue/Angular) and gating", async () => {
  const emitted = [];
  const winListeners = {};
  function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; }
  function FakeWS(url) { this.url = url; this.listeners = {}; }
  FakeWS.prototype.addEventListener = function (t, fn) { (this.listeners[t] ||= []).push(fn); };
  FakeWS.prototype.send = function () {};
  function FakeES(url) { this.url = url; this.listeners = {}; this.readyState = 1; }
  FakeES.prototype.addEventListener = function (t, fn) { (this.listeners[t] ||= []).push(fn); };
  const rawConsole = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
  const beaconCalls = [];
  const navigatorObj = { sendBeacon(url, data) { beaconCalls.push([url, data]); return true; } };
  // Fake React fiber tree on a container element.
  const AppFiber = {
    tag: 0, type: function App() {}, key: "root", memoizedProps: { title: "Merhaba", count: 3 },
    memoizedState: { memoizedState: "counter", next: { memoizedState: 42, next: { memoizedState: { create() {}, destroy() {} }, next: null } } },
    sibling: null,
    child: { tag: 0, type: function ChildCard() {}, memoizedProps: { id: 7, children: "x" }, memoizedState: null, sibling: null, child: null }
  };
  const rootFiber = { tag: 3, child: AppFiber, sibling: null };
  const reactEl = { nodeName: "DIV", __reactContainer$abc: rootFiber };
  const documentObj = { querySelectorAll() { return [reactEl]; } };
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
  const ctx = {
    window: win, console: rawConsole, location: { href: "http://localhost:3000/app" },
    navigator: navigatorObj, document: documentObj,
    CustomEvent, URL, Headers, Request, FormData, Blob, TextDecoder, WeakMap, WeakSet, Promise,
    setTimeout, clearTimeout, setInterval, clearInterval
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "hook.js", "utf8"), ctx);
  const config = obj => win.dispatchEvent(new CustomEvent("bbtr:page-config", { detail: JSON.stringify(obj) }));
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  assert.ok(win.fetch && ctx.navigator.sendBeacon);
  // Default off: no beacon capture, no framework event.
  ctx.navigator.sendBeacon("/beacon", "x=1");
  config({ frameworkState: true });
  await tick(650);
  assert.equal(emitted.filter(e => e.type === "http").length, 0);
  const fw = emitted.filter(e => e.type === "framework");
  assert.ok(fw.length >= 1, "framework snapshot emitted");
  assert.equal(fw[0].framework, "react");
  const app = fw[0].components.find(c => c.name === "App");
  assert.ok(app);
  assert.equal(app.props.title, "Merhaba");
  assert.equal(app.hooks[0], "counter");
  assert.equal(app.hooks[1], 42);
  assert.equal(app.hooks[2], "[effect]");
  const child = fw[0].components.find(c => c.name === "ChildCard");
  assert.ok(child);
  assert.equal(child.props.id, 7);
  // No duplicate emission while state is unchanged.
  const countFw = emitted.filter(e => e.type === "framework").length;
  await tick(50);
  assert.equal(emitted.filter(e => e.type === "framework").length, countFw);

  // Mutation in fiber state emits a new snapshot.
  AppFiber.memoizedState.memoizedState = "counter-v2";
  await tick(4200);
  const newer = emitted.filter(e => e.type === "framework").at(-1);
  assert.equal(newer.components.find(c => c.name === "App").hooks[0], "counter-v2");

  // httpBodies on: sendBeacon captured with request body.
  config({ httpBodies: true });
  ctx.navigator.sendBeacon("/beacon", "x=1");
  await tick();
  const beacon = emitted.find(e => e.type === "http" && e.transport === "beacon");
  assert.ok(beacon);
  assert.equal(beacon.url, "http://localhost:3000/beacon");
  assert.equal(beacon.requestBody, "x=1");
  assert.equal(beacon.method, "POST");

  // Disable framework: no more framework events.
  config({ frameworkState: false });
  const afterOff = emitted.filter(e => e.type === "framework").length;
  AppFiber.memoizedState.memoizedState = "counter-v3";
  await tick(80);
  assert.equal(emitted.filter(e => e.type === "framework").length, afterOff);
});

test("hook v7: Vue 3 setup state and Vue 2 data capture", async () => {
  const emitted = []; const winListeners = {};
  function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; }
  const ref = { __v_isRef: true, value: 9 };
  const childInst = { type: { name: "Child" }, parent: null, props: { label: "x" }, setupState: { n: ref }, subTree: { children: [] } };
  const rootInst = { type: { name: "Root" }, parent: null, props: {}, setupState: { count: ref }, data: { ready: true }, subTree: { component: childInst, children: [] } };
  childInst.parent = rootInst;
  const vueEl = { __vueParentComponent: rootInst };
  const rawConsole = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
  const win = {
    addEventListener(t, fn) { (winListeners[t] ||= []).push(fn); },
    dispatchEvent(ev) { if (ev.type === "bbtr:page-hook") { emitted.push(JSON.parse(ev.detail)); return true; } for (const fn of winListeners[ev.type] || []) fn(ev); return true; },
    console: rawConsole, Storage: function () {}
  };
  const ctx = { window: win, console: rawConsole, location: { href: "http://localhost:3000/vue" }, navigator: {}, document: { querySelectorAll() { return [vueEl]; } }, CustomEvent, URL, WeakSet, Promise, setTimeout, clearTimeout, setInterval, clearInterval };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "hook.js", "utf8"), ctx);
  win.dispatchEvent(new CustomEvent("bbtr:page-config", { detail: JSON.stringify({ frameworkState: true }) }));
  await new Promise(r => setTimeout(r, 650));
  const fw = emitted.find(e => e.type === "framework");
  assert.ok(fw, "vue snapshot emitted");
  assert.equal(fw.framework, "vue3");
  const rootComp = fw.components.find(c => c.name === "Root");
  assert.ok(rootComp);
  assert.equal(rootComp.state.setup.count, 9);
  assert.equal(rootComp.state.data.ready, true);
  assert.ok(fw.components.some(c => c.name === "Child"));
  win.dispatchEvent(new CustomEvent("bbtr:page-config", { detail: JSON.stringify({ frameworkState: false }) }));
});

test("observe v7: form value snapshots, submits, field changes, hidden excluded", async () => {
  const ctx = {};
  class FakeForm {
    constructor() { this.id = "login"; this.localName = "form"; this.action = "http://localhost:3000/login"; this.method = "post"; this.parentElement = null; }
    querySelectorAll() { return [username, password]; }
  }
  class HTMLFormElement extends FakeForm {}
  const form = new HTMLFormElement();
  function field(props) {
    return Object.assign({
      localName: "input", type: "text", name: "", id: "", value: "", placeholder: "", form,
      disabled: false, readOnly: false, isContentEditable: false,
      getAttribute(n) { return n === "placeholder" ? this.placeholder || null : n === "name" ? this.name || null : n === "autocomplete" ? null : null; },
      matches() { return true; },
      _attrs: {}
    }, props);
  }
  const username = field({ name: "username", type: "text", value: "ali", placeholder: "Kullanıcı" });
  const password = field({ name: "password", type: "password", value: "gizli-sifre" });
  const hidden = field({ name: "csrf", type: "hidden", value: "hidden-token" });
  const handlers = {};
  const documentObj = {
    addEventListener(t, fn) { (handlers[t] ||= []).push(fn); },
    removeEventListener(t, fn) { handlers[t] = (handlers[t] || []).filter(x => x !== fn); },
    querySelectorAll(sel) { return sel.startsWith("dialog") ? [] : [username, password, hidden]; },
    querySelector() { return null; }
  };
  ctx.window = { addEventListener() {}, removeEventListener() {}, screen: {} };
  ctx.document = documentObj;
  ctx.location = { href: "http://localhost:3000/login" };
  ctx.HTMLFormElement = HTMLFormElement;
  ctx.setInterval = setInterval; ctx.clearInterval = clearInterval; ctx.setTimeout = setTimeout; ctx.clearTimeout = clearTimeout;
  ctx.performance = { now: () => 0 };
  ctx.URL = URL;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "core.js", "utf8"), ctx);
  vm.runInContext(fs.readFileSync(root + "observe.js", "utf8"), ctx);
  const C = ctx.BBTR;
  const events = [];
  const state = { options: { ...C.DEFAULTS, navigation: false, appState: false, storage: false, performance: false, formValues: true }, cleanup: [] };
  ctx.BBTRObserve.observe(state, (category, kind, data) => events.push({ category, kind, data }), (s, node, type, handler, opts) => { node.addEventListener(type, handler, opts); state.cleanup.push(() => node.removeEventListener(type, handler, opts)); }, C);
  const snap = events.find(e => e.category === "forms" && e.kind === "snapshot");
  assert.ok(snap, "initial forms snapshot");
  assert.equal(snap.data.fields.length, 2);
  const u = snap.data.fields.find(f => f.name === "username");
  const p = snap.data.fields.find(f => f.name === "password");
  assert.equal(u.value, "ali");
  assert.equal(u.selector, 'input[name="username"]');
  assert.equal(p.value, "gizli-sifre");
  assert.equal(p.password, true);
  assert.ok(!snap.data.fields.some(f => f.name === "csrf"));

  // Submit event includes form metadata and field values.
  for (const fn of handlers.submit || []) fn({ target: form });
  const sub = events.find(e => e.category === "forms" && e.kind === "submit");
  assert.ok(sub);
  assert.equal(sub.data.form.selector, "form#login");
  assert.equal(sub.data.form.method, "POST");
  assert.equal(sub.data.fields.length, 2);

  // Change event emits immediately.
  password.value = "yeni-sifre";
  for (const fn of handlers.change || []) fn({ target: password });
  const changed = events.find(e => e.category === "forms" && e.kind === "field-change" && e.data.event === "change");
  assert.ok(changed);
  assert.equal(changed.data.name, "password");
  assert.equal(changed.data.value, "yeni-sifre");

  // Input event is debounced.
  username.value = "veli";
  for (const fn of handlers.input || []) fn({ target: username });
  assert.equal(events.filter(e => e.kind === "field-change" && e.data.event === "input").length, 0);
  await new Promise(r => setTimeout(r, 680));
  const inputEv = events.find(e => e.kind === "field-change" && e.data.event === "input");
  assert.ok(inputEv);
  assert.equal(inputEv.data.value, "veli");

  // Changed value appears in periodic snapshot.
  for (const fn of handlers.change || []) fn({ target: username });
  const snapshots = events.filter(e => e.kind === "snapshot");
  assert.ok(snapshots.at(-1).data.fields.some(f => f.name === "username" && f.value === "veli"));
  state.cleanup.forEach(f => f());
});

test("export v7: warnings for new sensitive types, markdown sections, ZIP categories", () => {
  delete globalThis.BBTRViewer; delete globalThis.BBTREXPORT; delete globalThis.BBTRZIP; delete globalThis.JSZip;
  require(root + "core.js");
  require(root + "zip.js");
  require(root + "viewer.js");
  require(root + "export.js");
  const session = {
    id: "s1", origin: "http://localhost:3000", origins: ["http://localhost:3000"],
    startedAt: 1000, endedAt: 5000, count: 5, bytes: 0, dropped: 0, categories: { forms: 1, framework: 1, storage: 1 },
    options: { ...BBTR.DEFAULTS, formValues: true, frameworkState: true, indexedDb: true }
  };
  const events = [
    { id: 1, at: 1000, tabId: 1, category: "forms", kind: "submit", data: { form: { selector: "form#login" }, fields: [{ name: "username", value: "ali" }] } },
    { id: 2, at: 1100, tabId: 1, category: "framework", kind: "react", data: { framework: "react", components: [{ name: "App", props: { title: "x" } }] } },
    { id: 3, at: 1200, tabId: 1, category: "storage", kind: "indexeddb-data", data: { scope: "all", databases: [{ name: "app", stores: [{ name: "users", rows: [{ key: 1, value: { name: "Ali" } }] }] }] } }
  ];
  const viewer = BBTRViewer.html(session, BBTREXPORT.summary(session, events), events);
  assert.match(viewer, /Hassas veri/);
  assert.match(viewer, /form değeri/);
  assert.match(viewer, /framework state/);
  assert.match(viewer, /IndexedDB/);
  const zip = BBTREXPORT.build(session, events);
  assert.ok(zip && zip.size > 1000);
  // Viewer payload must include captured form and framework data for own-session analysis.
  assert.match(viewer, /"category":"forms"/);
  assert.match(viewer, /"framework":"react"/);
  const nonSensitive = { ...session, options: Object.fromEntries(Object.keys(BBTR.DEFAULTS).filter(k => typeof BBTR.DEFAULTS[k] === "boolean").map(k => [k, false])) };
  const clean = BBTRViewer.html(nonSensitive, BBTREXPORT.summary(nonSensitive, events), events);
  assert.doesNotMatch(clean, /Hassas veri/);
});

test("schema v7: dumpAny accepts any DB name, dump still debug-only, bounded rows", async () => {
  delete globalThis.BBTRSchemaDump; delete globalThis.BBTRSchemaDumpAny;
  require(root + "schema.js");
  const stores = { users: { a: { name: "Ali" }, b: { name: "Veli" }, c: { name: "Can" } } };
  function factory() {
    return {
      open() {
        const req = {};
        setTimeout(() => {
          req.result = {
            objectStoreNames: Object.keys(stores), version: 1,
            transaction() {
              const tx = {};
              tx.objectStore = name => ({
                openCursor() {
                  const r = {}; const keys = Object.keys(stores[name]); let i = 0;
                  const step = () => {
                    if (i >= keys.length) { r.result = null; if (r.onsuccess) r.onsuccess(); return; }
                    const k = keys[i++];
                    r.result = { key: k, value: stores[name][k], continue: () => setTimeout(step, 1) };
                    if (r.onsuccess) r.onsuccess();
                  };
                  setTimeout(step, 1); return r;
                }
              });
              setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 60);
              return tx;
            }, close() {}
          };
          if (req.onsuccess) req.onsuccess();
        }, 1);
        return req;
      }
    };
  }
  const clean = x => x;
  assert.equal(await BBTRSchemaDump(factory(), { name: "production", version: 1 }, clean), null);
  const any = await BBTRSchemaDumpAny(factory(), { name: "production", version: 1 }, clean, 2, 60000);
  assert.ok(any);
  assert.equal(any.name, "production");
  assert.equal(any.stores[0].rows.length, 2);
  assert.equal(any.stores[0].truncated, true);
  assert.equal(any.truncated, true);
  assert.equal(await BBTRSchemaDumpAny(factory(), { name: "", version: 1 }, clean), null);
  assert.equal(await BBTRSchemaDumpAny(factory(), { name: "production", version: 0 }, clean), null);
});

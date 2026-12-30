const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const root = require("node:path").resolve(__dirname, "../extension") + "/";

test("worker v7: frameworkState injection + BATCH gating for forms/framework/indexedDb", async () => {
  const listeners = {};
  const rec = { scripts: [], messages: [], events: [], badges: [] };
  const sessions = new Map(), storage = {};
  const DB = {
    putSession: async s => { sessions.set(s.id, { ...s }); },
    getSession: async id => sessions.get(id) || null,
    append: async (id, events) => { const s = sessions.get(id); if (!s || s.endedAt) return false; for (const e of events) { rec.events.push({ ...e, sessionId: id }); s.count++; s.categories[e.category] = (s.categories[e.category] || 0) + 1; } return true; },
    endSession: async (id, reason, health = {}) => { const s = sessions.get(id); if (s) { s.endedAt = Date.now(); s.endReason = reason; s.health = health; } },
    deleteSession: async id => { sessions.delete(id); }
  };
  const tabs = [
    { id: 1, url: "https://example.com/home" },
    { id: 2, url: "https://other.test/home" }
  ];
  const chrome = {
    storage: { local: {
      get: async k => ({ [k]: storage[k] }),
      set: async o => Object.assign(storage, o),
      remove: async k => { delete storage[k]; }
    } },
    tabs: {
      query: async () => tabs.map(t => ({ ...t })),
      sendMessage: async (id, m, opts) => { rec.messages.push({ id, m, opts }); return { ok: true, dropped: 0 }; },
      onUpdated: { addListener: fn => { listeners.updated = fn; } },
      onRemoved: { addListener: fn => { listeners.removed = fn; } }
    },
    scripting: { executeScript: async d => { rec.scripts.push(d); } },
    permissions: { contains: async () => true },
    webRequest: { onBeforeRequest: { addListener() {} }, onCompleted: { addListener() {} }, onErrorOccurred: { addListener() {} } },
    action: { setBadgeText: async o => { rec.badges.push(o.text); } },
    runtime: { id: "ext", onStartup: { addListener() {} }, onMessage: { addListener: fn => { listeners.message = fn; } } }
  };
  const ctx = {
    chrome, BBTRDB: DB, console, URL, Date, Promise, setTimeout, clearTimeout,
    crypto: globalThis.crypto, TextEncoder, Uint8Array, Map, Set, JSON, Math, Object, Array, Error
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "core.js", "utf8"), ctx);
  const worker = fs.readFileSync(root + "worker.js", "utf8").replace('importScripts("core.js","db.js");', "");
  vm.runInContext(worker, ctx);
  const call = (m, sender) => new Promise((resolve, reject) => {
    const ret = listeners.message(m, sender, r => r.ok ? resolve(r.value) : reject(new Error(r.error)));
    assert.equal(ret, true);
  });
  const admin = { id: "ext" };
  const agent = { id: "ext", tab: { id: 1 }, frameId: 0, url: "https://example.com/home" };
  await new Promise(r => setTimeout(r, 10));

  const off = Object.fromEntries(Object.keys(ctx.BBTR.DEFAULTS).filter(k => typeof ctx.BBTR.DEFAULTS[k] === "boolean").map(k => [k, false]));
  // 1) frameworkState + navigation only (console/storage off): hook must still be injected in MAIN world.
  const opts1 = { ...off, navigation: true, frameworkState: true };
  const id1 = await call({ type: "START", origin: "https://example.com", origins: [], options: opts1 }, admin);
  assert.ok(id1);
  assert.equal(rec.scripts.filter(s => s.world === "MAIN").length, 1, "hook injected for frameworkState");
  assert.equal(rec.messages.at(-1).m.type, "AGENT_START");

  await call({ type: "BATCH", sessionId: id1, events: [
    { at: 1, category: "framework", kind: "react", data: { framework: "react", components: [{ name: "App" }] } },
    { at: 2, category: "forms", kind: "submit", data: { fields: [{ name: "u", value: "x" }] } },
    { at: 3, category: "storage", kind: "indexeddb-data", data: { scope: "debug", databases: [] } },
    { at: 4, category: "storage", kind: "inventory", data: {} },
    { at: 5, category: "storage", kind: "value-change", data: { key: "a" } },
    { at: 6, category: "console", kind: "log", data: { text: "hi" } },
    { at: 7, category: "network", kind: "exchange", data: { url: "https://example.com/a" } }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.category + ":" + e.kind), ["navigation:tab-joined", "framework:react"]);
  await call({ type: "STOP" }, admin);

  // 2) formValues + indexedDb only (everything else off):
  //    no MAIN hook needed, but forms and indexeddb-data batches accepted.
  rec.scripts.length = 0; rec.events.length = 0;
  const opts2 = { ...off, navigation: true, formValues: true, forms: true, indexedDb: true };
  const id2 = await call({ type: "START", origin: "https://example.com", origins: [], options: opts2 }, admin);
  assert.ok(id2);
  assert.equal(rec.scripts.filter(s => s.world === "MAIN").length, 0, "no hook when not needed");
  await call({ type: "BATCH", sessionId: id2, events: [
    { at: 1, category: "forms", kind: "snapshot", data: { fields: [{ name: "u", value: "ali" }] } },
    { at: 2, category: "forms", kind: "field-change", data: { name: "u", value: "veli" } },
    { at: 3, category: "forms", kind: "submit", data: { fields: [] } },
    { at: 4, category: "storage", kind: "indexeddb-data", data: { scope: "all", databases: [{ name: "app" }] } },
    { at: 5, category: "storage", kind: "value-change", data: { key: "a" } },
    { at: 6, category: "framework", kind: "react", data: { components: [] } },
    { at: 7, category: "network", kind: "exchange", data: { url: "https://example.com/a" } }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.category + ":" + e.kind), ["navigation:tab-joined", "forms:snapshot", "forms:field-change", "forms:submit", "storage:indexeddb-data"]);
  await call({ type: "STOP" }, admin);

  // 3) frameworkState alone already tested; indexedDb alone needs no hook either.
  rec.scripts.length = 0; rec.events.length = 0;
  const opts3 = { ...off, navigation: true, indexedDb: true };
  const id3 = await call({ type: "START", origin: "https://example.com", origins: [], options: opts3 }, admin);
  assert.ok(id3);
  assert.equal(rec.scripts.filter(s => s.world === "MAIN").length, 0);
  await call({ type: "BATCH", sessionId: id3, events: [
    { at: 1, category: "storage", kind: "indexeddb-data", data: { scope: "all", databases: [] } },
    { at: 2, category: "storage", kind: "value-change", data: { key: "a" } }
  ] }, agent);
  assert.deepEqual(rec.events.map(e => e.category + ":" + e.kind), ["navigation:tab-joined", "storage:indexeddb-data"]);
  await call({ type: "STOP" }, admin);
});

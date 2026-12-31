const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.resolve(__dirname, "../extension") + path.sep;

function downloadHarness(chromeMock) {
  const created = [], revoked = [], clicks = [], appended = [], timers = [];
  const document = {
    body: { appendChild(el) { appended.push(el); } },
    documentElement: { appendChild(el) { appended.push(el); } },
    createElement(tag) {
      const el = { tag, style: {}, href: "", download: "", rel: "", click() { clicks.push(this); }, remove() {} };
      created.push(el); return el;
    }
  };
  let n = 0;
  const URLObj = { createObjectURL(blob) { return "blob:test-" + (++n); }, revokeObjectURL(u) { revoked.push(u); } };
  function fakeSetTimeout(fn, ms) { const t = { fn, ms, cleared: false }; timers.push(t); return t; }
  function fakeClearTimeout(t) { if (t && typeof t === "object") t.cleared = true; }
  const ctx = { chrome: chromeMock, document, URL: URLObj, Blob, setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout, console, Promise, Error, String, Math, Date };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "download.js", "utf8"), ctx);
  return { ctx, created, revoked, clicks, appended, timers };
}

test("v8.1 static: manifest, mobile HTML/CSS, guarded APIs, download helper usage", () => {
  const m = JSON.parse(fs.readFileSync(root + "manifest.json", "utf8"));
  assert.equal(m.version, "8.3.0");
  assert.ok(m.permissions.includes("downloads"));
  assert.ok(m.permissions.includes("cookies"));
  assert.deepEqual(m.host_permissions, ["http://*/*", "https://*/*"]);
  const popupHtml = fs.readFileSync(root + "popup.html", "utf8");
  assert.ok(popupHtml.indexOf("download.js") > 0 && popupHtml.indexOf("download.js") < popupHtml.indexOf("popup.js"));
  const partsHtml = fs.readFileSync(root + "parts.html", "utf8");
  assert.match(partsHtml, /name="viewport"/);
  assert.match(partsHtml, /sequentialBox/);
  assert.ok(partsHtml.includes("download.js"));
  const parts = fs.readFileSync(root + "parts.js", "utf8");
  assert.match(parts, /typeof window\.showDirectoryPicker==="function"/);
  assert.ok(!parts.includes(".at(-1)"));
  assert.ok(parts.includes("rows[rows.length-1].id"));
  assert.ok(parts.includes("BBTRDownload.download"));
  const popup = fs.readFileSync(root + "popup.js", "utf8");
  assert.ok(popup.includes("BBTRDownload.download"));
  assert.ok(popup.includes("openExtensionPage"));
  assert.match(popup, /chrome\.permissions&&typeof chrome\.permissions\.contains==="function"/);
  const css = fs.readFileSync(root + "popup.css", "utf8");
  assert.match(css, /max-width:100vw/);
  assert.match(css, /@media \(max-width:400px\)/);
  assert.match(css, /body\.page\{/);
  const worker = fs.readFileSync(root + "worker.js", "utf8");
  assert.match(worker, /chrome\.permissions&&typeof chrome\.permissions\.contains==="function"/);
  assert.ok(worker.includes("function newId()"));
  assert.match(worker, /if\(chrome\.webRequest\)for/);
  assert.match(worker, /captureVisibleTab!=="function"/);
  assert.ok(worker.includes("chrome.runtime.onStartup?.addListener"));
  assert.ok(!popup.includes('$("opt_screenshots").checked=false'), "stop must keep selected screenshots option");
  const viewer = fs.readFileSync(root + "viewer.js", "utf8");
  assert.match(viewer, /append\(link\)/);
  assert.ok(viewer.includes("const file=e.data.file"));
  assert.ok(viewer.includes("/^screenshots\\/[0-9]+\\.png$/"));
  const exportJs = fs.readFileSync(root + "export.js", "utf8");
  assert.ok(exportJs.includes("e.data={file:name}"));
  assert.ok(exportJs.includes('version:"8.3.0"'));
});

test("v8.1 download.js: safe names and anchor fallback", async () => {
  const h = downloadHarness({});
  const D = h.ctx.BBTRDownload;
  assert.equal(D.safeName('a/b:c*?"<>|d.zip'), "a_b_c______d.zip");
  assert.equal(D.safeName("   "), "bbtr-indirme.bin");
  const res = await D.download(new Blob(["x"]), "t:est.zip");
  assert.equal(res.ok, true);
  assert.equal(res.method, "anchor");
  assert.equal(h.clicks.length, 1);
  assert.equal(h.clicks[0].download, "t_est.zip");
  assert.equal(h.appended[0], h.clicks[0]);
  assert.match(h.clicks[0].href, /^blob:test-/);
  const removeTimer = h.timers.find(t => t.ms === 1500);
  const revokeTimer = h.timers.find(t => t.ms === 180000);
  assert.ok(removeTimer && revokeTimer);
  revokeTimer.fn();
  assert.ok(h.revoked.includes(h.clicks[0].href));
});

test("v8.1 download.js: downloads API success, complete cleanup, error fallback and timeout fallback", async () => {
  let listener = null;
  const calls = [];
  const chromeOk = {
    runtime: { lastError: null },
    downloads: {
      download(opts, cb) { calls.push(opts); cb(7); },
      onChanged: { addListener(fn) { listener = fn; }, removeListener(fn) { if (listener === fn) listener = null; } }
    }
  };
  const h1 = downloadHarness(chromeOk);
  const r1 = await h1.ctx.BBTRDownload.download(new Blob(["z"]), "rapor.zip");
  assert.equal(r1.method, "downloads");
  assert.equal(r1.id, 7);
  assert.equal(calls[0].filename, "rapor.zip");
  assert.equal(calls[0].saveAs, false);
  assert.match(calls[0].url, /^blob:test-/);
  const apiTimer = h1.timers.find(t => t.ms === 3000);
  assert.ok(apiTimer && apiTimer.cleared);
  assert.equal(listener != null, true);
  listener({ id: 7, state: { current: "complete" } });
  assert.equal(listener, null);
  const revokeTimer = h1.timers.find(t => t.ms === 120000);
  assert.ok(revokeTimer); revokeTimer.fn();
  assert.ok(h1.revoked.includes(calls[0].url));
  assert.equal(h1.clicks.length, 0);

  // API error -> anchor fallback.
  const chromeErr = {
    runtime: { lastError: null },
    downloads: {
      download(opts, cb) { chromeErr.runtime.lastError = { message: "Invalid URL" }; cb(undefined); chromeErr.runtime.lastError = null; },
      onChanged: { addListener() {}, removeListener() {} }
    }
  };
  const h2 = downloadHarness(chromeErr);
  const r2 = await h2.ctx.BBTRDownload.download(new Blob(["z"]), "a:b.zip");
  assert.equal(r2.method, "anchor");
  assert.equal(h2.clicks.length, 1);
  assert.equal(h2.clicks[0].download, "a_b.zip");
  const apiUrl = h2.timers.find(t => t.ms === 3000);
  assert.ok(apiUrl && apiUrl.cleared);

  // API hangs -> timeout -> anchor fallback.
  const chromeHang = {
    runtime: {},
    downloads: { download() { return undefined; }, onChanged: { addListener() {}, removeListener() {} } }
  };
  const h3 = downloadHarness(chromeHang);
  const pending = h3.ctx.BBTRDownload.download(new Blob(["z"]), "hang.zip");
  await Promise.resolve();
  const timeout = h3.timers.find(t => t.ms === 3000);
  assert.ok(timeout, "api timeout timer scheduled");
  timeout.fn();
  const r3 = await pending;
  assert.equal(r3.method, "anchor");
  assert.equal(h3.clicks.length, 1);
  assert.equal(h3.clicks[0].download, "hang.zip");
});

function partsHarness({ directory = false, rows: rowsArg, session: sessionArg, scan, filter } = {}) {
  const buttons = {};
  for (const id of ["single", "save", "next", "index", "selectAll", "clearAll"]) buttons[id] = { id, disabled: id !== "selectAll" && id !== "clearAll", hidden: id === "index", textContent: "", onclick: null };
  const progress = { textContent: "", className: "" };
  const sessionInfo = { textContent: "" };
  const directoryBox = { hidden: true }, sequentialBox = { hidden: true };
  const maxEvent = { value: "0", onchange: null };
  const textLimit = { value: "0", onchange: null };
  const optReport = { checked: true, onchange: null };
  const optExtract = { checked: true, onchange: null };
  const filterSummary = { textContent: "" };
  const categoryList = { _children: [], _text: "", onchange: null,
    get children() { return this._children; },
    get textContent() { return this._text; },
    set textContent(v) { this._text = v; if (v === "") this._children = []; },
    appendChild(el) { this._children.push(el); return el; }
  };
  const elements = { single: buttons.single, save: buttons.save, next: buttons.next, index: buttons.index, selectAll: buttons.selectAll, clearAll: buttons.clearAll, progress, sessionInfo, directoryBox, sequentialBox, maxEvent, textLimit, optReport, optExtract, filterSummary, categoryList };
  const document = {
    getElementById(id) { return elements[id]; },
    querySelectorAll(sel) { return sel === "button" ? Object.values(buttons) : []; },
    createElement(tag) {
      return { tag, className: "", textContent: "", value: "", checked: false, type: "", children: [], appendChild(el) { this.children.push(el); return el; } };
    }
  };
  const rows = rowsArg || [
    { id: 1, at: 1, category: "network", kind: "start", data: {} },
    { id: 2, at: 2, category: "dom", kind: "snapshot", data: {} },
    { id: 3, at: 3, category: "console", kind: "log", data: {} }
  ];
  const session = sessionArg || { id: "sess1", origin: "https://example.com", startedAt: 1767225600000, endedAt: 1767225660000, count: rows.length, bytes: 2048, options: {}, categories: {} };
  const db = {
    getSession: async id => id === "sess1" ? session : null,
    getEvents: async () => rows.slice(),
    page: async (id, last) => rows.filter(r => r.id > last).slice(0, 2)
  };
  if (scan) db.scan = async id => (id === "sess1" ? scan : null);
  const defaultFilter = filter || ((input, opts) => {
    const cats = Array.isArray(opts?.categories) ? new Set(opts.categories) : null;
    const events = input.filter(e => !cats || cats.has(e.category)).map(e => ({ ...e, data: { ...e.data } }));
    const excluded = input.length - events.length;
    return { events, stats: { scanned: input.length, categoryExcluded: excluded, skippedLarge: 0, exported: events.length, trimmedFields: 0, trimmedChars: 0, originalBytes: 0, exportedBytes: 0, extractedFields: 0, contentFiles: 0, contentReused: 0, contentBytes: 0 } };
  });
  const buildCalls = [];
  const BBTREXPORT = {
    filter(input, opts) { return defaultFilter(input, opts); },
    build(s, r, o) { buildCalls.push({ s, r, o }); return new Blob([JSON.stringify({ part: s.part, rows: r })], { type: "application/zip" }); }
  };
  const downloads = [];
  const BBTRDownload = { download: async (blob, filename) => { downloads.push({ blob, filename }); return { ok: true, method: "anchor" }; } };
  const window = {};
  const files = {};
  const rootHandle = {
    getDirectoryHandle: async (name) => ({
      getFileHandle: async (fname) => ({
        createWritable: async () => ({
          write: async data => { files[fname] = data; },
          close: async () => {}
        })
      })
    })
  };
  if (directory) window.showDirectoryPicker = async () => rootHandle;
  const location = { search: "?id=sess1", href: "chrome-extension://x/parts.html" };
  const ctx = {
    document, window, location, URLSearchParams, TextEncoder, Blob, console, Promise, Error, String, JSON, Date, Math, Object, Array, Map, Set, Uint8Array,
    BBTRDB: db, BBTREXPORT, BBTRDownload, setTimeout, clearTimeout
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + "parts.js", "utf8"), ctx);
  return { ctx, buttons, elements, progress, sessionInfo, downloads, buildCalls, files, rows, session, categoryList, filterSummary };
}

test("v8.1 parts mobile fallback: sequential per-tap ZIP downloads and index.json", async () => {
  const h = partsHarness({ directory: false });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(h.elements.directoryBox.hidden, true);
  assert.equal(h.elements.sequentialBox.hidden, false);
  assert.equal(h.buttons.single.disabled, false);
  assert.equal(h.buttons.next.disabled, false);
  assert.equal(h.sessionInfo.textContent, "https://example.com · 3 olay · 2 KB");
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 1);
  assert.match(h.downloads[0].filename, /-part-00001\.zip$/);
  assert.equal(h.buildCalls[0].s.part, 1);
  assert.equal(h.buildCalls[0].r.length, 2);
  assert.equal(h.buttons.next.textContent, "2. parçayı indir");
  assert.match(h.progress.textContent, /2 \/ 3/);
  assert.equal(h.buttons.next.hidden, false);
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 2);
  assert.match(h.downloads[1].filename, /-part-00002\.zip$/);
  assert.equal(h.buildCalls[1].s.part, 2);
  assert.equal(h.buildCalls[1].r.length, 1);
  assert.equal(h.buttons.next.hidden, true);
  assert.equal(h.buttons.index.hidden, false);
  assert.match(h.progress.textContent, /2 parça indirildi\. Toplam 3 olay/);
  await h.buttons.index.onclick();
  assert.equal(h.downloads.length, 3);
  assert.match(h.downloads[2].filename, /-index\.json$/);
  const index = JSON.parse(await h.downloads[2].blob.text());
  assert.equal(index.parts, 2);
  assert.equal(index.events, 3);
  assert.equal(index.session.id, "sess1");
  await h.buttons.single.onclick();
  assert.equal(h.downloads.length, 4);
  assert.match(h.downloads[3].filename, /^BBTR-Inspector-\d{4}-\d{2}-\d{2}T.*\.zip$/);
  assert.equal(h.buildCalls.at(-1).s.id, "sess1");
  assert.equal(h.buildCalls.at(-1).r.length, 3);
  assert.match(h.progress.textContent, /ZIP indirme başlatıldı/);
});

test("v8.1.1 parts mobile retry: failed download keeps the same part state", async () => {
  const h = partsHarness({ directory: false });
  await new Promise(r => setTimeout(r, 5));
  const real = h.ctx.BBTRDownload.download;
  let fail = true;
  h.ctx.BBTRDownload.download = async (blob, filename) => {
    if (fail) { fail = false; throw new Error("İndirme engellendi"); }
    return real(blob, filename);
  };
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 0);
  assert.match(h.progress.textContent, /İndirme engellendi/);
  assert.equal(h.buttons.next.textContent, "");
  assert.equal(h.buttons.next.hidden, false);
  assert.equal(h.buttons.next.disabled, false);
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 1);
  assert.match(h.downloads[0].filename, /-part-00001\.zip$/);
  assert.equal(h.buildCalls[0].s.part, 1);
  assert.equal(h.buildCalls[0].r.length, 2);
  assert.equal(h.buttons.next.textContent, "2. parçayı indir");
  assert.match(h.progress.textContent, /2 \/ 3/);
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 2);
  assert.match(h.downloads[1].filename, /-part-00002\.zip$/);
  assert.equal(h.buildCalls.length, 3, "failed attempt + part 1 + part 2");
  assert.equal(h.buildCalls.at(-1).s.part, 2);
  assert.equal(h.buildCalls.at(-1).r.length, 1);
  assert.equal(h.buttons.next.hidden, true);
  assert.equal(h.buttons.index.hidden, false);
});

test("v8.1 parts directory mode: writes part files and index.json", async () => {
  const h = partsHarness({ directory: true });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(h.elements.directoryBox.hidden, false);
  assert.equal(h.elements.sequentialBox.hidden, true);
  assert.equal(h.buttons.save.disabled, false);
  await h.buttons.save.onclick();
  assert.deepEqual(Object.keys(h.files).sort(), ["index.json", "part-00001.zip", "part-00002.zip"]);
  const index = JSON.parse(h.files["index.json"]);
  assert.equal(index.parts, 2);
  assert.equal(index.events, 3);
  assert.match(h.progress.textContent, /2 parça kaydedildi\. Toplam 3 olay/);
  assert.equal(h.buttons.save.disabled, false);
});

function categoryScan() {
  return {
    total: { count: 3, bytes: 2048, extract: 2 },
    categories: {
      network: { count: 1, bytes: 1000, extract: 1, over: {}, strings: {} },
      dom: { count: 1, bytes: 500, extract: 1, over: {}, strings: {} },
      console: { count: 1, bytes: 548, extract: 0, over: {}, strings: {} }
    }
  };
}
function categoryCheckbox(h, name) {
  const row = h.categoryList.children.find(l => l.children[1] && l.children[1].textContent.startsWith(name + " · "));
  return row && row.children[0];
}

test("export filters: category selection, zero-selection guard, sequential empty pages and index summary", async () => {
  const h = partsHarness({ directory: false, scan: categoryScan() });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(h.categoryList.children.length, 3);
  assert.equal(h.buttons.single.disabled, false);
  assert.match(h.filterSummary.textContent, /Seçili: 3 \/ 3 olay/);
  h.buttons.clearAll.onclick();
  assert.equal(h.buttons.single.disabled, true);
  assert.equal(h.buttons.save.disabled, true);
  assert.equal(h.buttons.next.disabled, true);
  assert.equal(h.buttons.index.disabled, true);
  assert.match(h.filterSummary.textContent, /Hiç kategori seçilmedi/);
  assert.ok(categoryCheckbox(h, "network") && !categoryCheckbox(h, "network").checked);

  const cb = categoryCheckbox(h, "network");
  cb.checked = true;
  cb.onchange();
  assert.equal(h.buttons.next.disabled, false);
  assert.match(h.filterSummary.textContent, /Seçili: 1 \/ 3 olay/);
  assert.match(h.filterSummary.textContent, /Ayrı dosya\/tekrar alanı: ~1/);

  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 1);
  assert.equal(h.buildCalls.length, 1);
  assert.equal(h.buildCalls[0].r.length, 1);
  assert.equal(h.buildCalls[0].r[0].category, "network");
  assert.deepEqual(Array.from(h.buildCalls[0].o.categories), ["network"]);
  assert.equal(h.buildCalls[0].o.report, true);
  assert.equal(h.buildCalls[0].o.extract, true);
  const part = JSON.parse(await h.downloads[0].blob.text());
  assert.equal(part.rows.length, 1);
  assert.equal(part.rows[0].category, "network");

  // The next raw page contains only excluded console events; it must be skipped without an empty ZIP.
  await h.buttons.next.onclick();
  assert.equal(h.downloads.length, 1);
  assert.equal(h.buttons.next.hidden, true);
  assert.equal(h.buttons.index.hidden, false);
  assert.match(h.progress.textContent, /1 parça indirildi\. Toplam 1 olay/);
  await h.buttons.index.onclick();
  const index = JSON.parse(await h.downloads[1].blob.text());
  assert.equal(index.parts, 1);
  assert.equal(index.events, 1);
  assert.equal(index.scannedEvents, 3);
  assert.deepEqual(Array.from(index.filter.categories), ["network"]);
  assert.equal(index.filter.categoryExcluded, 2);
  assert.equal(index.filter.exported, 1);
});

test("export filters: single ZIP passes mode options and filtered rows", async () => {
  const h = partsHarness({ directory: false, scan: categoryScan() });
  await new Promise(r => setTimeout(r, 5));
  h.elements.maxEvent.value = "262144";
  h.elements.textLimit.value = "65536";
  h.elements.optReport.checked = false;
  h.elements.optExtract.checked = false;
  h.elements.maxEvent.onchange();
  h.elements.textLimit.onchange();
  h.elements.optExtract.onchange();
  assert.doesNotMatch(h.filterSummary.textContent, /Ayrı dosya\/tekrar alanı/);
  const cb = categoryCheckbox(h, "dom");
  cb.checked = false;
  cb.onchange(); // changes only dom; network+console remain? we want only network -> clear then select
  h.buttons.clearAll.onclick();
  const net = categoryCheckbox(h, "network");
  net.checked = true;
  net.onchange();
  await h.buttons.single.onclick();
  assert.equal(h.downloads.length, 1);
  const call = h.buildCalls.at(-1);
  assert.equal(call.s.id, "sess1");
  assert.equal(call.r.length, 1);
  assert.equal(call.r[0].category, "network");
  assert.deepEqual(Array.from(call.o.categories), ["network"]);
  assert.equal(call.o.maxEventBytes, 262144);
  assert.equal(call.o.textLimit, 65536);
  assert.equal(call.o.report, false);
  assert.equal(call.o.extract, false);
});

test("export filters: folder mode skips empty filtered pages and writes filtered index", async () => {
  const rows = [
    { id: 1, at: 1, category: "network", kind: "start", data: {} },
    { id: 2, at: 2, category: "console", kind: "log", data: {} },
    { id: 3, at: 3, category: "network", kind: "complete", data: {} },
    { id: 4, at: 4, category: "dom", kind: "html", data: { html: "<p>x</p>" } }
  ];
  const session = { id: "sess1", origin: "https://example.com", startedAt: 1767225600000, endedAt: 1767225660000, count: 4, bytes: 4096, options: {}, categories: {} };
  const scan = {
    total: { count: 4, bytes: 4096 },
    categories: {
      network: { count: 2, bytes: 2000, over: {}, strings: {} },
      console: { count: 1, bytes: 1000, over: {}, strings: {} },
      dom: { count: 1, bytes: 1096, over: {}, strings: {} }
    }
  };
  const h = partsHarness({ directory: true, rows, session, scan });
  await new Promise(r => setTimeout(r, 5));
  h.buttons.clearAll.onclick();
  const cb = categoryCheckbox(h, "dom");
  cb.checked = true;
  cb.onchange();
  await h.buttons.save.onclick();
  assert.deepEqual(Object.keys(h.files).sort(), ["index.json", "part-00001.zip"]);
  const index = JSON.parse(h.files["index.json"]);
  assert.equal(index.parts, 1);
  assert.equal(index.events, 1);
  assert.equal(index.scannedEvents, 4);
  assert.equal(index.filter.categoryExcluded, 3);
  assert.equal(index.filter.exported, 1);
  assert.equal(h.buildCalls.length, 1);
  assert.equal(h.buildCalls[0].r.length, 1);
  assert.equal(h.buildCalls[0].r[0].category, "dom");
  assert.match(h.progress.textContent, /1 parça kaydedildi\. Toplam 1 olay/);
});

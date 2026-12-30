(function(g) {
  "use strict";
  const DEFAULTS = {
    network: true, navigation: true, dom: true, scripts: true, performance: true,
    errors: true, storage: true, appState: true, console: true,
    styles: true, images: true, animations: true, screenshots: true,
    storageValues: true, cookies: true, httpBodies: true,
    formValues: true, frameworkState: true, indexedDb: true, extendedStorage: true,
    htmlSnapshot: true, captureMode: "klon"
  };
  // Capture profiles only change size/time budgets; feature checkboxes stay independent.
  const CAPTURE_MODES = {
    hafif: {
      idb: { dbs: 15, debugDbs: 6, stores: 15, indexes: 24, timeoutMs: 1500, anyTimeoutMs: 2000, rowChars: 4000,
        debug: { rows: 60, bytes: 40000 }, any: { rows: 150, bytes: 80000 }, ser: { nodes: 1200, string: 4000, array: 150, keys: 100 } },
      cache: { caches: 15, entries: 100, perCache: 50, entryChars: 4000, totalChars: 40000 },
      opfs: { entries: 80, depth: 6, fileChars: 4000, totalChars: 40000, maxFile: 250000 },
      dom: { htmlMax: 150000, nodes: 800 },
      extTimeoutMs: 3000,
      framework: { components: 60, hooks: 12, propsBudget: 800, hookBudget: 300, stateBudget: 1400, snapshotMax: 24000, intervalMs: 6000, nextDataMax: 30000 }
    },
    dengeli: {
      idb: { dbs: 40, debugDbs: 12, stores: 24, indexes: 40, timeoutMs: 2500, anyTimeoutMs: 3000, rowChars: 8000,
        debug: { rows: 120, bytes: 80000 }, any: { rows: 400, bytes: 160000 }, ser: { nodes: 2500, string: 6000, array: 300, keys: 200 } },
      cache: { caches: 30, entries: 150, perCache: 80, entryChars: 6000, totalChars: 60000 },
      opfs: { entries: 150, depth: 8, fileChars: 6000, totalChars: 80000, maxFile: 500000 },
      dom: { htmlMax: 300000, nodes: 1200 },
      extTimeoutMs: 5000,
      framework: { components: 120, hooks: 25, propsBudget: 1200, hookBudget: 500, stateBudget: 2200, snapshotMax: 48000, intervalMs: 4000, nextDataMax: 60000 }
    },
    derin: {
      idb: { dbs: 50, debugDbs: 16, stores: 40, indexes: 40, timeoutMs: 3200, anyTimeoutMs: 4000, rowChars: 12000,
        debug: { rows: 160, bytes: 120000 }, any: { rows: 600, bytes: 240000 }, ser: { nodes: 3600, string: 9000, array: 400, keys: 250 } },
      cache: { caches: 45, entries: 300, perCache: 140, entryChars: 12000, totalChars: 180000 },
      opfs: { entries: 250, depth: 10, fileChars: 12000, totalChars: 250000, maxFile: 1000000 },
      dom: { htmlMax: 400000, nodes: 1600 },
      extTimeoutMs: 7000,
      framework: { components: 180, hooks: 40, propsBudget: 1400, hookBudget: 700, stateBudget: 2400, snapshotMax: 72000, intervalMs: 3000, nextDataMax: 100000 }
    },
    klon: {
      idb: { dbs: 60, debugDbs: 20, stores: 60, indexes: 40, timeoutMs: 4000, anyTimeoutMs: 5000, rowChars: 16000,
        debug: { rows: 200, bytes: 160000 }, any: { rows: 800, bytes: 320000 }, ser: { nodes: 5000, string: 12000, array: 500, keys: 300 } },
      cache: { caches: 60, entries: 500, perCache: 200, entryChars: 16000, totalChars: 300000 },
      opfs: { entries: 400, depth: 12, fileChars: 16000, totalChars: 400000, maxFile: 2000000 },
      dom: { htmlMax: 500000, nodes: 2000 },
      extTimeoutMs: 10000,
      framework: { components: 240, hooks: 50, propsBudget: 1600, hookBudget: 900, stateBudget: 3000, snapshotMax: 96000, intervalMs: 2000, nextDataMax: 160000 }
    }
  };
  const CAPTURE_MODE_LIST = [
    { key: "hafif", label: "Hafif", hint: "Düşük boyut: HTML 150K, IndexedDB 15 DB, Cache 15, OPFS 80 giriş, framework 60 bileşen." },
    { key: "dengeli", label: "Dengeli", hint: "Orta ayrıntı: HTML 300K, IndexedDB 40 DB, Cache 30, OPFS 150 giriş, framework 120 bileşen." },
    { key: "derin", label: "Derin", hint: "Yüksek ayrıntı: HTML 400K, IndexedDB 50 DB, Cache 45, OPFS 250 giriş, framework 180 bileşen." },
    { key: "klon", label: "Tam / Klon (varsayılan)", hint: "En yüksek: HTML 500K, IndexedDB 60 DB, Cache 60, OPFS 400 giriş, framework 240 bileşen. Klonlama/derin inceleme için." }
  ];
  const captureMode = input => typeof input === "string" && Object.prototype.hasOwnProperty.call(CAPTURE_MODES, input) ? input : DEFAULTS.captureMode;
  const mode = key => CAPTURE_MODES[captureMode(key)];
  const SENSITIVE_OPTIONS = ["storageValues", "cookies", "httpBodies", "formValues", "frameworkState", "indexedDb", "extendedStorage", "htmlSnapshot"];
  const hasSensitive = options => SENSITIVE_OPTIONS.some(k => options?.[k] === true);
  const SENSITIVE = /pass(word)?|passwd|secret|token|authorization|auth[_-]?key|api[_-]?key|cookie|session[_-]?id|credential|private[_-]?key|csrf|bearer|refresh|card(number)?|cvv|email|phone|address|ssn|iban|jwt/i;

  const isLoopback = origin => {
    try { return ["localhost","127.0.0.1"].includes(new URL(origin).hostname); } catch (_) { return false; }
  };
  function parseOrigin(input) {
    const u = new URL(input.trim());
    if (!["http:","https:"].includes(u.protocol) || u.username || u.password ||
        u.hostname.includes("*") || u.origin === "null") throw new Error("Geçerli bir HTTP(S) adresi girin.");
    return u.origin;
  }
  function hostPattern(origin) { const u = new URL(origin); return u.protocol + "//" + u.hostname + "/*"; }
  function safeUrl(raw, origin) {
    try {
      const u = new URL(raw, origin);
      if (!["http:", "https:", "ws:", "wss:"].includes(u.protocol)) return "[diğer kaynak]";
      const same = u.origin === origin || (u.protocol === "ws:" && "http://" + u.host === origin) || (u.protocol === "wss:" && "https://" + u.host === origin);
      if (!same) return u.origin + "/[harici]";
      let hideNext=false;
      const p = u.pathname.split("/").map(x => {
        let dec; try { dec = decodeURIComponent(x); } catch (_) { return "[kodlanmış]"; }
        const previous=hideNext; hideNext=SENSITIVE.test(dec);
        return previous || hideNext || /@|%|^[0-9]+$|^[0-9a-f-]{16,}$|^[A-Za-z0-9_-]{35,}$/i.test(dec) || dec.length > 80 ? "[maskeli]" : x;
      }).join("/");
      return u.origin + p;
    } catch (_) { return "[geçersiz URL]"; }
  }
  function safeKey(v) {
    const s = String(v);
    return SENSITIVE.test(s) || /@|\s/.test(s) || s.length > 80 ? "[maskeli anahtar]" : s;
  }
  function safeDiagnostic(v, depth=0, seen=new WeakSet()) {
    if (depth > 5) return "[derinlik sınırı]";
    if (v === null || typeof v === "boolean") return v;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "string") {
      if (/\bBearer\s|eyJ[A-Za-z0-9_-]{10,}\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|[A-Za-z0-9_-]{35,}/i.test(v)) return "[maskeli değer]";
      return v.slice(0, 180);
    }
    if (typeof v !== "object") return "[desteklenmiyor]";
    if (seen.has(v)) return "[döngü]";
    seen.add(v);
    if (Array.isArray(v)) return v.slice(0, 50).map(x=>safeDiagnostic(x,depth+1,seen));
    const out = Object.create(null);
    for (const k of Object.keys(v).slice(0,50)) {
      if (SENSITIVE.test(k) || safeKey(k) !== k || ["__proto__","constructor","prototype"].includes(k)) continue;
      out[k] = safeDiagnostic(v[k], depth+1, seen);
    }
    return out;
  }
  function options(input) {
    const out = {...DEFAULTS};
    for (const k of Object.keys(out)) if (typeof out[k] === "boolean" && typeof input?.[k] === "boolean") out[k] = input[k];
    out.captureMode = captureMode(input?.captureMode);
    return out;
  }
  const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function scopes(first,more=[]){
    return [...new Set([first,...more].filter(x=>typeof x==="string"&&x.trim()).map(parseOrigin))];
  }
  g.BBTR={scopes,DEFAULTS,CAPTURE_MODES,CAPTURE_MODE_LIST,captureMode,mode,SENSITIVE_OPTIONS,hasSensitive,SENSITIVE, isLoopback,parseOrigin,hostPattern,safeUrl,safeKey,safeDiagnostic,options,escapeHtml};
})(globalThis);

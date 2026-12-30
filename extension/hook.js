(() => {
  "use strict";
  // Runs in the page's MAIN world. What it records is controlled by the content script via "bbtr:page-config".
  if (window.__BBTR_HOOK_V1__) return;
  window.__BBTR_HOOK_V1__ = true;
  const MAX = 262144;
  const FW_FIELDS = ["components", "hooks", "propsBudget", "hookBudget", "stateBudget", "snapshotMax", "intervalMs", "nextDataMax"];
  const config = {
    httpBodies: false, storageValues: false, console: false, frameworkState: false,
    framework: { components: 240, hooks: 50, propsBudget: 1600, hookBudget: 900, stateBudget: 3000, snapshotMax: 96000, intervalMs: 2000, nextDataMax: 160000 }
  };
  window.addEventListener("bbtr:page-config", e => {
    try {
      const d = JSON.parse(e.detail);
      if (d && typeof d === "object") {
        config.httpBodies = d.httpBodies === true;
        config.storageValues = d.storageValues === true;
        config.console = d.console === true;
        if (d.framework && typeof d.framework === "object") {
          for (const k of FW_FIELDS) {
            const v = Number(d.framework[k]);
            if (Number.isFinite(v) && v > 0) config.framework[k] = k === "intervalMs" ? Math.max(200, v) : Math.min(v, 10000000);
          }
        }
        const nextFramework = d.frameworkState === true;
        if (nextFramework !== config.frameworkState) {
          config.frameworkState = nextFramework;
          if (nextFramework) startFramework(); else stopFramework();
        }
      }
    } catch (_) {}
  });
  const emit = data => { try { window.dispatchEvent(new CustomEvent("bbtr:page-hook", { detail: JSON.stringify(data) })); } catch (_) {} };
  const bodyFields = (prefix, raw) => {
    if (raw == null) return {};
    let text;
    try { text = String(raw); } catch (_) { return {}; }
    if (text.length > MAX) return { [prefix]: text.slice(0, MAX), [prefix + "Truncated"]: true, [prefix + "Length"]: text.length };
    return { [prefix]: text };
  };
  const binarySize = value => {
    try {
      if (value == null) return null;
      if (typeof value.size === "number") return value.size;
      if (typeof value.byteLength === "number") return value.byteLength;
    } catch (_) {}
    return null;
  };
  const headersToObject = h => {
    const out = {};
    try { if (h && typeof h.forEach === "function") h.forEach((value, name) => { out[name] = String(value); }); } catch (_) {}
    return out;
  };
  const textType = ct => !ct || /json|text|xml|javascript|ecmascript|x-www-form-urlencoded|graphql|html|csv|yaml/i.test(ct);
  const bodyToText = body => {
    if (body == null) return null;
    try {
      if (typeof body === "string") return body;
      if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) return body.toString();
      if (typeof FormData !== "undefined" && body instanceof FormData) {
        const out = {};
        for (const [k, v] of body.entries()) out[k] = typeof v === "string" ? v : "[dosya] " + (v && v.name ? v.name : "");
        return JSON.stringify(out);
      }
      if (typeof Blob !== "undefined" && body instanceof Blob) return body.text();
      if (typeof ArrayBuffer !== "undefined" && (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) {
        try { return new TextDecoder().decode(body); } catch (_) { return null; }
      }
    } catch (_) {}
    return null;
  };

  // --- Console ---
  const MASK = /\bBearer\s+[A-Za-z0-9._~+\/-]+/gi;
  const maskSecrets = value => String(value)
    .replace(MASK, "Bearer [maskeli]")
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[jwt]")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[eposta]")
    .replace(/[A-Za-z0-9_-]{35,}/g, "[maskeli]");
  const formatArg = arg => {
    if (typeof arg === "string") return arg;
    if (typeof arg === "undefined") return "undefined";
    if (typeof arg === "symbol" || typeof arg === "bigint") return String(arg);
    if (arg instanceof Error) return arg.name + ": " + arg.message;
    if (arg && typeof arg === "object") {
      try {
        const seen = new WeakSet();
        return JSON.stringify(arg, (k, v) => {
          if (v && typeof v === "object") { if (seen.has(v)) return "[döngü]"; seen.add(v); }
          return v;
        });
      } catch (_) { return Object.prototype.toString.call(arg); }
    }
    return String(arg);
  };
  try {
    for (const level of ["log", "info", "warn", "error", "debug"]) {
      const original = console[level];
      if (typeof original !== "function") continue;
      console[level] = function (...args) {
        try {
          if (config.console) {
            let text = "";
            try { text = args.map(formatArg).join(" "); } catch (_) {}
            emit({ type: "console", level, text: maskSecrets(text).slice(0, 2000), at: Date.now() });
          }
        } catch (_) {}
        return original.apply(console, args);
      };
    }
  } catch (_) {}

  // --- fetch ---
  if (typeof window.fetch === "function") {
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      if (!config.httpBodies) return origFetch.apply(this, arguments);
      const startedAt = Date.now();
      const meta = { method: "GET", url: "", requestHeaders: {}, requestBodyPromise: null };
      try {
        const isRequest = typeof Request !== "undefined" && input instanceof Request;
        const rawUrl = isRequest ? input.url : String(input);
        const headers = new Headers(init && init.headers != null ? init.headers : (isRequest ? input.headers : undefined));
        meta.url = new URL(rawUrl, location.href).href;
        meta.method = String((init && init.method) || (isRequest ? input.method : "GET")).toUpperCase();
        meta.requestHeaders = headersToObject(headers);
        if (init && "body" in init) meta.requestBodyPromise = Promise.resolve(bodyToText(init.body));
        else if (isRequest && input.body != null) meta.requestBodyPromise = Promise.resolve().then(() => input.clone().text()).catch(() => null);
      } catch (_) {}
      const finish = (res, err) => {
        Promise.resolve(meta.requestBodyPromise).catch(() => null).then(requestBody => {
          const data = { type: "http", transport: "fetch", method: meta.method, url: meta.url, requestHeaders: meta.requestHeaders, durationMs: Date.now() - startedAt };
          if (requestBody != null) Object.assign(data, bodyFields("requestBody", requestBody));
          if (err) {
            data.error = String(err && err.message ? err.message : err).slice(0, 200);
            emit(data);
            return;
          }
          data.status = res.status;
          data.responseHeaders = headersToObject(res.headers);
          const ct = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
          data.responseType = ct || null;
          if (!textType(ct)) { data.responseBodySkipped = "binary"; emit(data); return; }
          let clone;
          try { clone = res.clone(); } catch (_) { emit(data); return; }
          Promise.resolve().then(() => clone.text()).then(text => {
            Object.assign(data, bodyFields("responseBody", text));
            emit(data);
          }).catch(() => emit(data));
        });
      };
      let promise;
      try { promise = origFetch.apply(this, arguments); }
      catch (err) { finish(null, err); throw err; }
      return promise.then(res => { finish(res, null); return res; }, err => { finish(null, err); throw err; });
    };
  }

  // --- XMLHttpRequest ---
  if (typeof window.XMLHttpRequest === "function") {
    const XP = window.XMLHttpRequest.prototype;
    const xhrOpen = XP.open, xhrSend = XP.send, xhrSetHeader = XP.setRequestHeader;
    XP.open = function (method, url) {
      if (config.httpBodies) {
        try {
          this.__bbtr = { method: String(method).toUpperCase(), url: new URL(String(url), location.href).href, requestHeaders: {}, startedAt: Date.now() };
        } catch (_) { this.__bbtr = null; }
      } else {
        try { this.__bbtr = null; } catch (_) {}
      }
      return xhrOpen.apply(this, arguments);
    };
    XP.setRequestHeader = function (name, value) {
      try { if (this.__bbtr) this.__bbtr.requestHeaders[String(name)] = String(value); } catch (_) {}
      return xhrSetHeader.apply(this, arguments);
    };
    XP.send = function (body) {
      const meta = this.__bbtr;
      if (meta) {
        const requestBodyPromise = Promise.resolve().then(() => bodyToText(body)).catch(() => null);
        this.addEventListener("loadend", () => {
          requestBodyPromise.then(requestBody => {
            try {
              const data = { type: "http", transport: "xhr", method: meta.method, url: meta.url, requestHeaders: meta.requestHeaders, status: this.status, durationMs: Date.now() - meta.startedAt };
              if (requestBody != null) Object.assign(data, bodyFields("requestBody", requestBody));
              data.responseHeaders = {};
              try {
                for (const line of String(this.getAllResponseHeaders() || "").trim().split(/[\r\n]+/)) {
                  const i = line.indexOf(":");
                  if (i > 0) data.responseHeaders[line.slice(0, i).trim()] = line.slice(i + 1).trim();
                }
              } catch (_) {}
              let text = null;
              try {
                if (this.responseType === "" || this.responseType === "text") text = this.responseText;
                else if (this.responseType === "json") text = JSON.stringify(this.response);
                else if (this.responseType === "blob" && this.response && typeof this.response.text === "function") {
                  this.response.text().then(t => { Object.assign(data, bodyFields("responseBody", t)); emit(data); }).catch(() => emit(data));
                  return;
                } else data.responseBodySkipped = this.responseType || "binary";
              } catch (_) {}
              if (text != null) Object.assign(data, bodyFields("responseBody", text));
              if (this.status === 0) data.error = "network-error";
              emit(data);
            } catch (_) {}
          });
        });
      }
      return xhrSend.apply(this, arguments);
    };
  }

  // --- WebSocket ---
  if (typeof window.WebSocket === "function" && typeof Proxy === "function") {
    const OrigWS = window.WebSocket;
    const wsMeta = new WeakMap();
    try {
      const wsSend = OrigWS.prototype.send;
      OrigWS.prototype.send = function (data) {
        const meta = wsMeta.get(this);
        if (meta && config.httpBodies) {
          try {
            const base = { type: "ws", url: meta.url, direction: "send", at: Date.now() };
            if (typeof data === "string") Object.assign(base, bodyFields("data", data));
            else { base.binary = true; base.size = binarySize(data); }
            emit(base);
          } catch (_) {}
        }
        return wsSend.apply(this, arguments);
      };
    } catch (_) {}
    window.WebSocket = new Proxy(OrigWS, {
      construct(target, args, newTarget) {
        const ws = Reflect.construct(target, args, newTarget);
        try {
          let href = String(args[0]);
          try {
            const u = new URL(href, location.href);
            if (u.protocol === "http:") u.protocol = "ws:";
            else if (u.protocol === "https:") u.protocol = "wss:";
            href = u.href;
          } catch (_) {}
          const meta = { url: href, startedAt: Date.now() };
          wsMeta.set(ws, meta);
          ws.addEventListener("open", () => { if (config.httpBodies) emit({ type: "ws", url: href, direction: "open", durationMs: Date.now() - meta.startedAt, at: Date.now() }); });
          ws.addEventListener("message", ev => {
            if (!config.httpBodies) return;
            const base = { type: "ws", url: href, direction: "receive", at: Date.now() };
            if (typeof ev.data === "string") Object.assign(base, bodyFields("data", ev.data));
            else { base.binary = true; base.size = binarySize(ev.data); }
            emit(base);
          });
          ws.addEventListener("close", ev => { if (config.httpBodies) emit({ type: "ws", url: href, direction: "close", code: ev.code, reason: String(ev.reason || "").slice(0, 200), clean: !!ev.wasClean, at: Date.now() }); });
          ws.addEventListener("error", () => { if (config.httpBodies) emit({ type: "ws", url: href, direction: "error", at: Date.now() }); });
        } catch (_) {}
        return ws;
      }
    });
  }

  // --- EventSource (SSE) ---
  if (typeof window.EventSource === "function" && typeof Proxy === "function") {
    const OrigES = window.EventSource;
    window.EventSource = new Proxy(OrigES, {
      construct(target, args, newTarget) {
        const es = Reflect.construct(target, args, newTarget);
        try {
          let href = String(args[0]);
          try { href = new URL(href, location.href).href; } catch (_) {}
          const startedAt = Date.now();
          es.addEventListener("open", () => { if (config.httpBodies) emit({ type: "sse", url: href, direction: "open", durationMs: Date.now() - startedAt, at: Date.now() }); });
          es.addEventListener("message", ev => {
            if (!config.httpBodies) return;
            const base = { type: "sse", url: href, direction: "receive", event: "message", at: Date.now() };
            Object.assign(base, bodyFields("data", ev.data));
            emit(base);
          });
          es.addEventListener("error", () => { if (config.httpBodies) emit({ type: "sse", url: href, direction: es.readyState === 2 ? "closed" : "error", readyState: es.readyState, at: Date.now() }); });
        } catch (_) {}
        return es;
      }
    });
  }

  // --- navigator.sendBeacon ---
  if (typeof navigator.sendBeacon === "function") {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    try {
      navigator.sendBeacon = function (url, data) {
        if (config.httpBodies) {
          try {
            const startedAt = Date.now();
            let href = String(url);
            try { href = new URL(href, location.href).href; } catch (_) {}
            Promise.resolve().then(() => bodyToText(data)).catch(() => null).then(requestBody => {
              const payload = { type: "http", transport: "beacon", method: "POST", url: href, requestHeaders: {}, durationMs: Date.now() - startedAt, status: 0 };
              if (requestBody != null) Object.assign(payload, bodyFields("requestBody", requestBody));
              emit(payload);
            });
          } catch (_) {}
        }
        return origBeacon(url, data);
      };
    } catch (_) {}
  }

  // --- Framework state (React / Vue / Angular), only when frameworkState is on ---
  const FW_SKIP = new Set(["__proto__", "constructor", "prototype", "return", "child", "sibling", "alternate", "stateNode", "_owner", "ref", "updateQueue", "dependencies", "_debugOwner", "_debugSource", "owner", "vnode", "component", "subTree", "parent", "appContext", "provides", "ids", "root", "ctx", "attrs", "slots", "emit", "exposed", "exposeProxy", "withProxy", "proxy", "render", "ssrRender", "suspense", "effects", "prov", "accessCache", "type", "parentComponent", "subTree", "update", "next", "job", "scope", "renderCache", "memo", "cache", "components", "directives", "filters", "_componentTag", "$options", "$parent", "$root", "$children", "$refs", "$vnode", "$el", "$attrs", "$listeners", "$slots", "$scopedSlots", "_renderProxy", "_self", "_watcher", "_watchers", "_events", "_vnode", "_staticTrees", "$createElement", "$nextTick", "$forceUpdate", "$destroy", "$mount", "$emit", "$on", "$off", "$once", "$watch", "$set", "$delete"]);
  const fwShort = (v, max = 500) => { let s = ""; try { s = typeof v === "string" ? v : String(v); } catch (_) { return "[okunamadı]"; } return s.length > max ? s.slice(0, max) + "…" : s; };
  function fwDescribe(value, depth, seen, budget, maxDepth) {
    if (budget.left <= 0 || depth > maxDepth) return "[sınır]";
    if (value === null) return null;
    const t = typeof value;
    if (t === "string") { const s = value.length > 500 ? value.slice(0, 500) + "…" : value; budget.left -= s.length + 2; return s; }
    if (t === "number" || t === "boolean") { budget.left -= 8; return value; }
    if (t === "undefined") return "[undefined]";
    if (t === "bigint") { const s = String(value) + "n"; budget.left -= s.length; return s; }
    if (t === "symbol") { const s = String(value); budget.left -= s.length; return s; }
    if (t === "function") { const s = "[function" + (value.name ? ":" + value.name : "") + "]"; budget.left -= s.length + 2; return s; }
    if (t !== "object") return String(value);
    if (value instanceof Date) { const s = isNaN(value.getTime()) ? "[geçersiz tarih]" : value.toISOString(); budget.left -= s.length; return s; }
    if (value instanceof RegExp) { const s = String(value); budget.left -= s.length; return s; }
    if (typeof Node !== "undefined" && value instanceof Node) { const s = "[DOM " + value.nodeName + "]"; budget.left -= s.length; return s; }
    if (value === window) return "[Window]";
    try { if (value.__v_isRef === true && "value" in value) { if (seen.has(value)) return "[döngü]"; seen.add(value); return fwDescribe(value.value, depth, seen, budget, maxDepth); } } catch (_) {}
    if (seen.has(value)) return "[döngü]";
    seen.add(value);
    try { if (typeof value.then === "function" && typeof value.catch === "function") return "[Promise]"; } catch (_) {}
    try {
      if (value instanceof Map) {
        const out = []; let n = 0;
        for (const [k, v] of value) { if (n++ >= 30 || budget.left <= 0) { out.push("[kesildi]"); break; } out.push([fwDescribe(k, depth + 1, seen, budget, maxDepth), fwDescribe(v, depth + 1, seen, budget, maxDepth)]); }
        budget.left -= 10; return out;
      }
      if (value instanceof Set) {
        const out = []; let n = 0;
        for (const v of value) { if (n++ >= 30 || budget.left <= 0) { out.push("[kesildi]"); break; } out.push(fwDescribe(v, depth + 1, seen, budget, maxDepth)); }
        budget.left -= 10; return out;
      }
    } catch (_) {}
    if (Array.isArray(value)) {
      const out = []; const len = Math.min(value.length, 40);
      for (let i = 0; i < len; i++) { if (budget.left <= 0) { out.push("[kesildi]"); break; } let v; try { v = value[i]; } catch (_) { v = "[okunamadı]"; } out.push(fwDescribe(v, depth + 1, seen, budget, maxDepth)); }
      if (value.length > len) out.push("[+" + (value.length - len) + "]");
      budget.left -= out.length * 2; return out;
    }
    const out = {}; let count = 0;
    let keys = []; try { keys = Object.keys(value); } catch (_) { return "[okunamadı]"; }
    for (const k of keys) {
      if (count >= 60 || budget.left <= 0) { out["…"] = "kesildi"; break; }
      if (k.startsWith("__") || FW_SKIP.has(k)) continue;
      let v; try { v = value[k]; } catch (_) { v = "[okunamadı]"; }
      out[k] = fwDescribe(v, depth + 1, seen, budget, maxDepth);
      count++; budget.left -= k.length + 4;
    }
    return out;
  }
  function fwName(type) {
    if (!type) return null;
    if (typeof type === "string") return type;
    if (typeof type === "function") return type.displayName || type.name || null;
    if (typeof type === "object") {
      if (type.displayName) return fwShort(type.displayName, 100);
      if (type.render) { const n = type.render.displayName || type.render.name; if (n) return fwShort(n, 100); }
      if (type.type) return fwName(type.type);
      if (type._result && type._result.displayName) return fwShort(type._result.displayName, 100);
    }
    return null;
  }
  function fwTrim(snap, max = 48000) {
    try {
      let guard = 0;
      while (JSON.stringify(snap).length > max && snap.components && snap.components.length > 1 && guard++ < 8) {
        snap.components = snap.components.slice(0, Math.max(1, Math.floor(snap.components.length / 2)));
        snap.truncated = true;
      }
    } catch (_) {}
    return snap;
  }
  function hookKind(ms) {
    if (ms && typeof ms === "object" && typeof ms.create === "function") return "effect";
    if (ms && typeof ms === "object" && "current" in ms) return "ref";
    if (Array.isArray(ms) && ms.length === 2 && Array.isArray(ms[1])) return typeof ms[0] === "function" ? "callback" : "memo";
    return "state";
  }
  function captureReact() {
    const F = config.framework;
    const els = document.querySelectorAll("*");
    let fiber = null;
    for (let i = 0; i < els.length && i < 2500 && !fiber; i++) {
      for (const k in els[i]) {
        if (!k.startsWith("__reactContainer$") && !k.startsWith("__reactFiber$")) continue;
        let f = els[i][k];
        try {
          if (f && f.tag !== 3 && f.stateNode && f.stateNode.current) f = f.stateNode.current;
          if (f && f.tag === 3 && f.child) f = f.child;
          if (f && typeof f.tag === "number") fiber = f;
        } catch (_) {}
        if (fiber) break;
      }
    }
    if (!fiber) return null;
    let guard = 0; while (fiber.return && guard++ < 500) fiber = fiber.return;
    const components = []; let visited = 0, truncated = false;
    const stack = [{ fiber, depth: 0 }];
    while (stack.length) {
      const item = stack.pop(); const cur = item.fiber; if (!cur) continue;
      if (visited++ > 2000 || item.depth > 45) { truncated = true; continue; }
      const tag = cur.tag;
      if (tag === 0 || tag === 1 || tag === 11 || tag === 14 || tag === 15) {
        const name = fwName(cur.type || cur.elementType);
        if (name && components.length < F.components) {
          const entry = { name: fwShort(name, 100), depth: item.depth };
          if (cur.key != null) entry.key = fwShort(cur.key, 80);
          const props = cur.memoizedProps;
          if (props && typeof props === "object") entry.props = fwDescribe(props, 0, new WeakSet(), { left: F.propsBudget }, 4);
          if (tag === 1 && cur.memoizedState && typeof cur.memoizedState === "object") entry.state = fwDescribe(cur.memoizedState, 0, new WeakSet(), { left: F.stateBudget }, 4);
          else if (tag !== 1) {
            const hooks = [], hookKinds = []; let h = cur.memoizedState, hi = 0;
            const maxWalk = Math.max(80, F.hooks * 4);
            while (h && hi++ < maxWalk && hooks.length < F.hooks) {
              const ms = h.memoizedState;
              try { hookKinds.push(hookKind(ms)); if (ms && typeof ms === "object" && typeof ms.create === "function") hooks.push("[effect]"); else hooks.push(fwDescribe(ms, 0, new WeakSet(), { left: F.hookBudget }, 3)); } catch (_) { hooks.push("[okunamadı]"); hookKinds.push("state"); }
              h = h.next;
            }
            if (hooks.length) { entry.hooks = hooks; entry.hookKinds = hookKinds; }
          }
          components.push(entry);
        } else if (name) truncated = true;
      }
      if (cur.sibling) stack.push({ fiber: cur.sibling, depth: item.depth });
      if (cur.child) stack.push({ fiber: cur.child, depth: item.depth + 1 });
    }
    if (!components.length) return null;
    return fwTrim({ framework: "react", url: fwShort(location.href, 500), components, truncated }, F.snapshotMax);
  }
  function captureVue2() {
    const F = config.framework;
    const els = document.querySelectorAll("*"); let root = null;
    for (let i = 0; i < els.length && i < 2500 && !root; i++) {
      const vm = els[i].__vue__;
      if (vm && typeof vm === "object" && vm.$options) {
        let r = vm, guard = 0; while (r.$parent && guard++ < 200) r = r.$parent;
        if (r.$options) root = r;
      }
    }
    if (!root) return null;
    const components = []; let truncated = false, visited = 0;
    const queue = [{ vm: root, depth: 0 }];
    while (queue.length) {
      const item = queue.shift(); if (++visited > 1500) { truncated = true; break; }
      const vm = item.vm; if (!vm) continue;
      const opts = vm.$options || {};
      if (components.length < F.components) {
        const entry = { name: fwShort(opts.name || opts._componentTag || (vm.$vnode && vm.$vnode.tag) || "VueComponent", 100), depth: item.depth };
        try { if (opts.props && vm.$props) entry.props = fwDescribe(vm.$props, 0, new WeakSet(), { left: F.propsBudget }, 4); } catch (_) {}
        try { if (vm.$data) entry.data = fwDescribe(vm.$data, 0, new WeakSet(), { left: F.stateBudget }, 4); } catch (_) {}
        try { if (vm === root && vm.$store && vm.$store.state) entry.store = fwDescribe(vm.$store.state, 0, new WeakSet(), { left: F.stateBudget }, 4); } catch (_) {}
        components.push(entry);
      } else truncated = true;
      for (const child of vm.$children || []) queue.push({ vm: child, depth: item.depth + 1 });
    }
    return fwTrim({ framework: "vue2", url: fwShort(location.href, 500), components, truncated }, F.snapshotMax);
  }
  function captureVue3() {
    const F = config.framework;
    const els = document.querySelectorAll("*"); const roots = [], seenRoots = new Set();
    for (let i = 0; i < els.length && i < 2500; i++) {
      let inst = null;
      try { inst = els[i].__vueParentComponent || (els[i].__vue_app__ && els[i].__vue_app__._instance); } catch (_) {}
      if (!inst || typeof inst !== "object") continue;
      let r = inst, guard = 0; try { while (r.parent && guard++ < 200) r = r.parent; } catch (_) { continue; }
      if (!seenRoots.has(r)) { seenRoots.add(r); roots.push(r); }
    }
    if (!roots.length) return null;
    const components = []; let truncated = false, visited = 0;
    const queue = roots.slice(0, 6).map(inst => ({ inst, depth: 0 })), queued = new Set(queue.map(x => x.inst));
    const push = (child, depth) => { if (child && typeof child === "object" && !queued.has(child)) { queued.add(child); queue.push({ inst: child, depth }); } };
    const walkVNode = (vnode, depth, depth0) => {
      if (!vnode || typeof vnode !== "object" || depth0 > 25) return;
      if (vnode.component) push(vnode.component, depth + 1);
      if (Array.isArray(vnode.children)) for (const c of vnode.children) if (c && typeof c === "object") walkVNode(c, depth, depth0 + 1);
      if (vnode.suspense) { if (vnode.suspense.activeBranch) walkVNode(vnode.suspense.activeBranch, depth, depth0 + 1); if (vnode.suspense.pendingBranch) walkVNode(vnode.suspense.pendingBranch, depth, depth0 + 1); }
      if (Array.isArray(vnode.dynamicChildren)) for (const c of vnode.dynamicChildren) if (c && typeof c === "object") walkVNode(c, depth, depth0 + 1);
    };
    while (queue.length) {
      const item = queue.shift(); if (++visited > 1500) { truncated = true; break; }
      const inst = item.inst; if (!inst) continue;
      if (components.length < F.components) {
        const type = inst.type || {};
        const entry = { name: fwShort(type.name || type.__name || "Component", 100), depth: item.depth };
        try { if (inst.props && Object.keys(inst.props).length) entry.props = fwDescribe(inst.props, 0, new WeakSet(), { left: F.propsBudget }, 4); } catch (_) {}
        try {
          const state = {};
          if (inst.setupState && Object.keys(inst.setupState).length) state.setup = inst.setupState;
          if (inst.data && Object.keys(inst.data).length) state.data = inst.data;
          if (Object.keys(state).length) entry.state = fwDescribe(state, 0, new WeakSet(), { left: F.stateBudget }, 4);
        } catch (_) {}
        components.push(entry);
      } else truncated = true;
      try { walkVNode(inst.subTree, item.depth, 0); } catch (_) {}
    }
    if (!components.length) return null;
    return fwTrim({ framework: "vue3", url: fwShort(location.href, 500), components, truncated }, F.snapshotMax);
  }
  function captureAngular() {
    const F = config.framework;
    const ng = window.ng;
    if (!ng || typeof ng.getComponent !== "function") return null;
    const els = document.querySelectorAll("*"), components = []; let truncated = false;
    for (let i = 0; i < els.length && i < 2500; i++) {
      if (components.length >= F.components) { truncated = true; break; }
      let comp = null; try { comp = ng.getComponent(els[i]); } catch (_) {}
      if (!comp) continue;
      const entry = { name: fwShort(fwName(comp.constructor) || "AngularComponent", 100) };
      try { entry.state = fwDescribe(comp, 0, new WeakSet(), { left: F.stateBudget }, 4); } catch (_) {}
      components.push(entry);
    }
    return components.length ? fwTrim({ framework: "angular", url: fwShort(location.href, 500), components, truncated }, F.snapshotMax) : null;
  }
  function captureNext() {
    let el = null;
    try { el = document.getElementById?.("__NEXT_DATA__") || document.querySelector?.("#__NEXT_DATA__"); } catch (_) {}
    if (!el) return null;
    let raw = ""; try { raw = String(el.textContent || ""); } catch (_) { return null; }
    if (!raw.trim()) return null;
    const limit = Math.max(1, Number(config.framework.nextDataMax) || 160000);
    const snap = { framework: "next", url: fwShort(location.href, 500), truncated: false };
    let parsed = null, parsedOk = false;
    try { parsed = JSON.parse(raw); parsedOk = true; } catch (_) {}
    if (parsedOk) {
      const desc = fwDescribe(parsed, 0, new WeakSet(), { left: limit }, 12);
      let serialized = ""; try { serialized = JSON.stringify(desc); } catch (_) {}
      if (serialized && serialized.length <= limit) snap.nextData = desc;
      else { snap.nextData = raw.slice(0, limit); snap.truncated = true; snap.preview = true; }
    } else {
      snap.nextData = raw.slice(0, limit);
    }
    if (raw.length > limit) snap.truncated = true;
    return snap;
  }
  function captureFrameworks() {
    const out = [];
    try { const s = captureReact(); if (s) out.push(s); } catch (_) {}
    try { const s = captureVue3(); if (s) out.push(s); } catch (_) {}
    try { const s = captureVue2(); if (s) out.push(s); } catch (_) {}
    try { const s = captureAngular(); if (s) out.push(s); } catch (_) {}
    try { const s = captureNext(); if (s) out.push(s); } catch (_) {}
    return out;
  }
  let fwInterval = null, fwQuick = [], fwLast = new Map();
  function fwTick() {
    if (!config.frameworkState) return;
    let snaps = [];
    try { snaps = captureFrameworks(); } catch (_) { return; }
    for (const snap of snaps) {
      let key = ""; try { key = JSON.stringify(snap); } catch (_) { continue; }
      if (fwLast.get(snap.framework) === key) continue;
      fwLast.set(snap.framework, key);
      emit({ type: "framework", ...snap, at: Date.now() });
    }
  }
  function stopFramework() {
    if (fwInterval) { clearInterval(fwInterval); fwInterval = null; }
    for (const t of fwQuick) clearTimeout(t);
    fwQuick = []; fwLast = new Map();
  }
  function startFramework() {
    stopFramework();
    fwQuick = [setTimeout(fwTick, 500), setTimeout(fwTick, 1600), setTimeout(fwTick, 3500)];
    fwInterval = setInterval(fwTick, Math.max(200, Number(config.framework.intervalMs) || 4000));
  }

  // --- Web Storage (only when storageValues is on) ---
  try {
    const SP = window.Storage && window.Storage.prototype;
    if (SP) {
      const areaOf = self => { try { return self === window.localStorage ? "local" : self === window.sessionStorage ? "session" : null; } catch (_) { return null; } };
      const setItem = SP.setItem, removeItem = SP.removeItem, clear = SP.clear;
      if (setItem) SP.setItem = function (key, value) {
        if (!config.storageValues) return setItem.apply(this, arguments);
        let old = null;
        try { old = this.getItem(key); } catch (_) {}
        const result = setItem.apply(this, arguments);
        try { emit({ type: "storage-change", area: areaOf(this), key: String(key), old, new: String(value) }); } catch (_) {}
        return result;
      };
      if (removeItem) SP.removeItem = function (key) {
        if (!config.storageValues) return removeItem.apply(this, arguments);
        let old = null;
        try { old = this.getItem(key); } catch (_) {}
        const result = removeItem.apply(this, arguments);
        try { emit({ type: "storage-change", area: areaOf(this), key: String(key), old, new: null }); } catch (_) {}
        return result;
      };
      if (clear) SP.clear = function () {
        if (!config.storageValues) return clear.apply(this, arguments);
        const old = {};
        try { for (let i = 0; i < this.length; i++) { const k = this.key(i); if (k !== null) old[k] = this.getItem(k); } } catch (_) {}
        const result = clear.apply(this, arguments);
        try {
          const area = areaOf(this);
          for (const k of Object.keys(old)) emit({ type: "storage-change", area, key: k, old: old[k], new: null });
        } catch (_) {}
        return result;
      };
    }
  } catch (_) {}
})();

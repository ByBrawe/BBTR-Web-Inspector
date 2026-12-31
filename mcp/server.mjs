#!/usr/bin/env node
// BBTR Web Inspector MCP server (stdio, newline-delimited JSON-RPC 2.0, zero dependencies).
// Lets AI agents open, query and passively security-audit BBTR archive files on the local machine.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { loadArchive, archiveMeta, listCategories, ArchiveError } from "./lib/archive.mjs";
import { auditArchive, listAuditRules, SEVERITIES, maskValue } from "./lib/audit.mjs";
import { normalizeLang, isSupportedLang, LANGUAGE_CODES, languageInfo } from "./lib/i18n.mjs";
import { renderReport, toMarkdown } from "./lib/report.mjs";

const SERVER_INFO = { name: "bbtr-web-inspector", version: "8.3.0" };
const SUPPORTED_PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const DEFAULT_PROTOCOL = "2025-06-18";
const SENSITIVE_OPTIONS = ["storageValues", "cookies", "httpBodies", "formValues", "frameworkState", "indexedDb", "extendedStorage", "htmlSnapshot"];

const INSTRUCTIONS = `BBTR Web Inspector MCP server v8.3.0: offline tools for analyzing session archives (.zip exported by the BBTR Web Inspector extension, or an extracted archive folder).

Typical workflow:
1. bbtr_open_archive — inspect session metadata, options, categories and files.
2. bbtr_security_audit — run the passive security audit (lang: one of ${LANGUAGE_CODES.join(", ")}; default "en").
3. Drill down with bbtr_network, bbtr_storage, bbtr_forms, bbtr_framework, bbtr_query_events and bbtr_search to collect evidence for each finding.
4. bbtr_export_report — write a standalone HTML and/or Markdown report when the user asks for a file.

Safety and ethics: BBTR is for testing your own sites or sites you are explicitly authorized to assess. It is passive: tools only read local archive files, send no network requests and never exploit anything. Redact secrets before sharing outputs; storage/forms tools redact values unless includeValues=true is explicitly requested. Relative archive paths resolve against BBTR_ARCHIVE_DIR when set, otherwise the server working directory; absolute paths are recommended.`;

// ---------- helpers ----------
function expandHome(p) {
  const s = String(p).trim().replace(/^"|"$/g, "");
  if (s === "~") return os.homedir();
  if (/^~[\\/]/.test(s)) return path.join(os.homedir(), s.slice(2));
  return s;
}

function resolveUserPath(p) {
  const s = expandHome(p);
  if (path.isAbsolute(s)) return path.resolve(s);
  const base = process.env.BBTR_ARCHIVE_DIR ? expandHome(process.env.BBTR_ARCHIVE_DIR) : process.cwd();
  return path.resolve(base, s);
}

function archivePathArg(args) {
  if (typeof args?.archive !== "string" || !args.archive.trim()) throw new Error('"archive" must be a non-empty path to a BBTR archive ZIP or extracted folder.');
  return resolveUserPath(args.archive);
}

function reqString(args, name) {
  if (typeof args?.[name] !== "string" || !args[name].trim()) throw new Error(`"${name}" must be a non-empty string.`);
  return args[name];
}

function optString(args, name, allowed, fallback) {
  if (args?.[name] === undefined || args?.[name] === null) return fallback;
  const v = String(args[name]);
  if (allowed && !allowed.includes(v)) throw new Error(`"${name}" must be one of: ${allowed.join(", ")}.`);
  return v;
}

function optEnum(args, name, allowed, fallback) {
  if (args?.[name] === undefined || args?.[name] === null) return fallback;
  const v = String(args[name]).toLowerCase();
  if (!allowed.includes(v)) throw new Error(`"${name}" must be one of: ${allowed.join(", ")}.`);
  return v;
}

function optLang(args, name = "lang") {
  const raw = args?.[name];
  if (raw === undefined || raw === null || raw === "") return "en";
  if (!isSupportedLang(raw)) throw new Error(`"${name}" must be one of: ${LANGUAGE_CODES.join(", ")}.`);
  return normalizeLang(raw);
}

function optNumber(args, name, fallback, min, max) {
  if (args?.[name] === undefined || args?.[name] === null || args[name] === "") return fallback;
  const n = Number(args[name]);
  if (!Number.isFinite(n)) throw new Error(`"${name}" must be a finite number.`);
  return Math.min(max, Math.max(min, n));
}

function optInt(args, name, fallback, min, max) {
  return Math.floor(optNumber(args, name, fallback, min, max));
}

function optBool(args, name, fallback) {
  if (args?.[name] === undefined || args?.[name] === null) return fallback;
  return args[name] === true;
}

function truncate(s, max) {
  const str = String(s ?? "");
  return str.length > max ? str.slice(0, max) : str;
}

function redactUrl(raw) {
  if (typeof raw !== "string" || !raw) return raw;
  try {
    const u = new URL(raw);
    const sensitive = /^(?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|auth(?:orization)?|api[_-]?key|apikey|key|client[_-]?secret|secret|password|passwd|pwd|session(?:id|_id)?|sig(?:nature)?|credential|private[_-]?key)$/i;
    let changed = false;
    for (const [k] of [...u.searchParams]) {
      if (sensitive.test(k)) { u.searchParams.set(k, "[redacted]"); changed = true; }
    }
    if (u.username || u.password) { u.username = "redacted"; u.password = ""; changed = true; }
    return changed ? u.href : raw;
  } catch {
    return raw;
  }
}

function headerEntries(headers) {
  if (!headers) return [];
  if (Array.isArray(headers)) return headers.filter((h) => h && h.name != null).slice(0, 200).map((h) => [String(h.name), String(h.value ?? "")]);
  if (typeof headers === "object") return Object.entries(headers).slice(0, 200).map(([k, v]) => [String(k), Array.isArray(v) ? v.map(String).join(", ") : String(v ?? "")]);
  return [];
}

const SENSITIVE_HEADER_RE = /^(?:authorization|proxy-authorization|x-api-key|api-key|x-auth-token|x-access-token|x-goog-api-key|x-csrf-token|x-xsrf-token|cookie|set-cookie)$/i;

function sanitizeHeaders(headers, maxLen = 200) {
  if (Array.isArray(headers)) {
    return headerEntries(headers).map(([name, value]) => ({ name, value: SENSITIVE_HEADER_RE.test(name) ? "[redacted]" : truncate(value, maxLen) }));
  }
  const out = {};
  for (const [name, value] of headerEntries(headers)) out[name] = SENSITIVE_HEADER_RE.test(name) ? "[redacted]" : truncate(value, maxLen);
  return out;
}

function sanitizeCookie(c, includeValues, maxValueChars = 400) {
  if (!c || typeof c !== "object") return c;
  const out = {
    name: c.name ?? null,
    domain: c.domain ?? null,
    path: c.path ?? null,
    secure: c.secure === true,
    httpOnly: c.httpOnly === true,
    sameSite: c.sameSite ?? null,
    session: c.session === true,
    hostOnly: c.hostOnly === true,
    expirationDate: c.expirationDate ?? null
  };
  if (includeValues) {
    out.value = truncate(c.value, maxValueChars);
    if (typeof c.value === "string" && c.value.length > maxValueChars) out.valueTruncated = true;
  } else {
    out.value = "[redacted]";
  }
  return out;
}

function eventDataPreview(data, maxChars) {
  let s;
  try { s = JSON.stringify(data ?? null); } catch { s = '"[unserializable]"'; }
  if (s === undefined) s = "null";
  if (s.length > maxChars) return { preview: s.slice(0, maxChars), truncated: true, length: s.length };
  let parsed = data;
  try { parsed = JSON.parse(s); } catch {}
  return { value: parsed, truncated: false, length: s.length };
}

function compactEvent(e, maxChars) {
  const out = { id: e.id ?? null, at: e.at ?? null, tabId: e.tabId ?? null, category: e.category, kind: e.kind };
  const p = eventDataPreview(e.data, maxChars);
  if (p.truncated) { out.dataPreview = p.preview; out.dataTruncated = true; out.dataLength = p.length; }
  else out.data = p.value;
  return out;
}

function siteKey(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/\.$/, "");
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  if (parts.length >= 3 && parts.at(-1).length === 2 && ["co", "com", "net", "org", "gov", "edu", "ac"].includes(parts.at(-2))) return parts.slice(-3).join(".");
  return parts.slice(-2).join(".");
}

function hostOf(raw) {
  try { return new URL(raw).hostname.toLowerCase(); } catch { return null; }
}

function epochToIso(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? new Date(n).toISOString() : null;
}

// ---------- tools ----------
function toolOpenArchive(args) {
  const archive = loadArchive(archivePathArg(args));
  const meta = archiveMeta(archive);
  const options = meta.options || {};
  const sensitiveOptions = Object.fromEntries(SENSITIVE_OPTIONS.map((k) => [k, options[k] === true]));
  const categories = listCategories(archive).slice(0, 150);
  return {
    archive: meta.archive,
    kind: meta.kind,
    sessionId: meta.sessionId,
    origin: meta.origin,
    origins: meta.origins,
    startedAt: meta.startedAt,
    endedAt: meta.endedAt,
    durationMs: meta.durationMs,
    captureMode: meta.captureMode,
    eventCount: meta.eventCount,
    sessionCount: meta.sessionCount,
    dropped: meta.dropped,
    containsSensitiveData: Object.values(sensitiveOptions).some(Boolean),
    sensitiveOptions,
    options,
    frameworks: meta.frameworks,
    categories,
    files: meta.files.slice(0, 200),
    fileCount: meta.files.length,
    warnings: meta.warnings,
    hints: [
      "Run bbtr_security_audit for a passive security review of this archive.",
      "Use bbtr_network, bbtr_storage, bbtr_forms, bbtr_framework or bbtr_query_events to inspect details.",
      "Values in cookies/storage/forms are redacted unless includeValues=true is passed explicitly."
    ]
  };
}

function toolQueryEvents(args) {
  const archive = loadArchive(archivePathArg(args));
  const category = optString(args, "category", null, undefined);
  const kind = optString(args, "kind", null, undefined);
  const tabId = args?.tabId === undefined || args?.tabId === null ? undefined : optNumber(args, "tabId", undefined, -1e9, 1e9);
  const from = args?.from === undefined || args?.from === null ? undefined : optNumber(args, "from", undefined, -1e15, 1e15);
  const to = args?.to === undefined || args?.to === null ? undefined : optNumber(args, "to", undefined, -1e15, 1e15);
  const text = typeof args?.text === "string" && args.text.trim() ? args.text.trim().toLowerCase() : undefined;
  const limit = optInt(args, "limit", 25, 1, 200);
  const offset = optInt(args, "offset", 0, 0, 1e9);
  const maxChars = optInt(args, "maxChars", 400, 60, 8000);
  const matches = [];
  for (const e of archive.events) {
    if (category !== undefined && e.category !== category) continue;
    if (kind !== undefined && e.kind !== kind) continue;
    if (tabId !== undefined && Number(e.tabId) !== tabId) continue;
    if (from !== undefined && !(Number(e.at) >= from)) continue;
    if (to !== undefined && !(Number(e.at) <= to)) continue;
    if (text) {
      let hay = "";
      try { hay = JSON.stringify(e.data ?? ""); } catch {}
      if (!hay.toLowerCase().includes(text)) continue;
    }
    matches.push(e);
  }
  return {
    archive: archive.archivePath,
    total: matches.length,
    offset,
    limit,
    returned: matches.slice(offset, offset + limit).length,
    hasMore: offset + limit < matches.length,
    events: matches.slice(offset, offset + limit).map((e) => compactEvent(e, maxChars))
  };
}

function toolSearch(args) {
  const archive = loadArchive(archivePathArg(args));
  const query = reqString(args, "query");
  const needle = query.toLowerCase();
  let categories = args?.categories;
  if (typeof categories === "string") categories = [categories];
  if (categories !== undefined && !Array.isArray(categories)) throw new Error('"categories" must be an array of category names.');
  const cats = categories && categories.length ? new Set(categories.map(String)) : null;
  const limit = optInt(args, "limit", 20, 1, 100);
  const maxChars = optInt(args, "maxChars", 500, 80, 4000);
  const results = [];
  for (const e of archive.events) {
    if (cats && !cats.has(e.category)) continue;
    let s;
    try { s = JSON.stringify(e); } catch { continue; }
    if (!s.toLowerCase().includes(needle)) continue;
    const idx = s.toLowerCase().indexOf(needle);
    const item = compactEvent(e, maxChars);
    item.matchOffset = idx;
    if (item.dataTruncated && idx > maxChars) {
      item.dataPreview = "…" + s.slice(Math.max(0, idx - 100), idx - 100 + maxChars);
    }
    results.push(item);
    if (results.length >= limit) break;
  }
  return {
    archive: archive.archivePath,
    query,
    returned: results.length,
    limit,
    hasMore: results.length >= limit,
    note: "Search stops at limit; use bbtr_query_events with category/kind filters for exhaustive listing.",
    matches: results
  };
}

function toolNetwork(args) {
  const archive = loadArchive(archivePathArg(args));
  const mode = optEnum(args, "mode", ["requests", "exchanges", "errors", "slowest", "domains", "realtime"], "requests");
  const limit = optInt(args, "limit", mode === "slowest" ? 15 : 50, 1, 300);
  const offset = optInt(args, "offset", 0, 0, 1e9);
  const includeBodies = optBool(args, "includeBodies", false);
  const maxBodyChars = optInt(args, "maxBodyChars", 1000, 0, 20000);
  const origin = archive.session.origin || null;
  const originSite = origin ? siteKey(hostOf(origin) || "") : null;

  const starts = new Map();
  const merged = [];
  const exchanges = [];
  const realtime = [];
  let failedCount = 0, httpErrors = 0;
  for (const e of archive.events) {
    if (e.category !== "network") continue;
    const d = e.data && typeof e.data === "object" ? e.data : {};
    if (e.kind === "start") {
      starts.set(`${e.tabId}:${d.requestId}`, e);
    } else if (e.kind === "complete" || e.kind === "failed") {
      const st = starts.get(`${e.tabId}:${d.requestId}`);
      const durationMs = Number.isFinite(Number(d.durationMs)) ? Number(d.durationMs) : st ? Math.max(0, Math.round(Number(e.at) - Number(st.at))) : null;
      const item = {
        id: e.id, at: e.at, tabId: e.tabId, kind: e.kind,
        method: String((d.method || st?.data?.method || "GET")).toUpperCase(),
        url: redactUrl(String(d.url || st?.data?.url || "")),
        status: d.status ?? null,
        durationMs,
        type: d.type || st?.data?.type || null,
        error: d.error || null,
        requestId: d.requestId ?? null
      };
      merged.push(item);
      if (e.kind === "failed") failedCount++;
      if (e.kind === "complete" && Number(d.status) >= 400) httpErrors++;
    } else if (e.kind === "exchange") {
      exchanges.push(e);
    } else if (e.kind === "websocket" || e.kind === "sse") {
      realtime.push(e);
    }
  }
  merged.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
  exchanges.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));

  const exchangeItem = (e) => {
    const d = e.data && typeof e.data === "object" ? e.data : {};
    const out = {
      id: e.id, at: e.at, tabId: e.tabId, transport: d.transport || null,
      method: String(d.method || "GET").toUpperCase(), url: redactUrl(String(d.url || "")),
      status: d.status ?? null, durationMs: d.durationMs ?? null, error: d.error || null,
      requestHeaders: sanitizeHeaders(d.requestHeaders),
      responseHeaders: sanitizeHeaders(d.responseHeaders),
      requestBodyLength: typeof d.requestBody === "string" ? d.requestBody.length : 0,
      responseBodyLength: typeof d.responseBody === "string" ? d.responseBody.length : 0,
      responseBodySkipped: d.responseBodySkipped || null,
      responseBodyTruncated: d.responseBodyTruncated === true,
      requestBodyTruncated: d.requestBodyTruncated === true
    };
    if (includeBodies) {
      if (typeof d.requestBody === "string") { out.requestBodyPreview = truncate(d.requestBody, maxBodyChars); if (d.requestBody.length > maxBodyChars) out.requestBodyPreviewTruncated = true; }
      if (typeof d.responseBody === "string") { out.responseBodyPreview = truncate(d.responseBody, maxBodyChars); if (d.responseBody.length > maxBodyChars) out.responseBodyPreviewTruncated = true; }
    }
    return out;
  };
  const requestItem = (r) => ({ ...r, url: redactUrl(r.url) });

  let items = [];
  if (mode === "requests") {
    items = merged.map(requestItem);
  } else if (mode === "exchanges") {
    items = exchanges.map(exchangeItem);
  } else if (mode === "errors") {
    const fromMeta = merged.filter((r) => r.kind === "failed" || Number(r.status) >= 400);
    const fromEx = exchanges.filter((e) => e.data?.error || Number(e.data?.status) >= 400).map((e) => ({
      source: "exchange", id: e.id, at: e.at, tabId: e.tabId, transport: e.data?.transport || null,
      method: String(e.data?.method || "GET").toUpperCase(), url: redactUrl(String(e.data?.url || "")),
      status: e.data?.status ?? null, durationMs: e.data?.durationMs ?? null, error: e.data?.error || null
    }));
    items = [...fromMeta.map((r) => ({ source: "network", ...r })), ...fromEx].sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
  } else if (mode === "slowest") {
    const list = [
      ...merged.filter((r) => Number.isFinite(r.durationMs)).map((r) => ({ source: "network", at: r.at, tabId: r.tabId, method: r.method, url: r.url, status: r.status, durationMs: r.durationMs, type: r.type, error: r.error })),
      ...exchanges.filter((e) => Number.isFinite(Number(e.data?.durationMs))).map((e) => ({
        source: "exchange", at: e.at, tabId: e.tabId, transport: e.data?.transport || null,
        method: String(e.data?.method || "GET").toUpperCase(), url: redactUrl(String(e.data?.url || "")),
        status: e.data?.status ?? null, durationMs: Number(e.data.durationMs), error: e.data?.error || null
      }))
    ].sort((a, b) => b.durationMs - a.durationMs);
    items = list;
  } else if (mode === "domains") {
    const map = new Map();
    const note = (rawUrl, source) => {
      const h = hostOf(rawUrl);
      if (!h) return;
      const row = map.get(h) || { host: h, requests: 0, exchanges: 0, thirdParty: !!(originSite && siteKey(h) !== originSite) };
      if (source === "request") row.requests++; else row.exchanges++;
      map.set(h, row);
    };
    for (const r of merged) note(r.url, "request");
    for (const e of exchanges) note(String(e.data?.url || ""), "exchange");
    items = [...map.values()].sort((a, b) => (b.requests + b.exchanges) - (a.requests + a.exchanges) || a.host.localeCompare(b.host));
  } else if (mode === "realtime") {
    items = realtime.map((e) => {
      const d = e.data && typeof e.data === "object" ? e.data : {};
      const out = { id: e.id, at: e.at, tabId: e.tabId, kind: e.kind, url: redactUrl(String(d.url || "")), direction: d.direction || null, status: d.status ?? null, transport: d.transport || null };
      if (includeBodies) {
        for (const k of ["payload", "data", "message", "event"]) if (d[k] !== undefined) out[k] = truncate(typeof d[k] === "string" ? d[k] : JSON.stringify(d[k]), maxBodyChars);
      }
      return out;
    });
  }
  return {
    archive: archive.archivePath,
    mode,
    origin,
    summary: {
      completed: merged.filter((r) => r.kind === "complete").length,
      failed: failedCount,
      httpErrors,
      requests: merged.length,
      exchanges: exchanges.length,
      realtime: realtime.length,
      uniqueDomains: new Set([...merged.map((r) => hostOf(r.url)), ...exchanges.map((e) => hostOf(String(e.data?.url || "")))].filter(Boolean)).size
    },
    total: items.length,
    offset,
    limit,
    returned: items.slice(offset, offset + limit).length,
    hasMore: offset + limit < items.length,
    items: items.slice(offset, offset + limit),
    ...(mode === "exchanges" && !includeBodies ? { note: "Bodies omitted. Pass includeBodies=true only for authorized archives; bodies may contain secrets." } : {})
  };
}

function toolStorage(args) {
  const archive = loadArchive(archivePathArg(args));
  const section = optEnum(args, "section", ["all", "cookies", "local", "session", "indexeddb", "cache", "opfs", "service-workers", "web-locks", "inventory"], "all");
  const includeValues = optBool(args, "includeValues", false);
  const limit = optInt(args, "limit", 100, 1, 500);
  const maxValueChars = optInt(args, "maxValueChars", 400, 40, 5000);
  const origin = archive.session.origin || null;
  const originHost = hostOf(origin);
  const events = archive.events;
  const out = {
    archive: archive.archivePath,
    section,
    includeValues,
    warning: includeValues
      ? "includeValues=true: returned values may contain secrets. Share only with authorized people and rotate anything exposed."
      : "Values are redacted. Pass includeValues=true only when required for your own authorized archive."
  };
  const want = (s) => section === "all" || section === s;
  const lastOf = (cat, kinds) => {
    for (let i = events.length - 1; i >= 0; i--) if (events[i].category === cat && kinds.includes(events[i].kind)) return events[i];
    return null;
  };

  const cookieMap = new Map();
  for (const e of events) {
    if (e.category !== "cookies") continue;
    const d = e.data && typeof e.data === "object" ? e.data : {};
    const list = Array.isArray(d.cookies) ? d.cookies : d.cookie ? [d.cookie] : [];
    for (const c of list) {
      if (!c || typeof c !== "object") continue;
      const key = `${c.name}|${c.domain || ""}|${c.path || ""}`;
      cookieMap.set(key, { ...sanitizeCookie(c, includeValues, maxValueChars), lastEvent: e.kind, at: e.at, source: "cookies" });
    }
  }
  const hostMatches = (domain) => {
    if (!originHost) return true;
    const d = String(domain || "").replace(/^\./, "").toLowerCase();
    const h = originHost.toLowerCase();
    return d === h || d.endsWith("." + h) || d.endsWith(siteKey(h));
  };

  if (want("cookies")) {
    const all = [...cookieMap.values()];
    const scoped = all.filter((c) => hostMatches(c.domain));
    const chosen = scoped.length ? scoped : all;
    out.cookies = { total: chosen.length, returned: Math.min(chosen.length, limit), items: chosen.slice(0, limit) };
  }

  const inventory = lastOf("storage", ["inventory", "environment"]);
  const invData = inventory?.data && typeof inventory.data === "object" ? inventory.data : {};
  const storageStoreView = (name, store) => {
    if (!store || typeof store !== "object" || store.unavailable) return { available: false, name };
    const keys = Array.isArray(store.keys) ? store.keys : [];
    const values = store.values && typeof store.values === "object" && !Array.isArray(store.values) ? store.values : null;
    const allKeys = [...new Set([...keys.map(String), ...(values ? Object.keys(values) : [])])];
    const entries = allKeys.slice(0, limit).map((k) => {
      let val = "[not captured]";
      if (values) {
        if (includeValues) {
          const raw = typeof values[k] === "string" ? values[k] : JSON.stringify(values[k]);
          val = truncate(raw, maxValueChars);
        } else val = "[redacted]";
      } else if (store.diagnostic && typeof store.diagnostic === "object" && k in store.diagnostic) {
        val = includeValues ? store.diagnostic[k] : "[redacted diagnostic]";
      }
      return { key: k, value: val };
    });
    return { available: true, name, count: Number.isFinite(Number(store.count)) ? Number(store.count) : allKeys.length, returned: entries.length, truncated: allKeys.length > limit, entries };
  };
  if (want("local")) out.localStorage = storageStoreView("localStorage", invData.local);
  if (want("session")) out.sessionStorage = storageStoreView("sessionStorage", invData.session);

  if (want("indexeddb")) {
    const idbEvents = events.filter((e) => e.category === "storage" && e.kind === "indexeddb-data").slice(-5);
    const databases = [];
    let rowsLeft = limit;
    for (const e of idbEvents) {
      const d = e.data || {};
      for (const db of Array.isArray(d.databases) ? d.databases : []) {
        const dbOut = {
          at: e.at, scope: d.scope || "all", name: db.name, version: db.version ?? null,
          stats: db.stats || null, truncated: db.truncated === true, stores: []
        };
        for (const st of Array.isArray(db.stores) ? db.stores : []) {
          const rows = Array.isArray(st.rows) ? st.rows : [];
          const storeOut = { name: st.name, keyPath: st.keyPath ?? null, autoIncrement: st.autoIncrement === true, rowCount: rows.length, truncated: st.truncated === true, indices: Array.isArray(st.indices) ? st.indices.slice(0, 40) : undefined };
          if (includeValues) {
            const take = Math.min(rows.length, Math.max(0, rowsLeft));
            storeOut.rows = rows.slice(0, take).map((r) => {
              try { return JSON.parse(JSON.stringify(r, (k, v) => typeof v === "string" && v.length > maxValueChars ? v.slice(0, maxValueChars) + "…" : v)); } catch { return { value: "[unserializable]" }; }
            });
            rowsLeft -= take;
            if (take < rows.length) storeOut.rowsOmittedByLimit = rows.length - take;
          } else {
            storeOut.rowsRedacted = true;
            storeOut.sampleKeys = rows.slice(0, 10).map((r) => r?.key ?? null);
          }
          dbOut.stores.push(storeOut);
        }
        databases.push(dbOut);
      }
    }
    out.indexedDb = {
      metadata: {
        totalDatabases: invData.indexedDBTotal ?? null,
        databases: Array.isArray(invData.indexedDB) ? invData.indexedDB.slice(0, 100) : [],
        debugSchemas: Array.isArray(invData.debugSchemas) ? invData.debugSchemas.slice(0, 30) : [],
        captureInfo: invData.indexedDBInfo || null
      },
      dataEvents: idbEvents.length,
      databases
    };
  }

  if (want("cache")) {
    const ev = lastOf("storage", ["cache-storage"]);
    const d = ev?.data && typeof ev.data === "object" ? ev.data : null;
    if (!d) out.cacheStorage = { available: false };
    else {
      let left = limit;
      out.cacheStorage = {
        available: true, at: ev.at, totalCaches: d.totalCaches ?? null, truncated: d.truncated === true, entries: d.entries ?? null,
        caches: (Array.isArray(d.caches) ? d.caches : []).slice(0, 60).map((c) => {
          const ents = [];
          for (const ent of Array.isArray(c.entries) ? c.entries : []) {
            if (left <= 0) break;
            left--;
            const resp = ent.response && typeof ent.response === "object" ? ent.response : {};
            const row = {
              url: redactUrl(String(ent.url || "")), method: ent.method || "GET",
              requestHeaders: sanitizeHeaders(ent.requestHeaders),
              response: { status: resp.status ?? null, headers: sanitizeHeaders(resp.headers), bodyLength: resp.bodyLength ?? (typeof resp.body === "string" ? resp.body.length : null), bodyTruncated: resp.bodyTruncated === true, bodySkipped: resp.bodySkipped || null }
            };
            if (includeValues && typeof resp.body === "string") row.response.bodyPreview = truncate(resp.body, maxValueChars);
            ents.push(row);
          }
          return { name: c.name, totalRequests: c.totalRequests ?? null, truncated: c.truncated === true, entries: ents };
        })
      };
    }
  }

  if (want("opfs")) {
    const ev = lastOf("storage", ["opfs"]);
    const d = ev?.data && typeof ev.data === "object" ? ev.data : null;
    if (!d) out.opfs = { available: false };
    else {
      out.opfs = {
        available: true, at: ev.at, truncated: d.truncated === true, totalEntries: d.totalEntries ?? null,
        entries: (Array.isArray(d.entries) ? d.entries : []).slice(0, limit).map((x) => {
          const row = { path: x.path ?? null, kind: x.kind ?? null, size: x.size ?? null, type: x.type ?? null, contentLength: x.contentLength ?? null, contentTruncated: x.contentTruncated === true, contentSkipped: x.contentSkipped || null, contentOmitted: x.contentOmitted || null };
          if (includeValues && typeof x.content === "string") row.contentPreview = truncate(x.content, maxValueChars);
          else if (typeof x.content === "string") row.content = "[redacted]";
          return row;
        })
      };
    }
  }

  if (want("service-workers")) {
    const ev = lastOf("storage", ["service-workers"]);
    out.serviceWorkers = ev ? { available: true, at: ev.at, ...(ev.data || {}) } : { available: false };
  }
  if (want("web-locks")) {
    const ev = lastOf("storage", ["web-locks"]);
    out.webLocks = ev ? { available: true, at: ev.at, ...(ev.data || {}) } : { available: false };
  }
  if (want("inventory")) {
    const cleanInv = {};
    for (const k of ["cookiesEnabled", "cacheNames", "indexedDBTotal", "indexedDBInfo", "storageApi"]) if (invData[k] !== undefined) cleanInv[k] = invData[k];
    if (Array.isArray(invData.indexedDB)) cleanInv.indexedDB = invData.indexedDB.slice(0, 100);
    if (invData.cacheNames) cleanInv.cacheNames = invData.cacheNames.slice(0, 100);
    out.inventory = { at: inventory?.at ?? null, ...cleanInv };
  }
  return out;
}

function toolForms(args) {
  const archive = loadArchive(archivePathArg(args));
  const includeValues = optBool(args, "includeValues", false);
  const limit = optInt(args, "limit", 50, 1, 200);
  const maxValueChars = optInt(args, "maxValueChars", 300, 20, 5000);
  const all = archive.events.filter((e) => e.category === "forms");
  const chosen = all.slice(-limit);
  return {
    archive: archive.archivePath,
    includeValues,
    warning: includeValues ? "includeValues=true: form values may contain personal data or passwords." : "Form field values are redacted. Pass includeValues=true only for your own authorized archive.",
    totalEvents: all.length,
    returned: chosen.length,
    events: chosen.map((e) => {
      const d = e.data && typeof e.data === "object" ? e.data : {};
      const item = { at: e.at, tabId: e.tabId, kind: e.kind };
      if (d.url) item.url = redactUrl(String(d.url));
      if (d.form && typeof d.form === "object") {
        item.form = { selector: d.form.selector ?? null, action: d.form.action ? redactUrl(String(d.form.action)) : null, method: d.form.method ?? null };
      }
      if (Array.isArray(d.fields)) {
        item.fieldCount = d.fields.length;
        item.fields = d.fields.slice(0, 100).map((f) => {
          const row = { selector: f.selector ?? null, tag: f.tag ?? null, type: f.type ?? null, name: f.name ?? null, id: f.id ?? null };
          for (const k of ["checked", "required", "disabled", "readOnly"]) if (f[k] !== undefined) row[k] = f[k];
          if ("value" in f) {
            if (includeValues) { row.value = truncate(f.value, maxValueChars); if (String(f.value ?? "").length > maxValueChars) row.valueTruncated = true; }
            else { row.value = "[redacted]"; row.valueLength = String(f.value ?? "").length; }
          }
          return row;
        });
      }
      if (d.field) item.field = { name: d.field.name ?? null, selector: d.field.selector ?? null, type: d.field.type ?? null };
      return item;
    })
  };
}

function toolFramework(args) {
  const archive = loadArchive(archivePathArg(args));
  const fwFilter = typeof args?.framework === "string" && args.framework.trim() ? args.framework.trim().toLowerCase() : null;
  const includeData = optBool(args, "includeData", true);
  const limit = optInt(args, "limit", 3, 1, 20);
  const maxChars = optInt(args, "maxChars", 20000, 200, 100000);
  const all = archive.events.filter((e) => {
    if (e.category !== "framework") return false;
    if (!fwFilter) return true;
    const fw = String(e.data?.framework || e.kind || "").toLowerCase();
    return fw === fwFilter;
  });
  const counts = {};
  for (const e of all) {
    const fw = String(e.data?.framework || e.kind || "unknown");
    counts[fw] = (counts[fw] || 0) + 1;
  }
  const byFw = new Map();
  for (const e of all) {
    const fw = String(e.data?.framework || e.kind || "unknown");
    const list = byFw.get(fw) || [];
    list.push(e);
    byFw.set(fw, list);
  }
  const chosen = [];
  for (const [, list] of byFw) {
    for (const e of list.slice(-limit)) chosen.push(e);
  }
  chosen.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
  const items = chosen.map((e) => {
    const d = e.data && typeof e.data === "object" ? e.data : {};
    const row = {
      id: e.id ?? null, at: e.at, tabId: e.tabId, framework: d.framework || e.kind || "unknown",
      componentCount: Array.isArray(d.components) ? d.components.length : 0,
      truncated: d.truncated === true
    };
    if (Array.isArray(d.components)) {
      row.componentNames = d.components.slice(0, 40).map((c) => c?.name).filter(Boolean);
      row.frameworksWithHooks = d.components.filter((c) => Array.isArray(c?.hooks)).length;
    }
    if (d.nextData !== undefined) { row.hasNextData = true; row.nextDataType = typeof d.nextData; }
    if (includeData) {
      const p = eventDataPreview(d, maxChars);
      if (p.truncated) { row.dataPreview = p.preview; row.dataTruncated = true; row.dataLength = p.length; }
      else row.data = p.value;
    }
    return row;
  });
  return {
    archive: archive.archivePath,
    counts,
    totalEvents: all.length,
    returned: items.length,
    limitPerFramework: limit,
    note: "For Next.js, only Pages Router __NEXT_DATA__ is captured client-side; App Router server component state is not available in the browser.",
    events: items
  };
}

function toolSecurityAudit(args) {
  const archive = loadArchive(archivePathArg(args));
  const lang = optLang(args);
  const minSeverity = optEnum(args, "minSeverity", SEVERITIES, "info");
  const format = optEnum(args, "format", ["json", "md"], "json");
  const result = auditArchive(archive, { lang, minSeverity });
  return format === "md" ? { text: toMarkdown(result), result } : { text: JSON.stringify(result, null, 2), result };
}

function ensureOutsideArchiveFolder(archive, target) {
  if (archive.kind !== "folder") return;
  const rel = path.relative(archive.archivePath, target);
  if (rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))) {
    throw new Error("Refusing to write a report inside the extracted archive folder. Choose an output path outside it.");
  }
}

function toolExportReport(args) {
  const archive = loadArchive(archivePathArg(args));
  const outRaw = reqString(args, "outPath");
  const lang = optLang(args);
  const minSeverity = optEnum(args, "minSeverity", SEVERITIES, "info");
  const format = optEnum(args, "format", ["both", "html", "md"], "both");
  const resolved = resolveUserPath(outRaw);
  let existingDir = false;
  try { existingDir = fs.statSync(resolved).isDirectory(); } catch {}
  const ext = path.extname(resolved).toLowerCase();
  const dirLike = existingDir || !ext;
  const targets = [];
  if (format === "both") {
    if (dirLike) {
      targets.push({ format: "html", file: path.join(resolved, "bbtr-security-report.html") });
      targets.push({ format: "md", file: path.join(resolved, "bbtr-security-report.md") });
    } else {
      const base = resolved.slice(0, -ext.length);
      targets.push({ format: "html", file: base + ".html" });
      targets.push({ format: "md", file: base + ".md" });
    }
  } else if (dirLike) {
    targets.push({ format, file: path.join(resolved, `bbtr-security-report.${format}`) });
  } else {
    targets.push({ format, file: resolved });
  }
  for (const t of targets) ensureOutsideArchiveFolder(archive, t.file);
  const result = auditArchive(archive, { lang, minSeverity });
  const written = [];
  for (const t of targets) {
    const rendered = renderReport(result, t.format);
    fs.mkdirSync(path.dirname(t.file), { recursive: true });
    fs.writeFileSync(t.file, rendered.content, "utf8");
    written.push({ format: rendered.format, path: t.file, bytes: Buffer.byteLength(rendered.content, "utf8") });
  }
  return {
    archive: archive.archivePath,
    lang,
    minSeverity,
    counts: result.counts,
    totalFindings: result.totalFindings,
    written,
    note: "Reports contain masked evidence only (no raw secrets). Review before sharing."
  };
}

// ---------- tool catalog ----------
const ARCHIVE_PROP = { type: "string", description: "Path to a BBTR archive .zip (exported by the extension) or an extracted archive folder. Absolute paths are recommended." };

const TOOLS = [
  {
    name: "bbtr_open_archive",
    description: "Open a BBTR Web Inspector session archive and return metadata: session id, origin(s), time range, capture mode, options, sensitive-data flags, frameworks, categories/kinds and files. Start here.",
    annotations: { title: "Open BBTR archive", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", properties: { archive: ARCHIVE_PROP }, required: ["archive"], additionalProperties: false }
  },
  {
    name: "bbtr_query_events",
    description: "List captured events with optional filters (category, kind, tabId, epoch-ms from/to, text substring in data), pagination and per-event data size limit. Read-only.",
    annotations: { title: "Query captured events", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        category: { type: "string", description: "Exact category, e.g. network, storage, cookies, forms, framework, dom, navigation, errors, console, performance." },
        kind: { type: "string", description: "Exact event kind, e.g. exchange, inventory, cookies, snapshot, react, next, html, failed." },
        tabId: { type: "number", description: "Filter by tab id." },
        from: { type: "number", description: "Minimum event timestamp (epoch ms)." },
        to: { type: "number", description: "Maximum event timestamp (epoch ms)." },
        text: { type: "string", description: "Case-insensitive substring searched inside each event's data JSON." },
        limit: { type: "number", description: "Page size 1-200 (default 25)." },
        offset: { type: "number", description: "Offset for pagination (default 0)." },
        maxChars: { type: "number", description: "Max serialized data characters per event before switching to dataPreview (default 400, max 8000)." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_search",
    description: "Full-text search across all events in an archive (matches category, kind, URL, headers, bodies and data fields). Returns compact matches with snippets. Read-only.",
    annotations: { title: "Search archive events", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        query: { type: "string", description: "Search text (case-insensitive)." },
        categories: { type: "array", items: { type: "string" }, description: "Optional category allow-list." },
        limit: { type: "number", description: "Max matches 1-100 (default 20)." },
        maxChars: { type: "number", description: "Snippet size per match 80-4000 (default 500)." }
      },
      required: ["archive", "query"], additionalProperties: false
    }
  },
  {
    name: "bbtr_network",
    description: "Analyze captured network activity. Modes: requests (merged metadata), exchanges (fetch/XHR/beacon with headers, bodies optional), errors, slowest, domains (incl. third-party flags), realtime (WebSocket/SSE). Sensitive header values and URL secret params are redacted.",
    annotations: { title: "Analyze network activity", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        mode: { type: "string", enum: ["requests", "exchanges", "errors", "slowest", "domains", "realtime"], description: "Analysis mode (default requests)." },
        limit: { type: "number", description: "Page size 1-300 (default 50; slowest default 15)." },
        offset: { type: "number", description: "Offset for pagination (default 0)." },
        includeBodies: { type: "boolean", description: "Include truncated request/response body previews for exchanges and realtime messages (default false)." },
        maxBodyChars: { type: "number", description: "Body preview limit when includeBodies=true (default 1000, max 20000)." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_storage",
    description: "Inspect captured browser storage: cookies (flags), localStorage/sessionStorage, IndexedDB metadata/dumps, Cache Storage, OPFS, service workers, web locks and inventory. Cookie and storage values are redacted unless includeValues=true is explicitly passed.",
    annotations: { title: "Inspect browser storage", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        section: { type: "string", enum: ["all", "cookies", "local", "session", "indexeddb", "cache", "opfs", "service-workers", "web-locks", "inventory"], description: "Section to return (default all)." },
        includeValues: { type: "boolean", description: "Explicitly opt in to raw cookie/storage values (default false = redacted)." },
        limit: { type: "number", description: "Max items per section 1-500 (default 100)." },
        maxValueChars: { type: "number", description: "Max characters per value when includeValues=true (default 400)." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_forms",
    description: "Inspect captured form snapshots, submits and field changes. Field values are redacted by default; pass includeValues=true only for authorized archives.",
    annotations: { title: "Inspect forms", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        includeValues: { type: "boolean", description: "Explicitly opt in to raw field values (default false = redacted)." },
        limit: { type: "number", description: "Max most-recent form events 1-200 (default 50)." },
        maxValueChars: { type: "number", description: "Max characters per value when includeValues=true (default 300)." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_framework",
    description: "Inspect captured client-side framework state (React/Vue 2/Vue 3/Angular component props, hooks, hookKinds, stores, and Next.js Pages Router __NEXT_DATA__). Returns the latest snapshots per framework.",
    annotations: { title: "Inspect framework state", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        framework: { type: "string", description: "Optional framework filter: react, vue2, vue3, angular, next." },
        includeData: { type: "boolean", description: "Include component snapshot data (default true)." },
        limit: { type: "number", description: "Latest snapshots per framework 1-20 (default 3)." },
        maxChars: { type: "number", description: "Max serialized snapshot characters 200-100000 (default 20000)." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_security_audit",
    description: "Run the passive, offline security audit on a BBTR archive. Detects exposed secrets, client-side LLM keys, mixed content, missing SRI/CSP/security headers, insecure cookies, CORS misconfigurations, unsafe links, source maps and more. Evidence is always masked. Supports 20 report languages; rule details are fully translated in English and Turkish and fall back to English for the other 18 languages.",
    annotations: { title: "Run passive security audit", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        lang: { type: "string", enum: LANGUAGE_CODES, description: "Report language code (20 languages, default en)." },
        minSeverity: { type: "string", enum: ["critical", "high", "medium", "low", "info"], description: "Minimum severity to include (default info)." },
        format: { type: "string", enum: ["json", "md"], description: "Return JSON structure (default) or Markdown text." }
      },
      required: ["archive"], additionalProperties: false
    }
  },
  {
    name: "bbtr_export_report",
    description: "Write standalone security report files (HTML and/or Markdown) from a BBTR archive to outPath. HTML is self-contained, escaped, script-free and print-friendly. Refuses to write inside an extracted archive folder.",
    annotations: { title: "Export security report", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        archive: ARCHIVE_PROP,
        outPath: { type: "string", description: "Output file path or directory. For format=both, a directory (or extension-less path) receives bbtr-security-report.html/.md; a file path base receives <base>.html/.md." },
        format: { type: "string", enum: ["both", "html", "md"], description: "Output format (default both)." },
        lang: { type: "string", enum: LANGUAGE_CODES, description: "Report language code (20 languages, default en)." },
        minSeverity: { type: "string", enum: ["critical", "high", "medium", "low", "info"], description: "Minimum severity to include (default info)." }
      },
      required: ["archive", "outPath"], additionalProperties: false
    }
  }
];

const TOOL_HANDLERS = {
  bbtr_open_archive: toolOpenArchive,
  bbtr_query_events: toolQueryEvents,
  bbtr_search: toolSearch,
  bbtr_network: toolNetwork,
  bbtr_storage: toolStorage,
  bbtr_forms: toolForms,
  bbtr_framework: toolFramework,
  bbtr_security_audit: toolSecurityAudit,
  bbtr_export_report: toolExportReport
};

// ---------- resources & prompts ----------
const GUIDE_MD = `# BBTR Web Inspector MCP guide

BBTR Web Inspector is a Chrome extension (Manifest V3) that records browser sessions on your own site into a portable ZIP archive. This MCP server gives AI agents read-only offline access to those archives and adds a passive security audit.

## Recommended workflow

1. \`bbtr_open_archive\` — confirm origin, capture mode, enabled options, sensitive-data flags and available categories.
2. \`bbtr_security_audit\` — run the audit. \`lang\` accepts 20 language codes (${LANGUAGE_CODES.join(", ")}); default \`"en"\`. English and Turkish include full rule descriptions/recommendations; other languages localize the report UI and fall back to English rule text.
3. \`bbtr_network\` — inspect requests, slow/error endpoints, domains, realtime channels and exchanges for evidence.
4. \`bbtr_storage\` / \`bbtr_forms\` / \`bbtr_framework\` — inspect cookies, storage, IndexedDB, forms, React/Vue/Angular state and Next.js \`__NEXT_DATA__\`. Values are redacted by default.
5. \`bbtr_query_events\` / \`bbtr_search\` — pull exact events; use category/kind filters and pagination.
6. \`bbtr_export_report\` — write a standalone HTML + Markdown report for the user.

## Safety boundary

- Use only on archives captured on sites you own or are explicitly authorized to test.
- Tools are passive: they never send network requests, never replay sessions and never exploit anything.
- Do not attempt to harvest, replay or transfer session cookies/tokens from third-party services.
- Audit evidence is always masked. Storage/form tools redact values unless \`includeValues=true\` is explicitly requested.
- Do not paste raw secrets into final answers; refer to masked previews and advise rotation.

## CLI equivalents

- \`node mcp/server.mjs\` — this MCP stdio server.
- \`node mcp/audit.mjs <archive> --lang tr --format html --out rapor.html\` — audit without an MCP client.
`;

const ARCHIVE_FORMAT_MD = `# BBTR archive format (v8.3.0)

A BBTR export is a ZIP archive (STORE method, optionally ZIP64 for large reassembled parts) or an extracted folder with:

- \`session.json\` — session metadata: id, origin, origins, options (including captureMode), startedAt, endedAt, count, dropped, categories. All-pages recordings (blank project address) store \`origin: null\` and \`origins: []\`.
- \`events.json\` — array of events: \`{id, at, tabId, category, kind, data}\`.
- \`summary.json\`, \`network.har\`, \`ANALYSIS.md\`, optional \`report.html\`, \`categories/<category>.json\`, \`screenshots/<id>.png\`, and optional extracted \`dom/*.html\` / \`sources/*\` content files referenced from events.

If \`events.json\` is missing, category JSON files are merged automatically. The loader is read-only and never extracts files to disk.

Common event categories: network, navigation, dom, storage, cookies, forms, framework, scripts, styles, images, performance, errors, console, appState, user, screenshots.

Capture modes (limits only; features stay independent): hafif, dengeli, derin, klon (default, highest limits).
`;

const RESOURCES = [
  { uri: "bbtr://guide", name: "BBTR MCP guide", title: "BBTR MCP guide", description: "Workflow, tool overview, safety boundary and CLI equivalents.", mimeType: "text/markdown" },
  { uri: "bbtr://archive-format", name: "BBTR archive format", title: "BBTR archive format", description: "Structure of BBTR ZIP archives and event JSON.", mimeType: "text/markdown" },
  { uri: "bbtr://audit-rules", name: "BBTR audit rule catalog", title: "BBTR audit rule catalog", description: "All passive security audit rules with severity, description and recommendation (English).", mimeType: "text/markdown" }
];

function readResource(uri) {
  if (uri === "bbtr://guide") return GUIDE_MD;
  if (uri === "bbtr://archive-format") return ARCHIVE_FORMAT_MD;
  if (uri === "bbtr://audit-rules") {
    const rows = listAuditRules("en").map((r) => `| \`${r.rule}\` | ${r.severity} | ${r.category} | ${r.title} |`);
    return `# BBTR passive security audit rules\n\n| Rule | Severity | Category | Title |\n|---|---|---|---|\n${rows.join("\n")}\n\nRules are heuristics; confirm findings manually. Evidence in results is always masked.\n`;
  }
  return null;
}

const PROMPTS = [
  {
    name: "security-review",
    description: "Run a passive security review of a BBTR archive: audit, verify top findings with evidence, and propose prioritized fixes with tests. Own/authorized sites only.",
    arguments: [
      { name: "archive", description: "Path to the BBTR archive ZIP or extracted folder.", required: true },
      { name: "lang", description: `Response/report language code (${LANGUAGE_CODES.join(", ")}; default en).`, required: false }
    ]
  },
  {
    name: "session-debug",
    description: "Debug a captured web session: summarize network errors/slow requests, console/errors, storage and framework state, and suggest likely causes.",
    arguments: [
      { name: "archive", description: "Path to the BBTR archive ZIP or extracted folder.", required: true },
      { name: "lang", description: `Response language code (${LANGUAGE_CODES.join(", ")}; default en).`, required: false }
    ]
  }
];

function buildPrompt(name, args) {
  const archive = typeof args?.archive === "string" && args.archive.trim() ? args.archive.trim() : "";
  if (!archive) throw new Error(`Prompt "${name}" requires the "archive" argument.`);
  const lang = optLang(args);
  const replyLanguage = languageInfo(lang).name;
  if (name === "security-review") {
    return {
      description: PROMPTS[0].description,
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: `Perform a passive security review of my own/authorized BBTR archive at: ${archive}\nReply language: ${replyLanguage}.\n\nSteps:\n1. Call bbtr_open_archive on the path to confirm origin, capture mode and which sensitive options were enabled.\n2. Call bbtr_security_audit with lang="${lang}" and minSeverity="info".\n3. For the highest-severity findings, verify the evidence using bbtr_network, bbtr_storage, bbtr_forms, bbtr_framework, bbtr_query_events or bbtr_search as needed. Do not print raw cookie/token values; pass includeValues only if strictly necessary and never echo secrets.\n4. Return: (a) a prioritized findings table with severity, rule id, evidence summary and why it matters; (b) concrete remediation steps; (c) security regression tests the developer should add; (d) what could not be verified from the archive alone.\n5. Remind me that this is passive analysis for my own/authorized sites and does not prove exploitability. Offer to export an HTML/Markdown report with bbtr_export_report if I want a file.`
        }
      }]
    };
  }
  if (name === "session-debug") {
    return {
      description: PROMPTS[1].description,
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: `Debug the web session in my BBTR archive at: ${archive}\nReply language: ${replyLanguage}.\n\nSteps:\n1. Call bbtr_open_archive to see origin, time range, capture mode and available data.\n2. Use bbtr_network (errors, slowest, domains), bbtr_query_events for console/errors/performance events, bbtr_storage and bbtr_framework as relevant.\n3. Summarize: what happened, the most likely causes with supporting masked evidence, what data is missing or truncated, and the next concrete checks or fixes. Never print raw secrets or personal data from the archive.`
        }
      }]
    };
  }
  throw new Error(`Unknown prompt: ${name}`);
}

// ---------- JSON-RPC ----------
function jsonRpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id, error };
}

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function handleRequest(msg) {
  const { id, method, params } = msg;
  if (typeof method !== "string") return jsonRpcError(id, -32600, "Invalid Request: method must be a string.");
  const p = params && typeof params === "object" ? params : {};
  switch (method) {
    case "initialize": {
      const requested = typeof p.protocolVersion === "string" ? p.protocolVersion : DEFAULT_PROTOCOL;
      const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : DEFAULT_PROTOCOL;
      return jsonRpcResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false }
        },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS
      });
    }
    case "ping":
      return jsonRpcResult(id, {});
    case "tools/list":
      return jsonRpcResult(id, { tools: TOOLS });
    case "tools/call": {
      const name = p.name;
      if (typeof name !== "string" || !name) return jsonRpcError(id, -32602, "Invalid params: tool name is required.");
      const handler = TOOL_HANDLERS[name];
      if (!handler) return jsonRpcError(id, -32602, `Unknown tool: ${name}`);
      const args = p.arguments && typeof p.arguments === "object" && !Array.isArray(p.arguments) ? p.arguments : {};
      try {
        const out = handler(args);
        if (out && typeof out.text === "string" && out.result !== undefined) {
          return jsonRpcResult(id, { content: [{ type: "text", text: out.text }] });
        }
        return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      } catch (err) {
        const message = err instanceof ArchiveError ? `Archive error: ${err.message}` : String(err?.message || err);
        return jsonRpcResult(id, { content: [{ type: "text", text: `Error: ${message}` }], isError: true });
      }
    }
    case "resources/list":
      return jsonRpcResult(id, { resources: RESOURCES });
    case "resources/templates/list":
      return jsonRpcResult(id, { resourceTemplates: [] });
    case "resources/read": {
      if (typeof p.uri !== "string") return jsonRpcError(id, -32602, "Invalid params: uri is required.");
      const text = readResource(p.uri);
      if (text === null) return jsonRpcError(id, -32002, `Resource not found: ${p.uri}`);
      return jsonRpcResult(id, { contents: [{ uri: p.uri, mimeType: "text/markdown", text }] });
    }
    case "prompts/list":
      return jsonRpcResult(id, { prompts: PROMPTS });
    case "prompts/get": {
      if (typeof p.name !== "string") return jsonRpcError(id, -32602, "Invalid params: prompt name is required.");
      if (!PROMPTS.some((x) => x.name === p.name)) return jsonRpcError(id, -32602, `Unknown prompt: ${p.name}`);
      try {
        return jsonRpcResult(id, buildPrompt(p.name, p.arguments || {}));
      } catch (err) {
        return jsonRpcError(id, -32602, String(err.message || err));
      }
    }
    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}

function handleMessage(msg) {
  const hasId = msg && typeof msg === "object" && Object.prototype.hasOwnProperty.call(msg, "id");
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return jsonRpcError(hasId ? msg.id : null, -32600, "Invalid Request");
  }
  if (!hasId) return null; // notification (initialized, cancelled, etc.)
  try {
    return handleRequest(msg);
  } catch (err) {
    return jsonRpcError(msg.id, -32603, `Internal error: ${String(err?.message || err)}`);
  }
}

function send(obj) {
  if (!obj) return;
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function startServer() {
  process.stdout.on("error", (err) => {
    if (err && err.code === "EPIPE") process.exit(0);
    process.stderr.write(`[bbtr-mcp] stdout error: ${err?.message || err}\n`);
  });
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      send(jsonRpcError(null, -32700, `Parse error: ${err.message}`));
      return;
    }
    if (Array.isArray(msg)) {
      if (!msg.length) { send(jsonRpcError(null, -32600, "Invalid Request: empty batch")); return; }
      const responses = msg.map((m) => handleMessage(m)).filter(Boolean);
      if (responses.length) process.stdout.write(JSON.stringify(responses) + "\n");
      return;
    }
    send(handleMessage(msg));
  });
  rl.on("close", () => { process.exitCode = 0; });
}

const isDirect = (() => {
  try {
    return process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
  } catch {
    return false;
  }
})();

if (isDirect) startServer();

export { handleMessage, TOOLS, RESOURCES, PROMPTS };

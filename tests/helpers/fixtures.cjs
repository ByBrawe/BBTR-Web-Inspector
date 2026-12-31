// Shared test helpers: dependency-free ZIP builder and a synthetic BBTR archive fixture.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const zlib = require("node:zlib");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// entries: [{ name, data, store? }] — store=true forces method 0, otherwise deflate.
function makeZip(entries) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const data = Buffer.isBuffer(e.data) ? e.data : Buffer.from(String(e.data), "utf8");
    const crc = crc32(data);
    let method = 8;
    let comp = zlib.deflateRawSync(data, { level: 6 });
    if (e.store || comp.length >= data.length) { method = 0; comp = data; }
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x800, 6);
    lh.writeUInt16LE(method, 8); lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    chunks.push(lh, name, comp);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x800, 8); cd.writeUInt16LE(method, 10); cd.writeUInt16LE(0, 12); cd.writeUInt16LE(0x21, 14);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(name.length, 28); cd.writeUInt16LE(0, 30); cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34); cd.writeUInt16LE(0, 36); cd.writeUInt32LE(0, 38); cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += lh.length + name.length + comp.length;
  }
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, eocd]);
}

// Synthetic secrets used across tests. None of these are real credentials.
const SECRETS = {
  openaiHtml: "sk-proj-Aa1Bb2Cc3Dd4Ee5Ff6Gg7Hh8Ii9Jj0Kk",
  openaiLlm: "sk-proj-LlMmNnOoPpQqRrSsTtUuVvWwXxYyZz0123",
  openaiIdb: "sk-proj-IdbSecretAa1Bb2Cc3Dd4Ee5Ff6Gg7Hh8",
  github: "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
  googleHtml: "AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q",
  googleFramework: "AIzaSyZ9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J",
  jwtResponse: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyMTIzIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
  jwtStorage: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzdG9yYWdlLXVzZXIifQ.abcDEFghiJKLmnoPQRstuVWXyz0123456789abcd",
  headerKey: "HEADERKEY1234567890ABCDEFGHIJ",
  requestBodySecret: "RequestBodySecret123",
  frameworkSecret: "FrameworkSecret123",
  querySecret: "QUERYSECRET123456",
  cookieSecret: "COOKIESECRET123",
  storageSessionSecret: "SESSION_SECRET_VALUE_123",
  formSecret: "Sup3rSecretPass!"
};

function buildHtml() {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Account</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'">
<script>window.__CONFIG__={openai:"${SECRETS.openaiHtml}",github:"${SECRETS.github}",google:"${SECRETS.googleHtml}"};</script>
<script src="http://cdn.insecure.test/app.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lib.js"></script>
<link rel="stylesheet" href="https://fonts.example.net/style.css">
</head><body><h1>Hesabım</h1>
<img src="http://img.insecure.test/pixel.png" alt="">
<form action="http://forms.insecure.test/login" method="post"><input type="password" name="pw"></form>
<a href="https://external.example.org/help" target="_blank">Yardım</a>
</body></html>`;
}

function buildEvents() {
  const baseOptions = {
    network: true, navigation: true, dom: true, scripts: true, performance: true, errors: true,
    storage: true, appState: true, console: true, styles: true, images: true, animations: true,
    screenshots: true, storageValues: true, cookies: true, httpBodies: true, formValues: true,
    frameworkState: true, indexedDb: true, extendedStorage: true, htmlSnapshot: true, captureMode: "klon"
  };
  const html = buildHtml();
  const cookies = [
    { name: "sessionid", value: SECRETS.cookieSecret, domain: ".shop.example.com", path: "/", secure: false, httpOnly: false, sameSite: "unspecified", session: true, hostOnly: false, expirationDate: null },
    { name: "theme", value: "dark", domain: "shop.example.com", path: "/", secure: true, httpOnly: false, sameSite: "lax", session: false, hostOnly: true, expirationDate: 1893456000 },
    { name: "prefs", value: SECRETS.cookieSecret, domain: "shop.example.com", path: "/", secure: true, httpOnly: true, sameSite: "no_restriction", session: false, hostOnly: true, expirationDate: null }
  ];
  const events = [
    { id: 1, at: 1000, tabId: 1, category: "navigation", kind: "page", data: { url: "https://shop.example.com/account", title: "Account" } },
    { id: 2, at: 1001, tabId: 1, category: "dom", kind: "html", data: { url: "https://shop.example.com/account", html, length: html.length, truncated: false } },
    { id: 3, at: 1002, tabId: 1, category: "cookies", kind: "cookies", data: { reason: "start", cookies } },
    {
      id: 4, at: 1003, tabId: 1, category: "storage", kind: "inventory", data: {
        cookiesEnabled: true,
        local: { count: 2, keys: ["auth_token", "theme"], values: { auth_token: SECRETS.jwtStorage, theme: "dark" } },
        session: { count: 1, keys: ["api_key"], values: { api_key: SECRETS.storageSessionSecret } },
        indexedDB: [{ name: "app-db", version: 1 }], indexedDBTotal: 1, cacheNames: ["app-v1"], debugSchemas: [],
        storageApi: { estimate: { usage: 1234, quota: 999999 } }
      }
    },
    { id: 5, at: 1004, tabId: 1, category: "storage", kind: "indexeddb-data", data: { scope: "all", changed: ["app-db"], removed: [], totalDatabases: 1, limited: false, databases: [{ name: "app-db", version: 1, truncated: false, stats: { stores: 1, storesTotal: 1, rows: 1, chars: 80, truncated: false }, stores: [{ name: "users", keyPath: "id", autoIncrement: false, rowCount: 1, truncated: false, indexes: [], rows: [{ key: 1, value: { name: "Ali", api_token: SECRETS.openaiIdb } }] }] }] } },
    { id: 6, at: 1005, tabId: 1, category: "storage", kind: "cache-storage", data: { totalCaches: 1, truncated: false, entries: 1, caches: [{ name: "app-v1", totalRequests: 1, truncated: false, entries: [{ url: "https://shop.example.com/app.js", method: "GET", requestHeaders: { accept: "*/*" }, response: { status: 200, headers: { "content-type": "application/javascript" }, body: "console.log('cached body')", bodyLength: 23, bodyTruncated: false } }] }] } },
    { id: 7, at: 1006, tabId: 1, category: "storage", kind: "opfs", data: { truncated: false, totalEntries: 1, entries: [{ path: "notes.txt", kind: "file", size: 11, content: "hello opfs!", contentLength: 11, contentTruncated: false }] } },
    { id: 8, at: 1007, tabId: 1, category: "storage", kind: "service-workers", data: { registrations: [{ scope: "https://shop.example.com/", scriptURL: "https://shop.example.com/sw.js", active: true }], controller: { scriptURL: "https://shop.example.com/sw.js" } } },
    { id: 9, at: 1008, tabId: 1, category: "storage", kind: "web-locks", data: { held: [{ name: "lock-a", mode: "exclusive" }], pending: [] } },
    { id: 10, at: 1010, tabId: 1, category: "network", kind: "start", data: { requestId: "r1", url: "https://shop.example.com/", method: "GET", type: "document" } },
    { id: 11, at: 1020, tabId: 1, category: "network", kind: "complete", data: { requestId: "r1", url: "https://shop.example.com/", method: "GET", status: 200, type: "document" } },
    { id: 12, at: 1030, tabId: 1, category: "network", kind: "start", data: { requestId: "r2", url: "http://api.insecure.test/data", method: "GET", type: "xhr" } },
    { id: 13, at: 1040, tabId: 1, category: "network", kind: "failed", data: { requestId: "r2", url: "http://api.insecure.test/data", method: "GET", error: "net::ERR_BLOCKED_BY_CLIENT" } },
    { id: 14, at: 1050, tabId: 1, category: "network", kind: "start", data: { requestId: "r3", url: "https://cdn.example.net/app.js.map", method: "GET", type: "script" } },
    { id: 15, at: 1060, tabId: 1, category: "network", kind: "complete", data: { requestId: "r3", url: "https://cdn.example.net/app.js.map", method: "GET", status: 200, type: "script" } },
    { id: 16, at: 1070, tabId: 1, category: "network", kind: "start", data: { requestId: "r4", url: "https://shop.example.com/api/slow", method: "GET", type: "fetch" } },
    { id: 17, at: 1370, tabId: 1, category: "network", kind: "complete", data: { requestId: "r4", url: "https://shop.example.com/api/slow", method: "GET", status: 500, type: "fetch" } },
    {
      id: 18, at: 1075, tabId: 1, category: "network", kind: "exchange", data: {
        transport: "fetch", method: "POST", url: "https://api.openai.com/v1/chat/completions",
        requestHeaders: { authorization: "Bearer " + SECRETS.openaiLlm, "content-type": "application/json" },
        requestBody: JSON.stringify({ model: "gpt-x", messages: [{ role: "user", content: "merhaba" }], password: SECRETS.requestBodySecret }),
        responseHeaders: { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-credentials": "true", server: "nginx/1.24.0", "set-cookie": "sessionid=" + SECRETS.cookieSecret + "; Path=/; HttpOnly; SameSite=Lax, theme=dark; Path=/; Secure; SameSite=Lax" },
        responseBody: JSON.stringify({ ok: true, token: SECRETS.jwtResponse }),
        status: 200, durationMs: 420
      }
    },
    {
      id: 19, at: 1076, tabId: 1, category: "network", kind: "exchange", data: {
        transport: "xhr", method: "GET", url: "https://shop.example.com/api/profile?access_token=" + SECRETS.querySecret + "&tab=1",
        requestHeaders: { cookie: "sid=" + SECRETS.cookieSecret, "x-api-key": SECRETS.headerKey },
        responseHeaders: { "content-type": "application/json" }, responseBody: JSON.stringify({ name: "Ali" }), status: 200, durationMs: 85
      }
    },
    {
      id: 20, at: 1077, tabId: 1, category: "network", kind: "exchange", data: {
        transport: "fetch", method: "GET", url: "https://shop.example.com/dashboard",
        requestHeaders: { accept: "text/html" }, responseHeaders: { "content-type": "text/html; charset=utf-8", "x-powered-by": "Express" },
        responseBody: "<html><body>dashboard</body></html>", status: 200, durationMs: 120
      }
    },
    {
      id: 21, at: 1078, tabId: 1, category: "network", kind: "exchange", data: {
        transport: "fetch", method: "GET", url: "https://cdn.example.net/app.js",
        requestHeaders: { accept: "*/*" }, responseHeaders: { "content-type": "application/javascript", server: "cloudflare" },
        responseBody: "function hi(){return 1;}\n//# sourceMappingURL=app.js.map", status: 200, durationMs: 60
      }
    },
    { id: 22, at: 1079, tabId: 1, category: "network", kind: "websocket", data: { url: "wss://shop.example.com/socket", direction: "open", transport: "websocket" } },
    {
      id: 23, at: 1080, tabId: 1, category: "forms", kind: "snapshot", data: {
        url: "https://shop.example.com/account",
        fields: [
          { selector: "#email", tag: "input", type: "email", name: "email", id: "email", value: "user@example.com" },
          { selector: "#pw", tag: "input", type: "password", name: "password", id: "pw", value: SECRETS.formSecret }
        ]
      }
    },
    { id: 24, at: 1081, tabId: 1, category: "forms", kind: "submit", data: { form: { selector: "#login", action: "http://legacy.example.com/login", method: "post" }, fields: [{ selector: "#pw", tag: "input", type: "password", name: "password", id: "pw", value: SECRETS.formSecret }] } },
    {
      id: 25, at: 1082, tabId: 1, category: "framework", kind: "react", data: {
        framework: "react", url: "https://shop.example.com/account", truncated: false,
        components: [{ name: "AccountApp", depth: 0, props: { title: "Merhaba", apiKey: SECRETS.googleFramework, password: SECRETS.frameworkSecret }, hooks: ["[effect]", "counter"], hookKinds: ["effect", "state"] }]
      }
    },
    { id: 26, at: 1083, tabId: 1, category: "framework", kind: "next", data: { framework: "next", url: "https://shop.example.com/account", nextData: { props: { pageProps: { title: "Merhaba", items: [1, 2, 3] } } }, truncated: false } },
    { id: 27, at: 1090, tabId: 1, category: "console", kind: "error", data: { level: "error", message: "Boom console", args: ["needle"] } },
    { id: 28, at: 1091, tabId: 1, category: "errors", kind: "error", data: { message: "Uncaught boom", stack: "Error: boom\n    at app.js:1:1" } }
  ];
  const categories = {};
  for (const e of events) categories[e.category] = (categories[e.category] || 0) + 1;
  const session = {
    id: "s-test-1", origin: "https://shop.example.com", origins: ["https://shop.example.com"], options: baseOptions,
    startedAt: 1000, endedAt: 5000, count: events.length, bytes: 12345, dropped: 0, categories
  };
  return { session, events };
}

function writeRichFixture(tempDir) {
  const dir = tempDir || fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-fixture-"));
  const { session, events } = buildEvents();
  const folder = path.join(dir, "archive");
  fs.mkdirSync(path.join(folder, "categories"), { recursive: true });
  fs.mkdirSync(path.join(folder, "screenshots"), { recursive: true });
  fs.writeFileSync(path.join(folder, "session.json"), JSON.stringify(session, null, 2));
  fs.writeFileSync(path.join(folder, "events.json"), JSON.stringify(events, null, 2));
  fs.writeFileSync(path.join(folder, "summary.json"), JSON.stringify({ events: events.length }, null, 2));
  fs.writeFileSync(path.join(folder, "report.html"), "<!doctype html><title>report</title>");
  fs.writeFileSync(path.join(folder, "screenshots", "1.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const byCat = {};
  for (const e of events) (byCat[e.category] ||= []).push(e);
  for (const [cat, rows] of Object.entries(byCat)) fs.writeFileSync(path.join(folder, "categories", cat + ".json"), JSON.stringify(rows, null, 2));

  const entries = [{ name: "session.json", data: JSON.stringify(session), store: true }];
  entries.push({ name: "summary.json", data: JSON.stringify({ events: events.length }) });
  entries.push({ name: "events.json", data: JSON.stringify(events) });
  entries.push({ name: "report.html", data: "<!doctype html><title>report</title>" });
  entries.push({ name: "ANALYSIS.md", data: "# analiz" });
  entries.push({ name: "network.har", data: JSON.stringify({ log: { version: "1.2", entries: [] } }) });
  for (const [cat, rows] of Object.entries(byCat)) entries.push({ name: "categories/" + cat + ".json", data: JSON.stringify(rows) });
  entries.push({ name: "screenshots/1.png", data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), store: true });
  const zipPath = path.join(dir, "BBTR-Inspector-test.zip");
  fs.writeFileSync(zipPath, makeZip(entries));
  return { dir, folder, zipPath, session, events };
}

module.exports = { crc32, makeZip, SECRETS, buildEvents, writeRichFixture };

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
let audit;

test.before(async () => {
  audit = await import(pathToFileURL(path.join(root, "mcp", "lib", "audit.mjs")).href);
});

function archive(events, origin = "https://app.example.com") {
  return {
    session: { id: "audit-rules", origin, origins: [origin], options: { captureMode: "klon" }, startedAt: 1700000000000, endedAt: 1700000005000 },
    events,
    archivePath: null
  };
}

function exchange(data) {
  return { at: 1700000000100, tabId: 1, category: "network", kind: "exchange", data: { method: "GET", status: 200, ...data } };
}

function finding(result, rule) {
  return result.findings.find((f) => f.rule === rule);
}

function b64url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

test("audit catalog contains 37 rules with distinct Turkish titles", () => {
  const en = audit.listAuditRules("en");
  const tr = audit.listAuditRules("tr");
  const added = [
    "sensitive-response-cacheable", "password-form-get", "cross-origin-password-form",
    "cors-null-origin-credentials", "stack-trace-exposed", "jwt-long-lived",
    "cookie-overbroad-domain", "sensitive-file-requested"
  ];
  assert.equal(en.length, 37);
  assert.equal(tr.length, 37);
  for (const rule of added) {
    const e = en.find((r) => r.rule === rule);
    const t = tr.find((r) => r.rule === rule);
    assert.ok(e, `rule catalog lists ${rule}`);
    assert.ok(e.title && e.description && e.recommendation);
    assert.ok(t && t.title !== e.title, `Turkish title differs for ${rule}`);
    assert.ok(t.description && t.recommendation);
  }
});

test("sensitive-response-cacheable flags credential responses without no-store", () => {
  const cached = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/session",
    requestHeaders: { authorization: "Bearer session-token-value" },
    responseHeaders: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
    responseBody: JSON.stringify({ access_token: "short-lived-token-value" })
  })]), { lang: "en" });
  const f = finding(cached, "sensitive-response-cacheable");
  assert.ok(f, "cacheable credential response is flagged");
  assert.match(f.evidence.join(" "), /cache-control=public/i);
  assert.ok(!JSON.stringify(cached).includes("session-token-value"));
  assert.ok(!JSON.stringify(cached).includes("short-lived-token-value"));

  const noHeader = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/profile",
    requestHeaders: { authorization: "Bearer profile-token-value" },
    responseHeaders: { "content-type": "application/json" },
    responseBody: JSON.stringify({ name: "Ali" })
  })]), { lang: "en" });
  assert.ok(finding(noHeader, "sensitive-response-cacheable"), "missing cache-control is flagged");

  const safe = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/session",
    requestHeaders: { authorization: "Bearer safe-token-value" },
    responseHeaders: { "content-type": "application/json", "cache-control": "no-store" },
    responseBody: JSON.stringify({ access_token: "safe-response-token" })
  })]), { lang: "en" });
  assert.equal(finding(safe, "sensitive-response-cacheable"), undefined, "no-store is not flagged");

  const publicNoCreds = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/catalog",
    responseHeaders: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
    responseBody: JSON.stringify({ items: [{ id: 1 }] })
  })]), { lang: "en" });
  assert.equal(finding(publicNoCreds, "sensitive-response-cacheable"), undefined, "public non-sensitive response is not flagged");
});

test("password-form-get flags GET forms and submits carrying password fields", () => {
  const html = '<form action="/login" method="get"><input type="text" name="user"><input type="password" name="password"></form>';
  const page = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "dom", kind: "html",
    data: { url: "https://app.example.com/login", html }
  }]), { lang: "en" });
  assert.ok(finding(page, "password-form-get"), "GET password form in HTML is flagged");

  const submit = audit.auditArchive(archive([{
    at: 1700000000200, tabId: 1, category: "forms", kind: "submit",
    data: {
      form: { selector: "#login", action: "https://app.example.com/login", method: "get" },
      fields: [{ selector: "#pw", tag: "input", type: "password", name: "password" }]
    }
  }]), { lang: "en" });
  assert.ok(finding(submit, "password-form-get"), "GET submit with password field is flagged");

  const post = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "dom", kind: "html",
    data: {
      url: "https://app.example.com/login",
      html: '<form action="https://app.example.com/login" method="post"><input type="password" name="password"></form>'
    }
  }]), { lang: "en" });
  assert.equal(finding(post, "password-form-get"), undefined, "POST form is not flagged");

  const substringOnly = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "forms", kind: "submit",
    data: {
      form: { selector: "#search", action: "https://app.example.com/search", method: "get" },
      fields: [
        { selector: "#q", tag: "input", type: "text", name: "compassion", id: "tokenizer", placeholder: "Search" }
      ]
    }
  }]), { lang: "en" });
  assert.equal(finding(substringOnly, "password-form-get"), undefined, "substring lookalikes are not credential fields");

  const tokenField = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "forms", kind: "submit",
    data: {
      form: { selector: "#invite", action: "https://app.example.com/invite", method: "get" },
      fields: [{ selector: "#apiKey", tag: "input", type: "text", name: "apiKey", id: "apiKey" }]
    }
  }]), { lang: "en" });
  assert.ok(finding(tokenField, "password-form-get"), "camelCase apiKey field is detected");
});

test("cross-origin-password-form flags password forms posting to another origin", () => {
  const html = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "dom", kind: "html",
    data: {
      url: "https://app.example.com/login",
      html: '<form action="https://login.other.test/auth" method="post"><input type="password" name="pw"></form>'
    }
  }]), { lang: "en" });
  assert.ok(finding(html, "cross-origin-password-form"), "cross-origin HTML password form is flagged");

  const submit = audit.auditArchive(archive([{
    at: 1700000000200, tabId: 1, category: "forms", kind: "submit",
    data: {
      form: { selector: "#login", action: "https://collect.other.test/auth", method: "post" },
      fields: [{ selector: "#pw", tag: "input", type: "password", name: "password" }]
    }
  }]), { lang: "en" });
  assert.ok(finding(submit, "cross-origin-password-form"), "cross-origin submit is flagged");

  const sameOrigin = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "dom", kind: "html",
    data: {
      url: "https://app.example.com/login",
      html: '<form action="https://app.example.com/session" method="post"><input type="password" name="pw"></form>'
    }
  }]), { lang: "en" });
  assert.equal(finding(sameOrigin, "cross-origin-password-form"), undefined, "same-origin form is not flagged");
});

test("cors-null-origin-credentials flags ACAO null with credentials only", () => {
  const bad = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/data",
    responseHeaders: { "access-control-allow-origin": "null", "access-control-allow-credentials": "true" },
    responseBody: "{}"
  })]), { lang: "en" });
  assert.ok(finding(bad, "cors-null-origin-credentials"));

  const noCreds = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/data",
    responseHeaders: { "access-control-allow-origin": "null", "access-control-allow-credentials": "false" },
    responseBody: "{}"
  })]), { lang: "en" });
  assert.equal(finding(noCreds, "cors-null-origin-credentials"), undefined);

  const specific = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/data",
    responseHeaders: { "access-control-allow-origin": "https://app.example.com", "access-control-allow-credentials": "true" },
    responseBody: "{}"
  })]), { lang: "en" });
  assert.equal(finding(specific, "cors-null-origin-credentials"), undefined);
});

test("stack-trace-exposed flags server stack traces and SQL errors without leaking secrets", () => {
  const trace = "Traceback (most recent call last):\n  File \"app.py\", line 12, in <module>\nValueError: password=Sup3rSecretPass!";
  const py = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/crash",
    status: 500,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: trace
  })]), { lang: "en" });
  const f = finding(py, "stack-trace-exposed");
  assert.ok(f, "Python traceback is flagged");
  assert.ok(!JSON.stringify(py).includes("Sup3rSecretPass!"), "secrets in snippets are masked");

  const sql = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/items",
    status: 500,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: "SQLSTATE[42000]: Syntax error or access violation: near 'boom'"
  })]), { lang: "en" });
  assert.ok(finding(sql, "stack-trace-exposed"), "SQLSTATE error is flagged");

  const dotnet = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/dotnet",
    status: 500,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: "NullReferenceException: Object reference not set to an instance of an object.\n   at App.Controllers.Home.Index()"
  })]), { lang: "en" });
  assert.ok(finding(dotnet, "stack-trace-exposed"), "bare NullReferenceException is flagged");

  const php = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/php",
    status: 500,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: "Fatal error: Call to undefined function boom()"
  })]), { lang: "en" });
  assert.ok(finding(php, "stack-trace-exposed"), "PHP fatal error line is flagged");

  const node = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/node",
    status: 500,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: "TypeError: Cannot read properties of undefined\n    at Object.<anonymous> (/app/server.js:10:5)"
  })]), { lang: "en" });
  assert.ok(finding(node, "stack-trace-exposed"), "Node stack frame is flagged");

  const clean = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/items",
    responseHeaders: { "content-type": "application/json" },
    responseBody: JSON.stringify({ ok: true, items: [] })
  })]), { lang: "en" });
  assert.equal(finding(clean, "stack-trace-exposed"), undefined, "normal JSON is not flagged");
});

test("jwt-long-lived flags missing exp, excessive lifetime and alg none while masking tokens", () => {
  const now = Math.floor(Date.now() / 1000);
  const tokens = {
    missing: `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: "user-1" })}.signature-value-123`,
    long: `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: "user-2", exp: now + 365 * 86400 })}.signature-value-456`,
    none: `${b64url({ alg: "none", typ: "JWT" })}.${b64url({ sub: "user-3", exp: now + 3600 })}.unsigned`,
    unsigned: `${b64url({ alg: "none", typ: "JWT" })}.${b64url({ sub: "user-5", exp: now + 3600 })}.`,
    short: `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: "user-4", exp: now + 3600 })}.signature-value-789`
  };
  const result = audit.auditArchive(archive(Object.entries(tokens).map(([name, token], i) => exchange({
    at: 1700000000100 + i,
    url: `https://app.example.com/api/${name}`,
    responseHeaders: { "content-type": "application/json" },
    responseBody: JSON.stringify({ token })
  }))), { lang: "en" });
  const f = finding(result, "jwt-long-lived");
  assert.ok(f, "long-lived/missing-exp/alg-none tokens are flagged");
  assert.equal(f.occurrences, 4, "missing-exp, long-lived, alg-none and empty-signature tokens are flagged; short token is not");
  const evidence = f.evidence.join("\n");
  assert.match(evidence, /missing-exp/);
  assert.match(evidence, /long-lived/);
  assert.match(evidence, /alg-none/);
  assert.ok(evidence.includes("/api/short") === false, "one-hour token is not flagged");
  const serialized = JSON.stringify(result);
  for (const token of Object.values(tokens)) assert.ok(!serialized.includes(token), "raw JWT must not appear in output");

  const framework = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "framework", kind: "state",
    data: { framework: "react", state: { auth: { token: tokens.long } } }
  }]), { lang: "en" });
  const fw = finding(framework, "jwt-long-lived");
  assert.ok(fw, "JWT in framework state is decoded");
  assert.ok(!JSON.stringify(framework).includes(tokens.long), "framework JWT is masked");
});

test("cookie-overbroad-domain flags parent-domain cookies and prefix violations", () => {
  const broad = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "cookies", kind: "cookies",
    data: {
      cookies: [
        { name: "sid", value: "cookie-secret-value", domain: ".example.com", path: "/", secure: true, httpOnly: true, sameSite: "lax", hostOnly: false }
      ]
    }
  }]), { lang: "en" });
  const f = finding(broad, "cookie-overbroad-domain");
  assert.ok(f, "parent-domain cookie is flagged");
  assert.ok(!JSON.stringify(broad).includes("cookie-secret-value"));

  const prefix = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "cookies", kind: "cookies",
    data: {
      cookies: [
        { name: "__Host-sid", value: "host-secret-value", domain: "app.example.com", path: "/", secure: true, httpOnly: true, sameSite: "lax", hostOnly: false }
      ]
    }
  }]), { lang: "en" });
  assert.match(finding(prefix, "cookie-overbroad-domain").evidence.join("\n"), /__Host-/);

  const setCookie = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/login",
    responseHeaders: {
      "content-type": "text/html",
      "set-cookie": "sid=set-cookie-secret-value; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=Lax"
    },
    responseBody: "<html></html>"
  })]), { lang: "en" });
  const sc = finding(setCookie, "cookie-overbroad-domain");
  assert.ok(sc, "parent-domain Set-Cookie header is flagged");
  assert.match(sc.evidence.join("\n"), /parent-domain/);
  assert.ok(!JSON.stringify(setCookie).includes("set-cookie-secret-value"), "Set-Cookie value is not leaked");

  const securePrefix = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "cookies", kind: "cookies",
    data: {
      cookies: [
        { name: "__Secure-sid", value: "secure-prefix-secret", domain: "app.example.com", path: "/", secure: false, httpOnly: true, sameSite: "lax", hostOnly: true }
      ]
    }
  }]), { lang: "en" });
  assert.match(finding(securePrefix, "cookie-overbroad-domain").evidence.join("\n"), /__Secure- missing Secure/);

  const safe = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "cookies", kind: "cookies",
    data: {
      cookies: [
        { name: "theme", value: "dark", domain: "app.example.com", path: "/", secure: true, httpOnly: false, sameSite: "lax", hostOnly: true }
      ]
    }
  }]), { lang: "en" });
  assert.equal(finding(safe, "cookie-overbroad-domain"), undefined, "host-only cookie is not flagged");
});

test("sensitive-file-requested flags sensitive paths and raises severity on 200", () => {
  const ok = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/.env",
    method: "GET",
    status: 200,
    responseHeaders: { "content-type": "text/plain" },
    responseBody: "DB_PASSWORD=secret"
  })]), { lang: "en" });
  const f = finding(ok, "sensitive-file-requested");
  assert.ok(f, ".env request is flagged");
  assert.equal(f.severity, "high");
  assert.match(f.evidence.join("\n"), /status=200/);

  const denied = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "network", kind: "complete",
    data: { requestId: "r1", url: "https://app.example.com/backup.zip", method: "GET", status: 403, type: "fetch" }
  }]), { lang: "en" });
  const d = finding(denied, "sensitive-file-requested");
  assert.ok(d, "backup.zip request is flagged even when denied");
  assert.equal(d.severity, "medium");
  assert.match(d.evidence.join("\n"), /status=403/);

  const git = audit.auditArchive(archive([{
    at: 1700000000100, tabId: 1, category: "network", kind: "start",
    data: { requestId: "r2", url: "https://app.example.com/.git/HEAD", method: "GET", type: "fetch" }
  }]), { lang: "en" });
  assert.ok(finding(git, "sensitive-file-requested"), ".git/HEAD request is flagged");

  const normal = audit.auditArchive(archive([exchange({
    url: "https://app.example.com/api/users",
    status: 200,
    responseHeaders: { "content-type": "application/json" },
    responseBody: JSON.stringify({ users: [] })
  })]), { lang: "en" });
  assert.equal(finding(normal, "sensitive-file-requested"), undefined, "normal API path is not flagged");
});

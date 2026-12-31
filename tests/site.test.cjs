const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { SECRETS } = require("./helpers/fixtures.cjs");

const root = path.resolve(__dirname, "..");
const site = path.join(root, "site");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "extension", "manifest.json"), "utf8"));
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = manifest.version;
const BASE = "https://bybrawe.github.io/BBTR-Web-Inspector/";
const LANGS = ["en", "tr", "de", "fr", "es", "pt", "it", "nl", "pl", "ru", "uk", "ar", "fa", "hi", "zh", "ja", "ko", "id", "vi", "sv"];
const RTL = new Set(["ar", "fa"]);
const OG_LOCALE = {
  en: "en_US", tr: "tr_TR", de: "de_DE", fr: "fr_FR", es: "es_ES", pt: "pt_PT", it: "it_IT", nl: "nl_NL",
  pl: "pl_PL", ru: "ru_RU", uk: "uk_UA", ar: "ar_AR", fa: "fa_IR", hi: "hi_IN", zh: "zh_CN", ja: "ja_JP",
  ko: "ko_KR", id: "id_ID", vi: "vi_VN", sv: "sv_SE"
};
function pageFile(code) {
  return code === "tr" ? "index.html" : code === "en" ? "en/index.html" : `${code}/index.html`;
}
function pageUrl(code) {
  return code === "tr" ? BASE : code === "en" ? BASE + "en/" : BASE + code + "/";
}
const tools = [
  "bbtr_open_archive",
  "bbtr_query_events",
  "bbtr_search",
  "bbtr_network",
  "bbtr_storage",
  "bbtr_forms",
  "bbtr_framework",
  "bbtr_security_audit",
  "bbtr_export_report"
];
const ruleIds = [
  "secret-in-html", "secret-in-request-header", "secret-in-request-body", "secret-in-response-body",
  "secret-in-url", "secret-in-storage-value", "secret-in-storage-key", "secret-in-framework-state",
  "client-side-llm-api-key", "client-side-llm-api", "cors-wildcard-credentials", "weak-csp",
  "missing-csp", "missing-security-headers", "missing-sri", "unsafe-blank", "server-banner",
  "mixed-content", "mixed-content-request", "mixed-passive-content", "insecure-form-action",
  "password-form-over-http", "insecure-origin", "cookie-no-secure", "cookie-no-httponly",
  "cookie-no-samesite", "cookie-samesite-none", "source-map-exposed", "source-map-reference",
  "jwt-long-lived", "sensitive-response-cacheable", "cors-null-origin-credentials",
  "password-form-get", "cross-origin-password-form", "cookie-overbroad-domain",
  "stack-trace-exposed", "sensitive-file-requested"
];

function read(rel) {
  return fs.readFileSync(path.join(site, rel), "utf8");
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function stripTags(s) {
  return decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function normPlain(s) {
  // Plain text (e.g. parsed JSON-LD) may legitimately contain "<path>" as literal text,
  // so do not run tag stripping on it. Inline tags in visible HTML become spaces when
  // stripped, so normalize punctuation spacing on both sides.
  return String(s)
    .replace(/`/g, "")
    .replace(/[‘’']/g, '"')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?)\]}，。；：！？、）】》」』])/g, "$1")
    .replace(/([(\[{（【《「『])\s+/g, "$1")
    .trim();
}

function norm(s) {
  return normPlain(stripTags(s));
}

function attrs(html, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push(decodeEntities(m[1] ?? m[2] ?? ""));
  return out;
}

function meta(html, key, value) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const k = attrs(tag, "name")[0] || attrs(tag, "property")[0];
    if (k && k.toLowerCase() === key.toLowerCase()) {
      const c = attrs(tag, "content")[0];
      if (value === undefined) return c;
      if (c === value) return c;
    }
  }
  return undefined;
}

function metaAll(html, key) {
  const out = [];
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const k = attrs(tag, "name")[0] || attrs(tag, "property")[0];
    if (k && k.toLowerCase() === key.toLowerCase()) {
      const c = attrs(tag, "content")[0];
      if (c !== undefined) out.push(c);
    }
  }
  return out;
}

function linkTag(html, rel) {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  return tags.filter((tag) => attrs(tag, "rel").some((r) => r.toLowerCase() === rel.toLowerCase()));
}

function jsonLd(html) {
  const blocks = [];
  const re = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
  return blocks;
}

function faqFromHtml(html) {
  // FAQ section id is "faq" on English/translated pages and "sss" on the Turkish page.
  // Scope to that section so the language switcher <details> elements are not counted.
  let scope = html;
  const start = html.search(/<section\b[^>]*\bid=["'](?:faq|sss)["'][^>]*>/i);
  if (start !== -1) {
    const end = html.indexOf("</section>", start);
    scope = end === -1 ? html.slice(start) : html.slice(start, end);
  }
  const items = [];
  const re = /<details\b[^>]*>[\s\S]*?<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let m;
  while ((m = re.exec(scope))) items.push({ question: stripTags(m[1]), body: stripTags(m[2]) });
  return items;
}

const pages = LANGS.map((code) => ({
  file: pageFile(code),
  lang: code,
  dir: RTL.has(code) ? "rtl" : "ltr",
  canonical: pageUrl(code)
}));

test("site pages share version, complete SEO/social metadata and parseable JSON-LD", () => {
  assert.equal(manifest.version, pkg.version, "manifest and package.json versions must match");
  for (const page of pages) {
    const html = read(page.file);
    assert.ok(html.startsWith("<!doctype html>"), `${page.file} should start with doctype`);
    assert.ok(new RegExp(`<html lang="${page.lang}"${page.dir === "rtl" ? ' dir="rtl"' : ""}>`).test(html), `${page.file} lang/dir`);
    assert.ok(/<title>[^<]{20,}<\/title>/.test(html), `${page.file} title`);
    const description = meta(html, "description");
    assert.ok(description && description.length >= 80, `${page.file} meta description`);
    assert.ok(meta(html, "viewport"), `${page.file} viewport`);
    assert.ok(/^index, follow/i.test(meta(html, "robots") || ""), `${page.file} robots meta`);
    assert.equal(meta(html, "theme-color"), "#07101d");

    // canonical + hreflang
    const canonical = linkTag(html, "canonical").map((t) => attrs(t, "href")[0]);
    assert.deepEqual(canonical, [page.canonical], `${page.file} canonical`);
    const alternates = {};
    for (const tag of linkTag(html, "alternate")) {
      const hreflang = attrs(tag, "hreflang")[0];
      const href = attrs(tag, "href")[0];
      if (hreflang && href && !attrs(tag, "type").length) alternates[hreflang] = href;
    }
    for (const code of LANGS) assert.equal(alternates[code], pageUrl(code), `${page.file} alternate ${code}`);
    assert.equal(alternates["x-default"], BASE + "en/");
    assert.equal(Object.keys(alternates).length, LANGS.length + 1, `${page.file} alternate count`);

    // Open Graph and Twitter
    assert.equal(meta(html, "og:type"), "website");
    assert.equal(meta(html, "og:url"), page.canonical);
    assert.equal(meta(html, "og:image"), BASE + "assets/og.png");
    assert.equal(meta(html, "og:image:width"), "1200");
    assert.equal(meta(html, "og:image:height"), "630");
    assert.equal(meta(html, "og:locale"), OG_LOCALE[page.lang]);
    const ogLocales = metaAll(html, "og:locale:alternate");
    const expectedLocales = LANGS.filter((c) => c !== page.lang).map((c) => OG_LOCALE[c]);
    assert.deepEqual([...ogLocales].sort(), [...expectedLocales].sort(), `${page.file} og:locale:alternate set`);
    assert.ok(meta(html, "og:title") && meta(html, "og:description"));
    assert.equal(meta(html, "twitter:card"), "summary_large_image");
    assert.equal(meta(html, "twitter:image"), BASE + "assets/og.png");
    assert.ok(meta(html, "twitter:title") && meta(html, "twitter:description"));

    // JSON-LD: SoftwareApplication + FAQPage matching visible FAQ
    const blocks = jsonLd(html);
    assert.equal(blocks.length, 1, `${page.file} has one JSON-LD block`);
    assert.equal(blocks[0]["@context"], "https://schema.org");
    const graph = blocks[0]["@graph"];
    assert.ok(Array.isArray(graph));
    const app = graph.find((n) => n["@type"] === "SoftwareApplication");
    assert.ok(app, `${page.file} SoftwareApplication`);
    assert.equal(app.name, "BBTR Web Inspector");
    assert.equal(app.softwareVersion, version);
    assert.equal(app.license, "https://opensource.org/license/mit");
    assert.equal(app.isAccessibleForFree, true);
    assert.equal(app.offers.price, "0");
    assert.ok(app.featureList.length >= 8);
    assert.deepEqual([...app.inLanguage].sort(), [...LANGS].sort(), `${page.file} SoftwareApplication inLanguage lists all 20 languages`);
    const faqNode = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(faqNode && Array.isArray(faqNode.mainEntity) && faqNode.mainEntity.length >= 5);
    const visibleFaq = faqFromHtml(html);
    assert.equal(visibleFaq.length, faqNode.mainEntity.length, `${page.file} FAQ count matches JSON-LD`);
    const fullNorm = norm(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " "));
    faqNode.mainEntity.forEach((q, i) => {
      assert.equal(q["@type"], "Question");
      const visibleQ = visibleFaq[i].question;
      assert.equal(normPlain(q.name), norm(visibleQ), `${page.file} FAQ question ${i}`);
      const answer = normPlain(q.acceptedAnswer.text);
      assert.ok(answer.length > 40, `${page.file} FAQ answer ${i} not empty`);
      assert.ok(fullNorm.includes(answer), `${page.file} FAQ answer ${i} must be visible on the page`);
      assert.ok(visibleFaq[i].body.length > 0);
    });

    // No analytics/external scripts; inline scripts only JSON-LD
    for (const src of attrs(html, "src")) assert.ok(!/^https?:/i.test(src), `${page.file} external src ${src}`);
    assert.ok(!/<script(?![^>]*type=["']application\/ld\+json["'])/i.test(html), `${page.file} only JSON-LD scripts`);
    assert.ok(!/googletagmanager|google-analytics|plausible|umami|gtag\(/i.test(html), `${page.file} no analytics`);
    for (const tag of linkTag(html, "stylesheet")) {
      const href = attrs(tag, "href")[0];
      assert.ok(href && !/^https?:/i.test(href), `${page.file} stylesheet must be local`);
    }
  }
});

test("every landing page exposes the 20-language switcher and footer language list", () => {
  for (const page of pages) {
    const html = read(page.file);
    assert.ok(/<details\b[^>]*class=["'][^"']*\blang-switch\b[^"']*["']/i.test(html), `${page.file} language switcher`);
    assert.ok(/<details\b[^>]*class=["'][^"']*\blang-switch\b[^"']*["'][^>]*>[\s\S]*?<summary\b/i.test(html), `${page.file} language switcher summary`);
    const pagePath = new URL(pageUrl(page.lang)).pathname;
    for (const cls of ["lang-list", "footer-langs"]) {
      const ulRe = new RegExp(`<ul\\b[^>]*class=["'][^"']*\\b${cls}\\b[^"']*["'][^>]*>([\\s\\S]*?)<\\/ul>`, "i");
      const ul = ulRe.exec(html);
      assert.ok(ul, `${page.file} ${cls}`);
      const anchors = ul[1].match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
      assert.equal(anchors.length, LANGS.length, `${page.file} ${cls} link count`);
      const seen = new Set();
      for (const a of anchors) {
        const href = attrs(a, "href")[0];
        const hreflang = attrs(a, "hreflang")[0];
        const lang = attrs(a, "lang")[0];
        assert.ok(LANGS.includes(hreflang), `${page.file} ${cls} unknown hreflang ${hreflang}`);
        assert.equal(lang, hreflang, `${page.file} ${cls} lang matches hreflang ${hreflang}`);
        assert.ok(!seen.has(hreflang), `${page.file} ${cls} duplicate ${hreflang}`);
        seen.add(hreflang);
        const resolved = new URL(href, "https://example.test" + pagePath).pathname;
        assert.equal(resolved, new URL(pageUrl(hreflang)).pathname, `${page.file} ${cls} ${hreflang} href`);
        const current = attrs(a, "aria-current")[0];
        if (hreflang === page.lang) assert.equal(current, "true", `${page.file} ${cls} current language aria-current`);
        else assert.equal(current, undefined, `${page.file} ${cls} non-current language must not be aria-current`);
      }
      assert.equal(seen.size, LANGS.length, `${page.file} ${cls} lists every language`);
    }
    assert.ok(!/BBTRX\d+X/.test(html), `${page.file} must not contain untranslated tokens`);
  }
});

test("all site links and assets resolve; repo doc links exist; sample reports are safe", () => {
  const htmlFiles = [...pages.map((p) => p.file), "404.html", "ornek-rapor.html", "en/sample-report.html"];
  const zipRe = new RegExp(`^download/BBTR-Web-Inspector-${version.replace(/\./g, "\\.")}\\.zip$`);
  const seenZips = new Set();
  for (const rel of htmlFiles) {
    const file = path.join(site, rel);
    assert.ok(fs.existsSync(file), `missing page ${rel}`);
    const html = fs.readFileSync(file, "utf8");
    const dir = path.dirname(file);
    const localRefs = [...attrs(html, "href"), ...attrs(html, "src")];
    for (const ref of localRefs) {
      if (!ref || ref.startsWith("#") || /^(https?:|mailto:|data:|tel:)/i.test(ref)) continue;
      assert.ok(!/^javascript:/i.test(ref), `${rel}: javascript URL`);
      const clean = ref.split("#")[0].split("?")[0];
      if (!clean) continue;
      if (clean.startsWith("/BBTR-Web-Inspector/")) {
        const sub = clean.slice("/BBTR-Web-Inspector/".length);
        if (zipRe.test(sub)) {
          seenZips.add(sub);
          continue;
        }
        let target = path.join(site, sub);
        if (sub === "" || sub.endsWith("/")) target = path.join(target, "index.html");
        if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
        assert.ok(fs.existsSync(target), `${rel}: root-relative link ${ref} -> ${target}`);
        continue;
      }
      assert.ok(!clean.startsWith("/"), `${rel}: unexpected root-absolute link ${ref}`);
      let target = path.resolve(dir, clean);
      const siteRel = path.relative(site, target).replace(/\\/g, "/");
      if (zipRe.test(siteRel)) {
        seenZips.add(siteRel);
        continue;
      }
      if (clean.endsWith("/")) target = path.join(target, "index.html");
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
      assert.ok(fs.existsSync(target), `${rel}: broken relative link ${ref} -> ${target}`);
    }
    // GitHub blob links to docs in this repo must exist locally
    const blobRe = /https:\/\/github\.com\/ByBrawe\/BBTR-Web-Inspector\/blob\/main\/([^"'#?\s)]+)/g;
    let m;
    while ((m = blobRe.exec(html))) {
      const target = path.join(root, decodeURIComponent(m[1]));
      assert.ok(fs.existsSync(target), `${rel}: GitHub blob link points to missing file ${m[1]}`);
    }
  }
  assert.ok(seenZips.size >= 1, "landing pages must link the versioned extension ZIP");
  for (const page of pages) {
    const rel = page.file;
    const html = read(rel);
    assert.ok(html.includes(`download/BBTR-Web-Inspector-${version}.zip`), `${rel} download link uses version ${version}`);
    for (const tool of tools) assert.ok(html.includes(tool), `${rel} documents MCP tool ${tool}`);
    assert.ok(html.includes("chrome://extensions"), `${rel} install instructions`);
    assert.ok(!/160 KB state|v8\.1\.1 profile/i.test(html), `${rel} must not contain stale mode-table values`);
    assert.ok(!/160 KB durum|v8\.1\.1 profil/i.test(html), `${rel} must not contain stale Turkish mode-table values`);
  }

  // Sample reports: script-free, CSP-protected, masked synthetic data
  const reportExpectations = [
    ["ornek-rapor.html", 'lang="tr"'],
    ["en/sample-report.html", 'lang="en"']
  ];
  for (const [rel, langAttr] of reportExpectations) {
    const html = read(rel);
    assert.ok(html.startsWith("<!doctype html>"), `${rel} doctype`);
    assert.ok(html.includes(langAttr), `${rel} ${langAttr}`);
    assert.ok(html.includes("Content-Security-Policy"), `${rel} CSP meta`);
    assert.ok(!/<script/i.test(html), `${rel} must be script-free`);
    assert.ok(!/<img\b/i.test(html), `${rel} must not load images/external probes`);
    assert.ok(!/https?:\/\/[^"']*\.(css|js)["']/i.test(html), `${rel} no external styles/scripts`);
    for (const secret of Object.values(SECRETS)) assert.ok(!html.includes(secret), `${rel} leaks a raw secret`);
    assert.ok(html.includes("sev-high"), `${rel} contains high severity styling`);
    assert.ok(/>(yüksek|high)</.test(html), `${rel} contains high severity labels`);
    assert.ok(/shop\.example\.com/.test(html), `${rel} uses synthetic fixture origin`);
  }
});

test("robots.txt, sitemap.xml, llms files, security.txt, favicon and OG image are complete", () => {
  const robots = read("robots.txt");
  assert.ok(robots.includes("User-agent: *"));
  assert.ok(robots.includes(`Sitemap: ${BASE}sitemap.xml`));
  assert.ok(!/Disallow:\s*\/download/i.test(robots), "robots Disallow must not be site-root based");
  assert.ok(robots.includes("Disallow: /BBTR-Web-Inspector/download/*.zip"));

  const sitemap = read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expectedLocs = [...LANGS.map(pageUrl), BASE + "ornek-rapor.html", BASE + "en/sample-report.html"];
  assert.deepEqual(locs, expectedLocs);
  assert.equal(new Set(locs).size, locs.length, "sitemap locs unique");
  const sitemapBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  assert.equal(sitemapBlocks.length, expectedLocs.length, "sitemap url entry count");
  for (let i = 0; i < LANGS.length; i++) {
    const block = sitemapBlocks[i];
    assert.ok(block.includes(`<loc>${pageUrl(LANGS[i])}</loc>`), `sitemap loc for ${LANGS[i]}`);
    for (const alt of LANGS) {
      assert.ok(block.includes(`<xhtml:link rel="alternate" hreflang="${alt}" href="${pageUrl(alt)}"/>`), `sitemap ${LANGS[i]} alternate ${alt}`);
    }
    assert.ok(block.includes(`<xhtml:link rel="alternate" hreflang="x-default" href="${BASE}en/"/>`), `sitemap ${LANGS[i]} x-default`);
  }
  for (const block of sitemapBlocks.slice(LANGS.length)) {
    assert.ok(!/xhtml:link/.test(block), "sample report sitemap entries must not declare hreflang alternates");
  }
  assert.ok(sitemap.includes("http://www.sitemaps.org/schemas/sitemap/0.9"));
  assert.ok(sitemap.includes("http://www.w3.org/1999/xhtml"));

  const llms = read("llms.txt");
  assert.ok(llms.startsWith("# BBTR Web Inspector"));
  assert.ok(llms.includes(BASE) && llms.includes(BASE + "en/"));
  for (const code of LANGS) assert.ok(llms.includes(pageUrl(code)), `llms.txt must link the ${code} landing page`);
  assert.ok(llms.includes(`${BASE}llms-full.txt`));
  assert.ok(llms.includes("docs/MCP.md") && llms.includes("docs/MCP.tr.md"));
  assert.ok(llms.includes("docs/CLIENTS.md") && llms.includes("docs/CLIENTS.tr.md"));
  assert.ok(llms.includes("README.md") && llms.includes("README.tr.md") && llms.includes("README.en.md"));
  assert.ok(llms.includes("setup-mcp.mjs") && llms.includes("20"));
  assert.ok(llms.includes(`${BASE}download/BBTR-Web-Inspector-${version}.zip`));
  const full = read("llms-full.txt");
  assert.ok(full.includes("37") && full.includes("Passive audit rules (37)"));
  for (const tool of tools) assert.ok(full.includes(tool), `llms-full.txt documents ${tool}`);
  for (const rule of ruleIds) assert.ok(full.includes(rule), `llms-full.txt lists audit rule ${rule}`);
  for (const code of LANGS) {
    const html = read(pageFile(code));
    assert.ok(html.includes("37"), `${code} landing page advertises 37 audit rules`);
  }
  assert.ok(full.includes("bbtr://guide") && full.includes("bbtr://archive-format") && full.includes("bbtr://audit-rules"));
  assert.ok(full.includes("security-review") && full.includes("session-debug"));
  assert.ok(full.includes("BBTR_ARCHIVE_DIR"));

  assert.ok(fs.existsSync(path.join(site, ".nojekyll")), ".nojekyll exists");
  assert.ok(fs.existsSync(path.join(site, "download", ".gitkeep")), "site/download/.gitkeep exists");
  const sec = read(".well-known/security.txt");
  assert.ok(/^Contact: https:\/\//m.test(sec) && /^Expires: /m.test(sec) && sec.includes(`${BASE}.well-known/security.txt`));

  // OG image is a real 1200x630 PNG
  const png = fs.readFileSync(path.join(site, "assets", "og.png"));
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length > 20000, "OG image should be non-trivial");
  const svg = read("assets/favicon.svg");
  assert.ok(svg.startsWith("<svg") && svg.includes('viewBox="0 0 64 64"'));
  assert.ok(!/https?:\/\//i.test(svg.replace("http://www.w3.org/2000/svg", "")), "favicon has no external references");
});

test("CSS respects the responsive layout checklist and referenced docs exist", () => {
  const css = read("assets/style.css");
  assert.ok(css.includes("repeat(auto-fit, minmax("), "responsive auto-fit grid");
  assert.ok(css.includes("flex-wrap: wrap"), "flex wrapping for narrow viewports");
  assert.ok(css.includes("min-inline-size: 0"), "flex/grid children can shrink");
  assert.ok(css.includes("overflow-x: auto") && css.includes("overscroll-behavior-inline: contain"), "scrollable table wrapper");
  assert.ok(css.includes("scrollbar-gutter: stable"), "stable scrollbar gutter");
  assert.ok(css.includes("overflow: clip"), "console uses overflow clip");
  assert.ok(/clamp\([^)]*vw/.test(css), "fluid typography uses clamp()");
  assert.ok(!/(?:^|[^-])100vw/.test(css), "never uses 100vw for full-width layout");
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(css), "no external CSS imports");
  const docRefs = [
    "README.md", "README.tr.md", "README.en.md",
    ...LANGS.filter((c) => c !== "en" && c !== "tr").map((c) => `README.${c}.md`),
    "CHANGELOG.md", "SECURITY.md", "PRIVACY.md", "CONTRIBUTING.md",
    "docs/MCP.md", "docs/MCP.tr.md", "docs/CLIENTS.md", "docs/CLIENTS.tr.md", "docs/INTEGRATIONS.md", "LICENSE",
    ".github/workflows/ci.yml", ".github/workflows/pages.yml", ".github/workflows/release.yml",
    ".mcp.json", ".mcp.json.example", ".gitignore",
    "mcp/server.mjs", "mcp/audit.mjs", "mcp/lib/archive.mjs", "mcp/lib/audit.mjs", "mcp/lib/i18n.mjs", "mcp/lib/report.mjs",
    "scripts/pack-extension.mjs", "scripts/setup-mcp.mjs", "extension/manifest.json"
  ];
  for (const rel of docRefs) assert.ok(fs.existsSync(path.join(root, rel)), `required repository file missing: ${rel}`);
  const gitignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
  for (const ignored of ["agent.md", "modded-extension/", "dist/", "site/download/*.zip", "/ORNEK-RAPOR.html", "/TEST-RESULTS.txt"]) {
    assert.ok(gitignore.split(/\r?\n/).includes(ignored), `.gitignore must ignore ${ignored}`);
  }
});

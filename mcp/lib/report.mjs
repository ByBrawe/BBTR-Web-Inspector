// Standalone report renderers for BBTR passive security audit results (HTML + Markdown).
// Everything is escaped; reports contain no scripts and load no external resources.
import { labelsForLang } from "./i18n.mjs";

const L = {
  en: {
    title: "BBTR Web Inspector · Passive Security Report",
    lang: "en",
    tagline: "Offline, read-only security review of a captured browser session",
    meta: "Report metadata",
    generated: "Generated",
    archive: "Archive",
    session: "Session",
    origin: "Origin",
    mode: "Capture mode",
    period: "Recorded period",
    summary: "Summary",
    severity: "Severity",
    findings: "Findings",
    noFindings: "No findings matched the selected severity threshold.",
    occurrences: "occurrences",
    evidence: "Evidence (redacted)",
    recommendation: "Recommendation",
    inventory: "Observed inventory",
    origins: "Origins",
    thirdParty: "Third-party domains",
    scriptDomains: "Script domains",
    exchanges: "Captured exchanges",
    cookies: "Distinct cookies",
    forms: "Form snapshots/submits",
    frameworks: "Frameworks",
    limitations: "Limitations & scope",
    disclaimer: "Passive analysis only. Use BBTR exclusively on sites you own or are explicitly authorized to test. Values are masked; rotate any real credential that was captured.",
    none: "none",
    critical: "critical", high: "high", medium: "medium", low: "low", info: "info"
  },
  tr: {
    title: "BBTR Web Inspector · Pasif Güvenlik Raporu",
    lang: "tr",
    tagline: "Yakalanan tarayıcı oturumunun çevrimdışı, salt okunur güvenlik incelemesi",
    meta: "Rapor bilgileri",
    generated: "Oluşturulma",
    archive: "Arşiv",
    session: "Oturum",
    origin: "Kaynak",
    mode: "Yakalama modu",
    period: "Kayıt aralığı",
    summary: "Özet",
    severity: "Önem",
    findings: "Bulgular",
    noFindings: "Seçilen önem eşiğine uyan bulgu yok.",
    occurrences: "kayıt",
    evidence: "Kanıt (maskelenmiş)",
    recommendation: "Öneri",
    inventory: "Gözlenen envanter",
    origins: "Kaynaklar",
    thirdParty: "Üçüncü taraf alan adları",
    scriptDomains: "Script alan adları",
    exchanges: "Yakalanan takaslar",
    cookies: "Farklı çerezler",
    forms: "Form snapshot/gönderim",
    frameworks: "Framework'ler",
    limitations: "Sınırlamalar ve kapsam",
    disclaimer: "Yalnızca pasif analiz. BBTR'yi sadece sahip olduğunuz veya açıkça test etmeye yetkili olduğunuz sitelerde kullanın. Değerler maskelenmiştir; yakalanan gerçek kimlik bilgilerini döndürün.",
    none: "yok",
    critical: "kritik", high: "yüksek", medium: "orta", low: "düşük", info: "bilgi"
  }
};

const SEV_ORDER = ["critical", "high", "medium", "low", "info"];

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function safeJson(v) {
  return JSON.stringify(v, null, 2).replace(/</g, "\\u003c");
}

function labelsFor(result) {
  return labelsForLang(result?.lang);
}

function listHtml(items, emptyText) {
  if (!items || !items.length) return `<span class="muted">${esc(emptyText)}</span>`;
  return `<ul class="compact">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
}

export function toMarkdown(result) {
  const t = labelsFor(result);
  const s = result.session || {};
  const inv = result.inventory || {};
  const lines = [];
  lines.push(`# ${t.title}`, "", `_${t.tagline}_`, "");
  lines.push(`- **${t.generated}:** ${result.generatedAt || "—"}`);
  lines.push(`- **${t.archive}:** \`${String(result.archive || "—").replace(/`/g, "'")}\``);
  lines.push(`- **${t.session}:** ${s.id ?? "—"} · ${s.origin ?? "—"}`);
  lines.push(`- **${t.mode}:** ${s.captureMode ?? "—"}`);
  lines.push(`- **${t.period}:** ${s.startedAt ?? "—"} → ${s.endedAt ?? "—"}`);
  lines.push("");
  lines.push(`## ${t.summary}`, "");
  lines.push(`| ${t.severity} | ${t.findings} |`, "|---|---:|");
  for (const sev of SEV_ORDER) lines.push(`| ${t[sev]} | ${result.counts?.[sev] ?? 0} |`);
  lines.push("");
  lines.push(`## ${t.findings}`, "");
  if (!result.findings || !result.findings.length) {
    lines.push(t.noFindings, "");
  }
  for (const f of result.findings || []) {
    lines.push(`### [${t[f.severity] || f.severity}] ${f.title} (\`${f.rule}\`)`, "");
    lines.push(f.description || "", "");
    lines.push(`- **${t.occurrences}:** ${f.occurrences}`);
    lines.push("", `**${t.evidence}**`, "");
    for (const ev of f.evidence || []) lines.push("- `" + String(ev).replace(/`/g, "'") + "`");
    lines.push("", `**${t.recommendation}:** ${f.recommendation || ""}`, "");
  }
  lines.push(`## ${t.inventory}`, "");
  lines.push(`- **${t.origins}:** ${(inv.origins || []).join(", ") || t.none}`);
  lines.push(`- **${t.thirdParty}:** ${(inv.thirdPartyDomains || []).join(", ") || t.none}`);
  lines.push(`- **${t.scriptDomains}:** ${(inv.scriptDomains || []).join(", ") || t.none}`);
  lines.push(`- **${t.exchanges}:** ${inv.exchanges ?? 0}`);
  lines.push(`- **${t.cookies}:** ${inv.cookies ?? 0}`);
  lines.push(`- **${t.forms}:** ${inv.forms ?? 0}`);
  lines.push(`- **${t.frameworks}:** ${(inv.frameworks || []).join(", ") || t.none}`);
  lines.push("", `## ${t.limitations}`, "");
  for (const item of result.limitations || []) lines.push(`- ${item}`);
  lines.push("", "---", "", `> ${t.disclaimer}`, "");
  return lines.join("\n");
}

export function toHtml(result) {
  const t = labelsFor(result);
  const s = result.session || {};
  const inv = result.inventory || {};
  const summaryCards = SEV_ORDER.map(
    (sev) => `<div class="card sev-${sev}"><span class="card-label">${esc(t[sev])}</span><strong>${esc(result.counts?.[sev] ?? 0)}</strong></div>`
  ).join("");
  const findingsHtml = (result.findings || []).length
    ? (result.findings || [])
        .map((f) => {
          const ev = (f.evidence || []).length
            ? `<ul class="evidence">${f.evidence.map((x) => `<li><code>${esc(x)}</code></li>`).join("")}</ul>`
            : `<p class="muted">—</p>`;
          return `<article class="finding sev-${esc(f.severity)}">
  <header><span class="badge">${esc(t[f.severity] || f.severity)}</span><h3>${esc(f.title)}</h3><code class="rule">${esc(f.rule)}</code></header>
  <p>${esc(f.description)}</p>
  <p class="muted small">${esc(f.occurrences)} ${esc(t.occurrences)}</p>
  <h4>${esc(t.evidence)}</h4>
  ${ev}
  <h4>${esc(t.recommendation)}</h4>
  <p>${esc(f.recommendation)}</p>
</article>`;
        })
        .join("\n")
    : `<p class="ok">${esc(t.noFindings)}</p>`;

  return `<!doctype html>
<html lang="${esc(t.lang)}"${t.dir === "rtl" ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<meta name="referrer" content="no-referrer">
<title>${esc(t.title)}</title>
<style>
:root{color-scheme:light dark;--bg:#f4f6fa;--panel:#ffffff;--text:#152033;--muted:#5a6780;--line:#d9e1ec;--accent:#0f5bd7;--critical:#8b1e3f;--high:#c0392b;--medium:#b26a00;--low:#2d6a9f;--info:#5a6780}
@media(prefers-color-scheme:dark){:root{--bg:#0c1320;--panel:#131d2e;--text:#e8eef8;--muted:#9aa9be;--line:#26344a;--accent:#6ea8ff;--critical:#ff8fb3;--high:#ff8a7a;--medium:#ffc266;--low:#8fc7ff;--info:#a7b4c8}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:1040px;margin:0 auto;padding:32px 20px 64px}
header.top{border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:24px}
h1{font-size:26px;line-height:1.2;margin:0 0 6px}
h2{font-size:19px;margin:30px 0 12px}
h3{font-size:16px;margin:0}
h4{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:14px 0 6px}
p{margin:8px 0}
.muted{color:var(--muted)}.small{font-size:13px}
.tagline{color:var(--muted);margin:0}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px 20px;margin:18px 0 0;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.meta div{min-width:0}.meta dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.meta dd{margin:2px 0 0;overflow-wrap:anywhere;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.card{background:var(--panel);border:1px solid var(--line);border-left:5px solid var(--info);border-radius:10px;padding:10px 14px;display:flex;flex-direction:column;gap:2px}
.card strong{font-size:24px;line-height:1.1}
.card-label{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.sev-critical{border-left-color:var(--critical)}.card.sev-critical strong{color:var(--critical)}
.sev-high{border-left-color:var(--high)}.card.sev-high strong{color:var(--high)}
.sev-medium{border-left-color:var(--medium)}.card.sev-medium strong{color:var(--medium)}
.sev-low{border-left-color:var(--low)}.card.sev-low strong{color:var(--low)}
.finding{background:var(--panel);border:1px solid var(--line);border-left:5px solid var(--info);border-radius:12px;padding:16px 18px;margin:12px 0}
.finding.sev-critical{border-left-color:var(--critical)}.finding.sev-high{border-left-color:var(--high)}.finding.sev-medium{border-left-color:var(--medium)}.finding.sev-low{border-left-color:var(--low)}
.finding header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}
.finding .rule{font-size:11.5px;color:var(--muted);background:transparent;border:1px solid var(--line);border-radius:999px;padding:1px 8px}
.badge{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding:2px 8px;border-radius:999px;border:1px solid currentColor}
.sev-critical .badge{color:var(--critical)}.sev-high .badge{color:var(--high)}.sev-medium .badge{color:var(--medium)}.sev-low .badge{color:var(--low)}.sev-info .badge{color:var(--info)}
code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.evidence{margin:0;padding:10px 12px;background:color-mix(in srgb,var(--bg) 70%,var(--panel));border:1px solid var(--line);border-radius:8px;list-style:none;display:grid;gap:5px}
.evidence li{overflow-wrap:anywhere;font-size:12.5px}
.inv{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.inv h3{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-bottom:4px}
.compact{margin:0;padding-left:18px;font-size:13px;overflow-wrap:anywhere}
.ok{background:var(--panel);border:1px solid var(--line);border-left:5px solid #2e9e6b;border-radius:10px;padding:14px 16px}
.limits{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 16px 12px 34px;font-size:13px}
footer{margin-top:28px;border-top:1px solid var(--line);padding-top:14px;color:var(--muted);font-size:12.5px}
@media print{body{background:#fff;color:#000}.finding,.card,.meta,.inv,.limits{break-inside:avoid}}
</style>
</head>
<body>
<main>
<header class="top">
  <h1>${esc(t.title)}</h1>
  <p class="tagline">${esc(t.tagline)}</p>
  <dl class="meta">
    <div><dt>${esc(t.generated)}</dt><dd>${esc(result.generatedAt || "—")}</dd></div>
    <div><dt>${esc(t.archive)}</dt><dd>${esc(result.archive || "—")}</dd></div>
    <div><dt>${esc(t.session)}</dt><dd>${esc(s.id ?? "—")} · ${esc(s.origin ?? "—")}</dd></div>
    <div><dt>${esc(t.mode)}</dt><dd>${esc(s.captureMode ?? "—")}</dd></div>
    <div><dt>${esc(t.period)}</dt><dd>${esc(s.startedAt ?? "—")} → ${esc(s.endedAt ?? "—")}</dd></div>
  </dl>
</header>
<section aria-labelledby="summary-h">
  <h2 id="summary-h">${esc(t.summary)}</h2>
  <div class="cards">${summaryCards}</div>
</section>
<section aria-labelledby="findings-h">
  <h2 id="findings-h">${esc(t.findings)}</h2>
  ${findingsHtml}
</section>
<section aria-labelledby="inventory-h">
  <h2 id="inventory-h">${esc(t.inventory)}</h2>
  <div class="inv">
    <div><h3>${esc(t.origins)}</h3>${listHtml(inv.origins, t.none)}</div>
    <div><h3>${esc(t.thirdParty)}</h3>${listHtml(inv.thirdPartyDomains, t.none)}</div>
    <div><h3>${esc(t.scriptDomains)}</h3>${listHtml(inv.scriptDomains, t.none)}</div>
    <div><h3>${esc(t.exchanges)}</h3><p>${esc(inv.exchanges ?? 0)}</p></div>
    <div><h3>${esc(t.cookies)}</h3><p>${esc(inv.cookies ?? 0)}</p></div>
    <div><h3>${esc(t.forms)}</h3><p>${esc(inv.forms ?? 0)}</p></div>
    <div><h3>${esc(t.frameworks)}</h3>${listHtml(inv.frameworks, t.none)}</div>
  </div>
</section>
<section aria-labelledby="limits-h">
  <h2 id="limits-h">${esc(t.limitations)}</h2>
  <ul class="limits">${(result.limitations || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
</section>
<footer>${esc(t.disclaimer)}</footer>
</main>
</body>
</html>
`;
}

export function renderReport(result, format = "md") {
  const f = String(format || "md").toLowerCase();
  if (f === "html") return { format: "html", extension: "html", mime: "text/html; charset=utf-8", content: toHtml(result) };
  if (f === "json") return { format: "json", extension: "json", mime: "application/json; charset=utf-8", content: safeJson(result) };
  return { format: "md", extension: "md", mime: "text/markdown; charset=utf-8", content: toMarkdown(result) };
}

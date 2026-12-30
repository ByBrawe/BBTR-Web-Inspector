#!/usr/bin/env node
// BBTR passive security audit CLI. Offline, read-only, zero dependencies.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadArchive, ArchiveError } from "./lib/archive.mjs";
import { auditArchive, SEVERITIES, normalizeLang, isSupportedLang, LANGUAGE_CODES } from "./lib/audit.mjs";
import { renderReport } from "./lib/report.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERSION = "8.3.0";

const HELP = `BBTR Web Inspector · passive security audit CLI ${VERSION}

Usage:
  bbtr-audit <archive.zip | extracted-folder> [options]

Options:
  --format <markdown|md|html|json>  Output format (default: md)
  --lang <code>                     Report language, 20 supported: ${LANGUAGE_CODES.join(", ")} (default: en)
  --min-severity <critical|high|medium|low|info>  Minimum severity to include (default: info)
  --out <file>                      Write to file instead of stdout
  --fail-on <severity>              Exit with code 2 when findings at or above severity exist
  --help, -h                        Show this help
  --version, -v                     Show version

Examples:
  bbtr-audit ./BBTR-Inspector-2026-12-30.zip --lang tr --format html --out rapor.html
  bbtr-audit ./extracted-archive --format json --min-severity medium

Scope: offline analysis of sessions you captured on your own or authorized sites only.
The audit is passive: it sends no requests and never prints raw secret/cookie values.
`;

function parseArgs(argv) {
  const opts = { format: "md", lang: "en", minSeverity: "info", out: null, failOn: null, archive: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--version" || a === "-v") opts.version = true;
    else if (a === "--format" || a === "-f") opts.format = argv[++i];
    else if (a === "--lang" || a === "-l") opts.lang = argv[++i];
    else if (a === "--min-severity") opts.minSeverity = argv[++i];
    else if (a === "--out" || a === "-o") opts.out = argv[++i];
    else if (a === "--fail-on") opts.failOn = argv[++i];
    else if (a.startsWith("--")) throw new Error(`Unknown option: ${a}`);
    else if (!opts.archive) opts.archive = a;
    else throw new Error(`Unexpected argument: ${a}`);
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n\n${HELP}`);
    process.exitCode = 1;
    return;
  }
  if (opts.help) { process.stdout.write(HELP); return; }
  if (opts.version) { process.stdout.write(VERSION + "\n"); return; }
  if (!opts.archive) {
    process.stderr.write(`Error: archive path is required.\n\n${HELP}`);
    process.exitCode = 1;
    return;
  }
  let format = String(opts.format || "md").toLowerCase();
  if (format === "markdown") format = "md";
  if (!["md", "html", "json"].includes(format)) {
    process.stderr.write(`Error: unsupported format "${opts.format}". Use md, html or json.\n`);
    process.exitCode = 1;
    return;
  }
  if (opts.lang && !isSupportedLang(opts.lang)) {
    process.stderr.write(`Error: unsupported language "${opts.lang}". Use one of: ${LANGUAGE_CODES.join(", ")}.\n`);
    process.exitCode = 1;
    return;
  }
  if (!SEVERITIES.includes(String(opts.minSeverity || "info"))) {
    process.stderr.write(`Error: invalid --min-severity "${opts.minSeverity}". Use one of: ${SEVERITIES.join(", ")}.\n`);
    process.exitCode = 1;
    return;
  }
  if (opts.failOn && !SEVERITIES.includes(opts.failOn)) {
    process.stderr.write(`Error: invalid --fail-on "${opts.failOn}". Use one of: ${SEVERITIES.join(", ")}.\n`);
    process.exitCode = 1;
    return;
  }
  try {
    const archive = loadArchive(opts.archive);
    const result = auditArchive(archive, { lang: normalizeLang(opts.lang), minSeverity: opts.minSeverity });
    const rendered = renderReport(result, format);
    if (opts.out) {
      const outPath = path.resolve(opts.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, rendered.content, "utf8");
      process.stderr.write(`Report written: ${outPath}\n`);
    } else {
      process.stdout.write(rendered.content);
      if (!rendered.content.endsWith("\n")) process.stdout.write("\n");
    }
    if (opts.failOn) {
      const rank = Object.fromEntries(SEVERITIES.map((s, i) => [s, i]));
      if (result.findings.some((f) => rank[f.severity] <= rank[opts.failOn])) process.exitCode = 2;
    }
  } catch (err) {
    if (err instanceof ArchiveError) {
      process.stderr.write(`Archive error: ${err.message}\n`);
    } else {
      process.stderr.write(`Error: ${err?.stack || err}\n`);
    }
    process.exitCode = 1;
  }
}

const invokedDirectly = (() => {
  try {
    return process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
  } catch {
    return true;
  }
})();

if (invokedDirectly) main();

export { parseArgs };

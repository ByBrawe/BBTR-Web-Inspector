#!/usr/bin/env node
// Build the release ZIP for the BBTR Web Inspector extension (only extension/ files, wrapped in a versioned folder).
// Zero dependencies. Usage: node scripts/pack-extension.mjs [--out-dir dist] [--no-prefix]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..");
const EXT_DIR = path.join(REPO_ROOT, "extension");

const EXPECTED_FILES = [
  "content.js", "core.js", "db.js", "download.js", "export.js", "hook.js", "manifest.json",
  "observe.js", "parts.html", "parts.js", "popup.css", "popup.html", "popup.js",
  "schema.js", "viewer.js", "worker.js", "zip.js"
];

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

function dosDateTime(date) {
  const y = Math.max(1980, date.getUTCFullYear());
  const time = ((date.getUTCHours() & 31) << 11) | ((date.getUTCMinutes() & 63) << 5) | (Math.floor(date.getUTCSeconds() / 2) & 31);
  const day = (((y - 1980) & 127) << 9) | (((date.getUTCMonth() + 1) & 15) << 5) | (date.getUTCDate() & 31);
  return { time, day };
}

export function buildZip(entries, date = new Date()) {
  const { time, day } = dosDateTime(date);
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8");
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    if (data.length > 0xfffffffe) throw new Error(`Entry too large for non-ZIP64 writer: ${entry.name}`);
    const crc = crc32(data);
    let method = 8;
    let comp = zlib.deflateRawSync(data, { level: 9 });
    if (comp.length >= data.length) { method = 0; comp = data; }
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(time, 12);
    cd.writeUInt16LE(day, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += local.length + name.length + comp.length;
  }
  if (entries.length > 0xfffe || offset > 0xfffffffe) throw new Error("Archive too large for non-ZIP64 writer.");
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, centralBuf, eocd]);
}

export function packExtension(opts = {}) {
  const outDir = path.resolve(opts.outDir || path.join(REPO_ROOT, "dist"));
  const usePrefix = opts.prefix !== false;
  const extDir = path.resolve(opts.extDir || EXT_DIR);
  const manifest = JSON.parse(fs.readFileSync(path.join(extDir, "manifest.json"), "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(String(manifest.version || ""))) throw new Error("manifest.json has no valid version.");
  const version = manifest.version;

  const actual = fs.readdirSync(extDir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name).sort();
  const missing = EXPECTED_FILES.filter((f) => !actual.includes(f));
  if (missing.length) throw new Error(`extension/ is missing expected file(s): ${missing.join(", ")}`);
  const unexpected = actual.filter((f) => !EXPECTED_FILES.includes(f) && !/^(\.DS_Store|Thumbs\.db)$/.test(f));
  if (unexpected.length) throw new Error(`extension/ contains unexpected file(s) not in the allow-list: ${unexpected.join(", ")}. Update scripts/pack-extension.mjs if intentional.`);

  const entries = actual.map((name) => ({
    name: `${usePrefix ? `BBTR-Web-Inspector-${version}/` : ""}${name}`,
    data: fs.readFileSync(path.join(extDir, name))
  }));
  const zip = buildZip(entries);
  const zipName = usePrefix ? `BBTR-Web-Inspector-${version}.zip` : `BBTR-Web-Inspector-extension-${version}.zip`;
  fs.mkdirSync(outDir, { recursive: true });
  const zipPath = path.join(outDir, zipName);
  fs.writeFileSync(zipPath, zip);
  const hash = crypto.createHash("sha256").update(zip).digest("hex");
  const sumsPath = path.join(outDir, "SHA256SUMS.txt");
  fs.writeFileSync(sumsPath, `${hash}  ${zipName}\n`, "utf8");
  return { version, zipPath, sumsPath, sha256: hash, bytes: zip.length, files: actual, entries: entries.map((e) => e.name) };
}

function main() {
  const args = process.argv.slice(2);
  let outDir = path.join(REPO_ROOT, "dist");
  let prefix = true;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out-dir") outDir = args[++i];
    else if (args[i] === "--no-prefix") prefix = false;
    else if (args[i] === "--help" || args[i] === "-h") {
      process.stdout.write("Usage: node scripts/pack-extension.mjs [--out-dir dist] [--no-prefix]\n");
      return;
    } else {
      process.stderr.write(`Unknown argument: ${args[i]}\n`);
      process.exitCode = 1;
      return;
    }
  }
  try {
    const res = packExtension({ outDir, prefix });
    process.stdout.write(`Packed ${res.files.length} extension files -> ${res.zipPath}\nSHA-256: ${res.sha256}\nSums: ${res.sumsPath}\n`);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exitCode = 1;
  }
}

const isDirect = (() => {
  try {
    return process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
  } catch {
    return false;
  }
})();
if (isDirect) main();

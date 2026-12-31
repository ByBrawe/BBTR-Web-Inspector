// Read-only BBTR archive loader: ZIP (store + deflate, ZIP64 central directory) or extracted folder.
// Never extracts files to disk and never executes archive content.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export class ArchiveError extends Error {
  constructor(message) {
    super(message);
    this.name = "ArchiveError";
  }
}

const MAX_ARCHIVE_BYTES = 512 * 1024 * 1024;
const CONTENT_ENTRY_RE = /\.(json|html?|md|txt|har|js|css|mjs|xml|png|jpe?g|webp|gif|svg|map)$/i;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function findEocd(buf) {
  const min = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      const commentLen = buf.readUInt16LE(i + 20);
      if (i + 22 + commentLen <= buf.length) return i;
    }
  }
  return -1;
}

function readZip(buf, opts = {}) {
  if (!Buffer.isBuffer(buf)) buf = Buffer.from(buf);
  const maxBytes = Number.isFinite(opts.maxBytes) ? opts.maxBytes : MAX_ARCHIVE_BYTES;
  if (buf.length < 22) throw new ArchiveError("Invalid ZIP archive: file is too small.");
  const eocd = findEocd(buf);
  if (eocd < 0) {
    throw new ArchiveError(
      "Invalid or unsupported ZIP archive: end-of-central-directory record not found. Encrypted, multi-volume and non-ZIP files are not supported."
    );
  }
  let total = buf.readUInt16LE(eocd + 10);
  let cdSize = buf.readUInt32LE(eocd + 12);
  let cdOffset = buf.readUInt32LE(eocd + 16);

  if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc < 0 || buf.readUInt32LE(loc) !== 0x07064b50) {
      throw new ArchiveError("Unsupported ZIP64 archive: ZIP64 end-of-central-directory locator is missing.");
    }
    const eocd64 = Number(buf.readBigUInt64LE(loc + 8));
    if (eocd64 < 0 || eocd64 + 56 > buf.length || buf.readUInt32LE(eocd64) !== 0x06064b50) {
      throw new ArchiveError("Unsupported ZIP64 archive: end-of-central-directory record is invalid.");
    }
    total = Number(buf.readBigUInt64LE(eocd64 + 32));
    cdSize = Number(buf.readBigUInt64LE(eocd64 + 40));
    cdOffset = Number(buf.readBigUInt64LE(eocd64 + 48));
  }
  if (cdOffset < 0 || cdSize < 0 || cdOffset + cdSize > buf.length) {
    throw new ArchiveError("Invalid ZIP archive: central directory is out of bounds.");
  }

  const files = [];
  const entries = new Map();
  const skipped = [];
  let p = cdOffset;
  const cdEnd = cdOffset + cdSize;
  for (let i = 0; i < total; i++) {
    if (p + 46 > cdEnd || buf.readUInt32LE(p) !== 0x02014b50) {
      throw new ArchiveError("Invalid ZIP archive: corrupt central directory entry.");
    }
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    let compSize = buf.readUInt32LE(p + 20);
    let size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    let localOffset = buf.readUInt32LE(p + 42);
    if (p + 46 + nameLen + extraLen + commentLen > cdEnd) {
      throw new ArchiveError("Invalid ZIP archive: central directory entry is out of bounds.");
    }
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8").replace(/\\/g, "/");
    if (compSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff) {
      let e = p + 46 + nameLen;
      const extraEnd = e + extraLen;
      while (e + 4 <= extraEnd) {
        const id = buf.readUInt16LE(e);
        const len = buf.readUInt16LE(e + 2);
        const dataStart = e + 4;
        if (dataStart + len > extraEnd) break;
        if (id === 0x0001) {
          let q = dataStart;
          if (size === 0xffffffff && q + 8 <= dataStart + len) { size = Number(buf.readBigUInt64LE(q)); q += 8; }
          if (compSize === 0xffffffff && q + 8 <= dataStart + len) { compSize = Number(buf.readBigUInt64LE(q)); q += 8; }
          if (localOffset === 0xffffffff && q + 8 <= dataStart + len) { localOffset = Number(buf.readBigUInt64LE(q)); q += 8; }
          break;
        }
        e = dataStart + len;
      }
    }
    p += 46 + nameLen + extraLen + commentLen;
    if (!name || name.endsWith("/")) continue;
    if (name.startsWith("/") || name.split("/").includes("..")) {
      throw new ArchiveError(`Invalid ZIP archive: unsafe entry name "${name}".`);
    }
    if (flags & 0x1) throw new ArchiveError(`Unsupported encrypted ZIP entry: ${name}`);
    if (![0, 8].includes(method)) {
      throw new ArchiveError(`Unsupported ZIP compression method ${method} for "${name}" (only store/deflate are supported).`);
    }
    if (!Number.isFinite(size) || size > maxBytes) {
      throw new ArchiveError(`Archive entry "${name}" is too large (${size} bytes > ${maxBytes} bytes limit).`);
    }
    if (localOffset < 0 || localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new ArchiveError(`Invalid ZIP archive: local header for "${name}" is missing.`);
    }
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) throw new ArchiveError(`Invalid ZIP archive: data for "${name}" is truncated.`);
    files.push(name);
    if (!CONTENT_ENTRY_RE.test(name)) {
      skipped.push(name);
      continue;
    }
    const raw = buf.subarray(dataStart, dataEnd);
    let data;
    try {
      data = method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, size || maxBytes) }) : Buffer.from(raw);
    } catch (err) {
      throw new ArchiveError(`Invalid ZIP archive: could not decompress "${name}" (${err.message}).`);
    }
    if (data.length !== size) throw new ArchiveError(`Invalid ZIP archive: size mismatch for "${name}".`);
    if (crc32(data) !== crc) throw new ArchiveError(`Invalid ZIP archive: CRC mismatch for "${name}".`);
    entries.set(name, data);
  }
  return { files, entries, skipped };
}

function parseJsonEntry(entries, name, required = false) {
  if (!entries.has(name)) {
    if (required) throw new ArchiveError(`Archive is missing required file "${name}".`);
    return undefined;
  }
  try {
    return JSON.parse(entries.get(name).toString("utf8"));
  } catch (err) {
    throw new ArchiveError(`Archive file "${name}" is not valid JSON: ${err.message}`);
  }
}

function resolveContentRefs(value, entries, warnings, missing) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = resolveContentRefs(value[i], entries, warnings, missing);
    return value;
  }
  if (!value || typeof value !== "object") return value;
  if (typeof value.file === "string" && typeof value.sha256 === "string") {
    const data = entries.get(value.file);
    if (data) return data.toString("utf8");
    if (!missing.has(value.file)) {
      missing.add(value.file);
      warnings.push(`Missing extracted content file "${value.file}" referenced by events.`);
    }
    return value;
  }
  for (const key of Object.keys(value)) value[key] = resolveContentRefs(value[key], entries, warnings, missing);
  return value;
}

function collectEvents(entries, files, warnings) {
  let events;
  if (entries.has("events.json")) {
    events = parseJsonEntry(entries, "events.json");
  } else {
    const categoryFiles = files.filter((f) => /^categories\/[^/]+\.json$/.test(f));
    if (!categoryFiles.length) {
      throw new ArchiveError('Archive is missing "events.json" (and has no "categories/*.json" files).');
    }
    warnings.push("events.json is missing; events were merged from categories/*.json.");
    events = [];
    for (const f of categoryFiles) {
      const rows = parseJsonEntry(entries, f);
      if (!Array.isArray(rows)) throw new ArchiveError(`Archive file "${f}" must contain a JSON array.`);
      events.push(...rows);
    }
  }
  if (!Array.isArray(events)) throw new ArchiveError('Archive file "events.json" must contain a JSON array.');
  const clean = [];
  const missing = new Set();
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (!e || typeof e !== "object" || typeof e.category !== "string" || typeof e.kind !== "string") {
      warnings.push(`Skipped malformed event at index ${i}.`);
      continue;
    }
    if (e.data && typeof e.data === "object") e.data = resolveContentRefs(e.data, entries, warnings, missing);
    clean.push(e);
  }
  const fromCategories = !files.includes("events.json");
  if (!fromCategories) clean.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));
  return clean;
}

function finalize(session, events, files, archivePath, kind, warnings) {
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    throw new ArchiveError('Archive file "session.json" must contain a JSON object.');
  }
  const hasOrigin = typeof session.origin === "string" && session.origin.length > 0;
  const allPages = session.origin == null && Array.isArray(session.origins) && session.origins.length === 0;
  if (!hasOrigin && !allPages) {
    throw new ArchiveError('Archive file "session.json" is missing "origin".');
  }
  return {
    session,
    events,
    files,
    archivePath,
    kind,
    warnings,
    totalEvents: events.length,
  };
}

function walkDir(rootDir) {
  const files = [];
  const visit = (dir, rel, depth) => {
    if (depth > 12) return;
    let items;
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      if (item.name === "__MACOSX" || item.name === ".DS_Store") continue;
      const full = path.join(dir, item.name);
      const nextRel = rel ? rel + "/" + item.name : item.name;
      if (item.isDirectory()) visit(full, nextRel, depth + 1);
      else if (item.isFile()) files.push(nextRel);
    }
  };
  visit(rootDir, "", 0);
  files.sort();
  return files;
}

function loadFolder(dir, archivePath) {
  const files = walkDir(dir);
  const entries = new Map();
  const warnings = [];
  for (const f of files) {
    if (!CONTENT_ENTRY_RE.test(f)) continue;
    try {
      entries.set(f, fs.readFileSync(path.join(dir, ...f.split("/"))));
    } catch {
      warnings.push(`Could not read ${f}.`);
    }
  }
  if (!entries.has("session.json")) throw new ArchiveError(`Extracted archive folder is missing "session.json": ${dir}`);
  const session = parseJsonEntry(entries, "session.json", true);
  const events = collectEvents(entries, files, warnings);
  return finalize(session, events, files, archivePath, "folder", warnings);
}

const cache = new Map();
const CACHE_LIMIT = 3;

export function clearArchiveCache() {
  cache.clear();
}

export function loadArchive(input, opts = {}) {
  if (typeof input !== "string" || !input.trim()) throw new ArchiveError("Archive path is required.");
  const archivePath = path.resolve(input.trim().replace(/^"|"$/g, ""));
  let stat;
  try {
    stat = fs.statSync(archivePath);
  } catch (err) {
    if (err.code === "ENOENT") {
      throw new ArchiveError(`Archive not found: ${archivePath}. Export a ZIP from the BBTR Web Inspector extension or extract archive files into a folder.`);
    }
    throw new ArchiveError(`Cannot access archive: ${archivePath} (${err.message}).`);
  }
  const cacheKey = archivePath;
  const signature = `${stat.isDirectory() ? "d" : "f"}:${stat.mtimeMs}:${stat.size}`;
  if (!opts.noCache && !stat.isDirectory()) {
    const hit = cache.get(cacheKey);
    if (hit && hit.signature === signature) return hit.value;
  }
  let result;
  try {
    if (stat.isDirectory()) {
      result = loadFolder(archivePath, archivePath);
    } else {
      const buf = fs.readFileSync(archivePath);
      const { files, entries, skipped } = readZip(buf, opts);
      const warnings = [];
      if (skipped.length) warnings.push(`Skipped ${skipped.length} unsupported file type(s): ${skipped.slice(0, 5).join(", ")}`);
      if (!entries.has("session.json")) throw new ArchiveError('Archive is missing required file "session.json".');
      const session = parseJsonEntry(entries, "session.json", true);
      const events = collectEvents(entries, files, warnings);
      result = finalize(session, events, files, archivePath, "zip", warnings);
      cache.set(cacheKey, { signature, value: result });
      if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
    }
  } catch (err) {
    if (err instanceof ArchiveError) throw err;
    throw new ArchiveError(`Could not load archive: ${err.message}`);
  }
  return result;
}

export function listCategories(archive) {
  const map = new Map();
  for (const e of archive.events) {
    const key = `${String(e.category)}\u0000${String(e.kind)}`;
    const entry = map.get(key) || { category: String(e.category), kind: String(e.kind), count: 0 };
    entry.count++;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => a.category.localeCompare(b.category) || a.kind.localeCompare(b.kind));
}

export function archiveMeta(archive) {
  const s = archive.session || {};
  const startedAt = Number.isFinite(Number(s.startedAt)) ? new Date(Number(s.startedAt)).toISOString() : null;
  const endedAt = s.endedAt ? new Date(Number(s.endedAt)).toISOString() : null;
  const modes = new Set();
  const frameworks = new Set();
  for (const e of archive.events) {
    if (e.category === "framework" && typeof e.data?.framework === "string") frameworks.add(e.data.framework);
    else if (e.category === "framework" && typeof e.kind === "string") frameworks.add(e.kind);
  }
  return {
    archive: archive.archivePath,
    kind: archive.kind,
    sizeBytes: undefined,
    sessionId: s.id ?? null,
    origin: s.origin ?? null,
    origins: Array.isArray(s.origins) ? s.origins : s.origin ? [s.origin] : [],
    startedAt,
    endedAt,
    durationMs: startedAt && endedAt ? Math.max(0, Number(s.endedAt) - Number(s.startedAt)) : null,
    eventCount: archive.events.length,
    sessionCount: Number.isFinite(Number(s.count)) ? Number(s.count) : archive.events.length,
    dropped: Number.isFinite(Number(s.dropped)) ? Number(s.dropped) : 0,
    captureMode: typeof s.options?.captureMode === "string" ? s.options.captureMode : null,
    options: s.options && typeof s.options === "object" ? s.options : {},
    categories: Array.isArray(s.categories) && s.categories.length ? s.categories : [...new Set(archive.events.map((e) => e.category))],
    frameworks: [...frameworks],
    warnings: archive.warnings,
    files: archive.files,
    modes: [...modes],
  };
}

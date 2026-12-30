const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { crc32 } = require("./helpers/fixtures.cjs");

const root = path.resolve(__dirname, "..");
const script = path.join(root, "scripts", "pack-extension.mjs");
const EXPECTED = [
  "content.js", "core.js", "db.js", "download.js", "export.js", "hook.js", "manifest.json",
  "observe.js", "parts.html", "parts.js", "popup.css", "popup.html", "popup.js",
  "schema.js", "viewer.js", "worker.js", "zip.js"
];

// Minimal independent ZIP reader (central directory) for verifying the packer output.
function readZip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  assert.ok(eocd >= 0, "EOCD exists");
  const count = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  assert.equal(buf.readUInt16LE(eocd + 4), 0, "single-disk archive");
  assert.equal(buf.readUInt16LE(eocd + 6), 0, "single-disk archive");
  assert.equal(buf.readUInt16LE(eocd + 8), count, "entry count consistency");
  const entries = new Map();
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    p += 46 + nameLen + extraLen + commentLen;
    assert.equal(buf.readUInt32LE(localOffset), 0x04034b50);
    const lName = buf.readUInt16LE(localOffset + 26);
    const lExtra = buf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + lName + lExtra;
    const raw = buf.subarray(start, start + compSize);
    const data = method === 8 ? zlib.inflateRawSync(raw) : raw;
    assert.equal(data.length, size, "size matches for " + name);
    assert.equal(crc32(data), crc, "crc matches for " + name);
    entries.set(name, { method, data });
  }
  assert.equal(p, cdOffset + cdSize);
  return entries;
}

test("pack-extension builds a release ZIP containing only extension files", async () => {
  const mod = await import(pathToFileURL(script).href);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "extension", "manifest.json"), "utf8"));
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-pack-"));
  const res = mod.packExtension({ outDir });
  assert.equal(res.version, manifest.version);
  assert.equal(res.zipPath, path.join(outDir, `BBTR-Web-Inspector-${manifest.version}.zip`));
  const zipBuf = fs.readFileSync(res.zipPath);
  assert.equal(res.sha256, crypto.createHash("sha256").update(zipBuf).digest("hex"));
  const sums = fs.readFileSync(path.join(outDir, "SHA256SUMS.txt"), "utf8");
  assert.equal(sums, `${res.sha256}  BBTR-Web-Inspector-${manifest.version}.zip\n`);
  const entries = readZip(zipBuf);
  const prefix = `BBTR-Web-Inspector-${manifest.version}/`;
  const expectedNames = EXPECTED.map((f) => prefix + f).sort();
  assert.deepEqual([...entries.keys()].sort(), expectedNames);
  for (const file of EXPECTED) {
    const packed = entries.get(prefix + file).data;
    const original = fs.readFileSync(path.join(root, "extension", file));
    assert.ok(packed.equals(original), `${file} content identical`);
  }
  const manifestPacked = JSON.parse(entries.get(prefix + "manifest.json").data.toString("utf8"));
  assert.equal(manifestPacked.version, manifest.version);
  assert.ok(![...entries.keys()].some((n) => /agent\.md|ORNEK|integrations|mcp\//i.test(n)));

  // CLI --out-dir works and --no-prefix omits the folder
  const outDir2 = path.join(outDir, "cli");
  const r = spawnSync(process.execPath, [script, "--out-dir", outDir2, "--no-prefix"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const zip2 = path.join(outDir2, `BBTR-Web-Inspector-extension-${manifest.version}.zip`);
  assert.ok(fs.existsSync(zip2));
  const e2 = readZip(fs.readFileSync(zip2));
  assert.deepEqual([...e2.keys()].sort(), [...EXPECTED].sort());
  assert.equal(e2.get("manifest.json").data.toString("utf8"), fs.readFileSync(path.join(root, "extension", "manifest.json"), "utf8"));
});

test("pack-extension rejects missing or unexpected files in extension/", async () => {
  const mod = await import(pathToFileURL(script).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bbtr-pack-bad-"));
  const extDir = path.join(tmp, "extension");
  fs.mkdirSync(extDir);
  for (const f of EXPECTED) fs.copyFileSync(path.join(root, "extension", f), path.join(extDir, f));
  fs.writeFileSync(path.join(extDir, "notes.txt"), "should not ship");
  assert.throws(() => mod.packExtension({ extDir, outDir: path.join(tmp, "out") }), /unexpected file/);
  fs.unlinkSync(path.join(extDir, "notes.txt"));
  fs.unlinkSync(path.join(extDir, "popup.js"));
  assert.throws(() => mod.packExtension({ extDir, outDir: path.join(tmp, "out") }), /missing expected file/);
});

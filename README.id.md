# Inspektur Web BBTR

**Menangkap. Memeriksa. Mengeras.**

[Semua bahasa](#bahasa) · [Situs Web](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Panduan MCP](docs/MCP.md) · [Pengaturan agen coding](docs/CLIENTS.md) · [Rilis](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [Lisensi MIT](LICENSE)

BBTR Web Inspector adalah ekstensi Chrome Manifest V3 yang mencatat sesi web **secara lokal**: lalu lintas jaringan, DOM, penyimpanan, formulir, tangkapan layar, dan status kerangka kerja. **Server MCP** dan **audit CLI** yang bebas ketergantungan memungkinkan agen AI memeriksa arsip tersebut secara offline dan menjalankan **audit keamanan pasif 37 aturan**.

> **Cakupan:** Gunakan hanya pada situs yang Anda miliki atau yang secara eksplisit diizinkan untuk diuji. Alat ini bersifat pasif: tidak memutar ulang permintaan, mengeksploitasi apa pun, atau mengambil/mentransfer cookie atau token dari akun pihak ketiga. Temuan audit tidak membuktikan adanya eksploitasi; verifikasi secara manual.

## Isi

- [Bahasa](#bahasa)
- [Sorotan](#highlight)
- [Instalasi](#instalasi)
- [Menggunakan ekstensi](#menggunakan-ekstensi)
- [Mode pengambilan](#mode-pengambilan)
- [Format arsip](#format-arsip)
- [Audit keamanan pasif (CLI)](#audit-keamanan-pasif-cli)
- [Server MCP](#server-mcp)
- [Tata letak repositori](#tata-letak-repositori)
- [Pengembangan dan pengujian](#pengembangan-dan-pengujian)
- [Privasi dan keamanan](#privasi-dan-keamanan)
- [Lisensi](#lisensi)

## Highlight

- **4 mode pengambilan** — **Ringan**, **Seimbang**, **Dalam** dan **Klon** default. Mode hanya mengubah anggaran baris, ukuran dan waktu; 21 fitur matikan dan 8 opsi data sensitif tetap independen.
- **Alamat proyek opsional** — kolom alamat popup mulai kosong. Biarkan kosong untuk mencatat semua halaman dan tab HTTP(S); masukkan alamat untuk membatasi pengambilan pada asal tersebut.
- **Mulai di jendela Chrome baru** — opsi aktif default membuka jendela Chrome baru saat perekaman dimulai, dan tab HTTP(S) yang dibuka di sana (atau lebih baru) bergabung dengan sesi secara otomatis.
- **Pengambilan sesi komprehensif** — Permintaan HTTP(S), badan dan header pengambilan/XHR, peristiwa WebSocket/SSE, ekspor HAR 1.2, snapshot DOM/HTML, bidang formulir dan pengiriman, localStorage/sessionStorage, tanda cookie (dengan nilai opsional), IndexedDB, Penyimpanan Cache, OPFS, Service Worker, Kunci Web, kinerja, konsol dan log kesalahan, tangkapan layar.
- **Visibilitas kerangka kerja** — Pohon komponen React, Vue 2/3 dan Angular; `hookKinds` memisahkan status/ref/efek/panggilan balik/memo; Ekstraksi Next.js Pages Router `#__NEXT_DATA__`.
- **Audit keamanan pasif 37 aturan** — rahasia bocor ke klien, kunci API LLM yang digunakan dari browser, konten campuran, SRI/CSP yang hilang, cookie yang tidak aman atau berlebihan, kesalahan konfigurasi CORS, respons sensitif yang dapat di-cache, formulir kata sandi, jejak tumpukan yang terbuka, dan pengungkapan informasi. Semua bukti ditutupi; laporan dalam **20 bahasa** sebagai HTML, Markdown, atau JSON (teks aturan lengkap dalam bahasa Inggris dan Turki, UI laporan yang dilokalkan dengan deskripsi aturan bahasa Inggris untuk 18 bahasa lainnya).
- **Penyiapan server MCP dan agen pengkodean** — tidak ada ketergantungan di luar Node.js, JSON-RPC 2.0 melalui stdio. 9 alat, 3 sumber daya, 2 petunjuk. `scripts/setup-mcp.mjs` mencetak atau menulis konfigurasi siap pakai untuk Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline dan Zed.
- **Lokal dan transparan** — tanpa backend, iklan, analisis, atau telemetri. Rekaman langsung di IndexedDB lokal browser; arsip diekspor sebagai file ZIP lokal.

## Instalasi

### 1. Ekstensi Chrome

ZIP rilis hanya berisi 17 file ekstensi (`manifest.json` dan skrip ekstensi); server MCP, CLI, dan pengujian tetap berada di repositori.

1. [Unduh ZIP terbaru](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (atau [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) secara langsung) dan verifikasi dengan `SHA256SUMS.txt`.
2. Ekstrak ZIPnya. Ini berisi folder `BBTR-Web-Inspector-8.3.0/`.
3. Buka `chrome://extensions` di Chrome dan aktifkan **Mode pengembang** di pojok kanan atas.
4. Klik **Load unpacked** dan pilih folder yang diekstrak. Sematkan ikon ekstensi ke toolbar Anda.

Jika Anda mengkloning repositori, Anda dapat memuat folder `extension/` dengan cara yang sama. Tidak ada distribusi Toko Web Chrome.

### 2. Server MCP dan CLI

- Membutuhkan **Node.js 22 atau lebih baru** (`node --version`). Tidak ada ketergantungan lain; `npm install` tidak diperlukan.
- Kloning repositori atau unduh rilis ZIP:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Hasilkan konfigurasi untuk agen pengkodean Anda (tambahkan `--write` untuk membuat/menggabungkan file lokal proyek):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Lihat [docs/CLIENTS.md](docs/CLIENTS.md) untuk setiap klien, [docs/MCP.md](docs/MCP.md) untuk referensi server, dan [Bahasa](#bahasa) untuk README dalam bahasa lain.

## Bahasa

Terjemahan README: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Terjemahan situs web tersedia di [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/id/).

## Menggunakan ekstensi

1. Klik ikon **BBTR Web Inspector** di toolbar.
2. **Alamat proyek (opsional)** dimulai dengan kosong. Biarkan kosong untuk merekam semua halaman HTTP(S) di browser. Untuk membatasi pengambilan pada situs tertentu, masukkan alamat (misalnya `https://staging.example.com`); tambahkan lebih banyak asal, satu per baris, di bawah **Alamat proyek tambahan (opsional)** jika diperlukan.
3. Pilih **mode pengambilan** dan tinjau opsi di bawah **Cakupan pengambilan**. Mode defaultnya adalah **Klon** dan 8 opsi sensitif diaktifkan secara default.
4. **Buka jendela Chrome baru saat perekaman dimulai** dicentang secara default. Mengklik **Mulai merekam** akan membuka jendela Chrome baru; halaman yang Anda buka di sana atau di tab HTTP(S) yang lebih baru dicatat. Hapus centang untuk tetap bekerja di tab yang ada. Selama perekaman, Anda dapat menggunakan **Capture a screenshot of this tab** untuk melampirkan screenshot dari tab saat ini.
5. Klik **Berhenti merekam**. Dalam daftar **Sesi arsip**, gunakan **Unduh ZIP** untuk mengunduh arsip; **Hapus** menghapus rekaman lokal. Sesi semua halaman tercantum sebagai **Semua halaman**.

> Label popup di atas dilokalkan agar mudah dibaca; UI popup langsung saat ini dikirimkan dengan label Turki.

**Sesi besar.** Saat sesi melebihi ambang batas peristiwa atau ukuran, ekstensi akan membuka halaman downloadnya (`parts.html`). Dari sana Anda dapat mengunduh satu ZIP, menulis bagian dan `index.json` ke dalam folder di browser yang mendukung `showDirectoryPicker`, atau mengunduh file secara berurutan. Untuk menggabungkan bagian-bagian folder menjadi satu arsip ZIP64 yang dapat dibaca oleh server MCP/CLI:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Peringatan data sensitif:** Dengan mengaktifkan opsi sensitif (default di setiap mode, termasuk Clone), arsip mungkin berisi nilai token dan cookie teks biasa, catatan penyimpanan/IndexedDB, nilai formulir, status kerangka kerja, HTML mentah, serta header dan isi HTTP/WebSocket/SSE. Matikan apa yang tidak Anda perlukan, gunakan arsip hanya untuk proyek Anda sendiri dan jangan membaginya dengan orang yang tidak Anda percayai. Alat MCP menyunting nilai sensitif secara default saat membaca; file arsip mentah tidak memiliki perlindungan itu.

## Mode pengambilan

Mode hanya mengubah batas dan batas waktu. Pengalihan fitur (21 opsi boolean) dan 8 opsi sensitif tetap independen di setiap mode.

| Modus | Terbaik untuk | DB Terindeks | DOM HTML/node | Kerangka | Batas waktu |
| --- | --- | --- | --- | --- | --- |
| Cahaya | Pengambilan gambar yang cepat dan hemat sumber daya | 15 DB · 60 baris debug | 150 KB / 800 | 60 komponen · 12 kait · Data berikutnya 30 KB | 3000 ms |
| Seimbang | Pengembangan dan debugging sehari-hari | 40 DB · 120 baris debug | 300 KB / 1200 | 120 komponen · 25 kait · Data berikutnya 60 KB | 5000 ms |
| Dalam | SPA yang kompleks dan halaman yang banyak data | 50 DB · 160 baris debug | 400 KB / 1600 | 180 komponen · 40 kait · Data berikutnya 100 KB | 7000 ms |
| Klon **(default)** | Arsip terlengkap | 60 DB · 200 baris debug | 500KB/2000 | 240 komponen · 50 kait · Data berikutnya 160 KB | 10.000 ms |

Anggaran tambahan (baris IndexedDB, Penyimpanan Cache, OPFS, interval snapshot kerangka kerja) ditentukan dalam tabel `CAPTURE_MODES` di `extension/core.js` dan diverifikasi oleh `tests/extension-v82.test.cjs`.

**21 opsi fitur::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 opsi sensitif (default aktif):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Format arsip

ZIP yang diunduh dengan ekstensi (atau bentuk folder yang diekstraksi) berisi:

| Masuk | Konten |
| --- | --- |
| `session.json` | Id sesi, asal, rentang waktu, mode pengambilan, opsi, info kerangka kerja, ringkasan kategori |
| `summary.json` | Jumlah peristiwa, statistik permintaan/kesalahan, median dan waktu p95 |
| `events.json` | Semua acara (kategori, jenis, stempel waktu, tab, data) |
| `report.html` | Penampil BBTR interaktif, atau laporan statis yang lolos tanpa skrip saat penampil tidak tersedia |
| `ANALYSIS.md` | Analisis sesi penurunan harga (termasuk peringatan data sensitif) |
| `network.har` | HAR 1.2 (dengan entri WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Peristiwa per kategori (digunakan sebagai pemuatan fallback) |
| `screenshots/<event-id>.png` | Tangkapan layar (diekstraksi dari URL data di acara) |

Sesi semua halaman dimulai dengan kolom alamat kosong menyimpan `origin: null` dan `origins: []` di `session.json`; pemuat arsip MCP menerima bentuk ini. Loader membaca ZIP (simpan + deflate, termasuk ZIP64) dan arsip folder, dapat kembali ke `categories/*.json`, memvalidasi CRC/ukuran, menolak nama yang tidak aman dan entri terenkripsi, dan **tidak pernah mengekstrak** arsip ke disk.

## Audit keamanan pasif (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Pilihan | Nilai | Bawaan |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Jalur file laporan (folder induk dibuat) | cetak ke stdout |
| `--fail-on` | Keluar dengan kode `2` jika ada temuan yang berada pada atau di atas tingkat keparahan ini | mati |
| `--help`, `-h` / `--version`, `-v` | Bantuan / versi | — |

**Kode keluar:** `0` berhasil, kesalahan `1` (argumen tidak valid, arsip hilang/rusak), ambang batas `2` `--fail-on` terlampaui.

**Bahasa:** 20 kode bahasa ditambah alias lokal seperti `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Bahasa Inggris dan Turki mencakup judul aturan, deskripsi, rekomendasi, dan batasan yang diterjemahkan sepenuhnya. 18 bahasa lainnya melokalkan judul laporan, header tabel, label tingkat keparahan, label ringkasan, dan arah RTL (Arab, Persia); deskripsi aturan dan batasannya kembali ke bahasa Inggris. Lihat [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Kelompok dari 37 aturan:**

- **Rahasia dan LLM:** rahasia dalam HTML, header/isi permintaan, isi respons, URL, nilai/kunci penyimpanan, dan status kerangka kerja; Kunci API penyedia LLM yang digunakan dari browser dan lalu lintas API LLM sisi browser; JWT `exp` atau `alg=none` yang berumur panjang dan hilang.
- **Kebijakan header dan browser:** Kredensial CORS `*` +, asal + kredensial CORS `null`, respons sensitif/terautentikasi yang dapat di-cache tanpa `Cache-Control: no-store`, CSP lemah/hilang, header keamanan tidak ada, SRI tidak ada, `target="_blank"` tanpa `noopener`, spanduk server.
- **Keamanan transportasi:** konten campuran (aktif/pasif/permintaan), target formulir HTTP, bidang kata sandi pada halaman HTTP, bidang kredensial yang dikirimkan dengan GET, formulir kata sandi yang memposting lintas asal, asal tidak aman.
- **Cookie:** tidak ada Secure, HttpOnly, SameSite, `SameSite=None`, cakupan domain induk yang terlalu luas, dan pelanggaran awalan `__Host-`/`__Secure-`.
- **Pengungkapan informasi:** peta sumber publik dan referensi `sourceMappingURL`, kesalahan tumpukan/SQL/debug dalam respons, file sensitif atau permintaan cadangan (`.env`, `.git`, konfigurasi, dump).

Daftar aturan lengkap ada di `RULES` di dalam `mcp/lib/audit.mjs` dan juga ditampilkan sebagai sumber daya MCP `bbtr://audit-rules`. Semua bukti ditutupi; rahasia mentah, cookie, dan token tidak pernah ditulis ke laporan. Laporan HTML bebas skrip, lolos, mandiri, dan dilindungi oleh `Content-Security-Policy`.

**Keterbatasan:** Audit bersifat pasif dan heuristik. Ia hanya melihat apa yang ditangkap oleh ekstensi; Header respons HTTP dokumen utama biasanya tidak ditangkap (konfirmasi temuan header yang hilang dengan `curl` atau DevTools). Pemeriksaan HTML berbasis regex pada cuplikan HTML yang diambil. Temuan ini tidak membuktikan adanya eksploitasi.

## server MCP

`mcp/server.mjs` adalah server MCP bebas ketergantungan yang menggunakan JSON-RPC 2.0 yang dibatasi baris baru melalui stdio. Versi protokol: `2025-06-18` (default), `2025-03-26`, `2024-11-05`. Jalur arsip mungkin absolut atau relatif terhadap `BBTR_ARCHIVE_DIR` (default: direktori kerja server).

Contoh konfigurasi klien (Kode Claude / gaya Kursor `.mcp.json`):

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": {
        "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives"
      }
    }
  }
}
```

**9 alat:**

| Alat | Apa fungsinya | Catatan |
| --- | --- | --- |
| `bbtr_open_archive` | Metadata sesi, asal, rentang waktu, mode, opsi, tanda data sensitif, kerangka kerja, kategori, file | Mulai di sini |
| `bbtr_query_events` | Acara paginasi difilter berdasarkan kategori/jenis/tab/waktu/teks | Data kejadian mentah (analisis lokal) |
| `bbtr_search` | Penelusuran teks lengkap di seluruh acara | Pertandingan kompak |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Nilai header sensitif dan parameter URL disunting; badan butuh `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Nilai akan disunting kecuali `includeValues: true` diteruskan secara eksplisit |
| `bbtr_forms` | Bidang formulir dan pengiriman | Nilai disunting secara default |
| `bbtr_framework` | Snapshot React/Vue/Angular/Berikutnya | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Audit pasif 37 aturan (`json` / `md`, 20 bahasa) | Bukti selalu ditutupi |
| `bbtr_export_report` | Menulis file laporan HTML + Penurunan harga offline | Menolak untuk menulis di dalam folder arsip yang diekstraksi |

**Sumber daya:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Permintaan:** `security-review` dan `session-debug` (keduanya menggunakan `archive` dan `lang`; bahasa balasan dapat berupa salah satu dari 20 bahasa yang didukung).

Tabel parameter lengkap, pengaturan klien, contoh alur kerja agen dan pemecahan masalah: [docs/MCP.md](docs/MCP.md) · [pengaturan agen pengkodean](docs/CLIENTS.md).

## Tata letak repositori

```text
extension/            Chrome MV3 extension (17 files; only these go into the release ZIP)
mcp/
  server.mjs          Dependency-free stdio MCP server
  audit.mjs           Passive audit CLI (bbtr-audit)
  lib/                archive.mjs, audit.mjs, report.mjs, i18n.mjs (20 languages)
scripts/
  pack-extension.mjs  Allow-listed release ZIP + SHA256SUMS.txt builder
  setup-mcp.mjs       MCP config generator for coding agents (JSON/TOML)
site/                 GitHub Pages (TR root + EN /en/, sample reports, llms.txt, sitemap)
tests/                Node test suites (extension, MCP, CLI, packaging, site, all-pages)
integrations/         Optional offline/developer integrations (see docs/INTEGRATIONS.md)
docs/                 MCP, client setup and integration guides (EN/TR)
.github/workflows/    CI, GitHub Pages deployment, release publishing
```

## Pengembangan dan pengujian

Persyaratan: Node.js 22+ (dikembangkan pada Node 26). Tidak ada ketergantungan waktu proses.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: perilaku ekstensi di bawah tiruan Node VM/DOM (bukan pengujian Chromium atau perangkat sebenarnya).
- `tests/all-pages.test.cjs`: pengambilan semua halaman alamat kosong, jendela Chrome baru saat awal, ekspor semua halaman dan kompatibilitas pemuat/audit/laporan MCP.
- `tests/mcp.test.cjs`: pemuat arsip, audit, laporan, 20 bahasa, CLI, server MCP (stdio) dan redaksi.
- `tests/pack.test.cjs`: memverifikasi rilis ZIP hanya berisi 17 file ekstensi.
- `tests/site.test.cjs`: tautan situs statis, tag meta, peta situs, dan contoh laporan.
- `tests/helpers/fixtures.cjs`: rahasia sintetis dan arsip pengujian 28 acara yang kaya.

Skrip pengemasan hanya menggabungkan 17 file yang diizinkan dan gagal pada file yang hilang atau tidak terduga. CI membuat ZIP, menyebarkan Halaman GitHub, dan melampirkan ZIP serta checksum ke Rilis GitHub yang diberi tag.

## Privasi dan keamanan

- **Tanpa telemetri, tanpa backend.** Ekstensi tidak mengirim data ke mana pun. Rekaman tetap berada di IndexedDB lokal browser.
- **Arsip dapat berisi data sensitif.** Defaultnya aktif; persempit cakupannya dan tinjau arsipnya sebelum dibagikan.
- **MCP/CLI tidak menggunakan akses jaringan.** Mereka hanya membaca file lokal; laporan ditulis hanya jika `--out` / `outPath` diberikan secara eksplisit.
- **Penggunaan yang bertanggung jawab.** Hanya situs atau target Anda sendiri yang diberi izin tertulis untuk diuji. Lihat [PRIVACY.md](PRIVACY.md) dan [SECURITY.md](SECURITY.md).

Untuk laporan kerentanan, silakan gunakan **Keamanan → Laporkan kerentanan** di repositori GitHub alih-alih membuka terbitan publik.

## Lisensi

MIT — Hak Cipta (c) 2026 OlehBrawe. Lihat [LICENSE](LICENSE).

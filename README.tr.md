# BBTR Web Inspector

**Yakala. İncele. Sıkılaştır.**

[Tüm diller](#diller) · [English (README.md)](README.md) · [Web sitesi](https://bybrawe.github.io/BBTR-Web-Inspector/) · [MCP kılavuzu](docs/MCP.tr.md) · [Kodlama araçları kurulumu](docs/CLIENTS.tr.md) · [Sürümler](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [MIT Lisansı](LICENSE)

BBTR Web Inspector; Chrome Manifest V3 eklentisiyle ağ trafiğini, DOM'u, depolamayı, formları, ekran görüntülerini ve framework state'ini **yerel olarak** kaydeden bir web oturumu kaydedicisidir. Yanında gelen bağımlılıksız **MCP sunucusu** ve **denetim CLI'si**, yapay zekâ ajanlarının bu arşivleri çevrimdışı incelemesini ve **37 kurallı pasif güvenlik denetimi** yapmasını sağlar.

> **Kullanım sınırı:** Yalnızca sahibi olduğunuz veya açıkça test etmeye yetkili olduğunuz sitelerde kullanın. Araç pasiftir: istek tekrarlamaz, sömürü denemez, üçüncü taraf hesaplarından çerez/token toplamaz veya aktarmaz. Denetim bulguları sömürülebilirliği kanıtlamaz; elle doğrulanmalıdır.

## İçindekiler

- [Diller](#diller)
- [Öne çıkanlar](#öne-çıkanlar)
- [Kurulum](#kurulum)
- [Eklentiyi kullanma](#eklentiyi-kullanma)
- [Yakalama modları](#yakalama-modları)
- [Arşiv formatı](#arşiv-formatı)
- [Pasif güvenlik denetimi (CLI)](#pasif-güvenlik-denetimi-cli)
- [MCP sunucusu](#mcp-sunucusu)
- [Depo yapısı](#depo-yapısı)
- [Geliştirme ve testler](#geliştirme-ve-testler)
- [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)
- [Lisans](#lisans)

## Öne çıkanlar

- **4 yakalama modu** — `hafif`, `dengeli`, `derin` ve varsayılan `klon`. Modlar yalnızca satır, boyut ve zaman bütçelerini değiştirir; 21 özellik anahtarı ve 8 hassas veri seçeneği bağımsız kalır.
- **İsteğe bağlı proje adresi** — popup'teki adres alanları boş gelir. Boş bırakırsanız tüm HTTP(S) sayfaları ve sekmeleri kaydedilir; adres girerseniz kayıt o origin'lerle sınırlanır.
- **Yeni Chrome penceresiyle başlatma** — varsayılan açık olan seçenek, kayıt başlarken yeni bir Chrome penceresi açar; bu pencerede ve sonradan açılan HTTP(S) sekmeleri kayda katılır.
- **Kapsamlı oturum kaydı** — HTTP(S) istekleri, fetch/XHR gövde ve başlıkları, WebSocket/SSE olayları, HAR 1.2 dışa aktarımı, DOM/HTML snapshot'ı, form alanları ve gönderimleri, localStorage/sessionStorage, çerez bayrakları (isteğe bağlı değerlerle), IndexedDB, Cache Storage, OPFS, Service Worker, Web Locks, performans, konsol ve hata kayıtları, ekran görüntüleri.
- **Framework görünürlüğü** — React, Vue 2/3, Angular bileşen ağacı; `hookKinds` ile state/ref/effect/callback/memo ayrımı; Next.js Pages Router için `#__NEXT_DATA__` çıkarımı.
- **37 kurallı pasif güvenlik denetimi** — istemciye sızan gizli değerler, tarayıcıdan kullanılan LLM API anahtarları, karma içerik, eksik SRI/CSP, güvensiz veya aşırı geniş çerezler, CORS yapılandırma hataları, önbelleğe alınabilen hassas yanıtlar, şifre formları, açığa çıkan yığın izleri ve bilgi sızıntıları. Tüm kanıtlar maskelenir; **20 dilde** HTML, Markdown ve JSON rapor (İngilizce ve Türkçe tam kural metinleri, diğer 18 dilde yerelleştirilmiş arayüz + İngilizce kural açıklamaları).
- **MCP sunucusu ve kodlama araçları kurulumu** — Node.js dışında bağımlılık yok, stdio üzerinden JSON-RPC 2.0. 9 araç, 3 kaynak, 2 hazır istem. Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline ve Zed için hazır ayar üreten `scripts/setup-mcp.mjs` betiği.
- **Yerel ve şeffaf** — arka uç yok, reklam yok, analitik yok, telemetri yok. Kayıtlar tarayıcı içi IndexedDB'de tutulur; arşivler yerel diske ZIP olarak indirilir.

## Kurulum

### 1. Chrome eklentisi

Sürüm ZIP'i yalnızca 17 eklenti dosyasını içerir (`manifest.json` ve eklenti betikleri); MCP sunucusu, CLI ve testler depoda kalır.

1. [Son sürüm ZIP'ini indirin](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (veya doğrudan [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip)) ve `SHA256SUMS.txt` ile doğrulayın.
2. ZIP'i bir klasöre çıkarın. İçinde `BBTR-Web-Inspector-8.3.0/` klasörü bulunur.
3. Chrome'da `chrome://extensions` adresini açın ve sağ üstten **Geliştirici modu**'nu açın.
4. **Paketlenmemiş öğe yükle** düğmesine basıp çıkardığınız klasörü seçin. Eklenti simgesini araç çubuğuna sabitleyin.

Depoyu klonladıysanız `extension/` klasörünü doğrudan aynı yöntemle yükleyebilirsiniz. Chrome Web Store dağıtımı yoktur.

### 2. MCP sunucusu ve CLI

- **Node.js 22 veya üzeri** gerekir (`node --version`). Başka bağımlılık yoktur; `npm install` gerekmez.
- Depoyu klonlayın veya sürüm ZIP'ini indirin:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Kodlama aracınız için hazır ayar üretin (proje içi dosyaları yazmak için `--write`):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Ayrıntılar: [docs/CLIENTS.tr.md](docs/CLIENTS.tr.md) · [docs/MCP.tr.md](docs/MCP.tr.md) · [English](docs/CLIENTS.md).

## Diller

README çevirileri: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Web sitesi çevirileri: [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/).

## Eklentiyi kullanma

1. Araç çubuğundaki **BBTR Web Inspector** simgesine tıklayın.
2. **Proje adresi (isteğe bağlı)** alanı boş gelir. Boş bırakırsanız tarayıcıdaki tüm HTTP(S) sayfaları kaydedilir. Yalnızca belirli siteleri izlemek isterseniz adresi yazın (ör. `https://staging.example.com`); birden fazla adres için **Ek proje adresleri (isteğe bağlı)** bölümüne her satıra bir adres ekleyin.
3. **Yakalama modu**'nu seçin ve **Kayıt kapsamı** altındaki seçenekleri gözden geçirin. Varsayılan **Klon** modudur ve 8 hassas seçenek varsayılan olarak açıktır.
4. **Kaydı başlatınca yeni Chrome penceresi aç** seçeneği varsayılan olarak işaretlidir. **Kaydı başlat** düğmesine bastığınızda yeni bir Chrome penceresi açılır; bu pencerede ve sonradan açtığınız HTTP(S) sekmeleri izlenir. İsterseniz seçeneği kapatıp mevcut sekmelerde gezinmeye devam edebilirsiniz. Kayıt sırasında **Bu sekmenin ekran görüntüsünü al** ile anlık görüntü ekleyebilirsiniz.
5. **Kaydı durdur** düğmesine basın. **Oturum arşivi** listesinde oturumun yanındaki **ZIP indir** ile arşivi indirin; **Sil** yerel kaydı kaldırır. Tüm sayfalar kaydedilen oturumlar `Tüm sayfalar` etiketiyle listelenir.

**Büyük oturumlar.** Oturum belirli bir olay veya boyut eşiğini aştığında eklenti indirme sayfasını (`parts.html`) açar. Buradan tek ZIP indirebilir, `showDirectoryPicker` destekleyen tarayıcılarda parçaları ve `index.json` dosyasını bir klasöre yazabilir veya dosyaları sırayla indirebilirsiniz. Klasör olarak dışa aktarılan parçaları MCP/CLI'nin okuyabileceği tek bir ZIP64 arşivine birleştirmek için:

```bash
python integrations/merge-parts.py <parca-klasoru> birlesik.zip
node mcp/audit.mjs birlesik.zip --lang tr --format html --out rapor.html
```

**Hassas veri uyarısı:** Klon dahil tüm modlarda hassas seçenekler açıkken arşiv; çerez ve token değerleri, depolama/IndexedDB kayıtları, form değerleri, framework state, ham HTML ve HTTP/WebSocket/SSE başlık ve gövdelerini **düz metin** içerebilir. İstemediğiniz seçenekleri kapatın, arşivleri yalnızca kendi projelerinizde kullanın ve güvenmediğiniz kişilerle paylaşmayın. MCP araçları okuma sırasında hassas değerleri varsayılan olarak maskeler; ancak ham arşiv dosyası bu korumayı içermez.

## Yakalama modları

Modlar yalnızca limitleri ve zaman aşımlarını değiştirir. Özellik onay kutuları (21 boolean seçenek) ve 8 hassas seçenek her modda bağımsız olarak açılıp kapatılabilir.

| Mod | Kullanım | IndexedDB | DOM HTML / düğüm | Framework | Zaman aşımı |
| --- | --- | --- | --- | --- | --- |
| `hafif` | Hızlı, düşük kaynak tüketimi | 15 DB · 60 debug satırı | 150 KB / 800 | 60 bileşen · 12 hook · Next verisi 30 KB | 3000 ms |
| `dengeli` | Günlük geliştirme ve hata ayıklama | 40 DB · 120 debug satırı | 300 KB / 1200 | 120 bileşen · 25 hook · Next verisi 60 KB | 5000 ms |
| `derin` | Karmaşık SPA ve veri yoğun sayfalar | 50 DB · 160 debug satırı | 400 KB / 1600 | 180 bileşen · 40 hook · Next verisi 100 KB | 7000 ms |
| `klon` **(varsayılan)** | En eksiksiz arşiv | 60 DB · 200 debug satırı | 500 KB / 2000 | 240 bileşen · 50 hook · Next verisi 160 KB | 10000 ms |

Ek bütçeler (IndexedDB satırları, Cache Storage, OPFS, framework snapshot aralığı) `extension/core.js` içindeki `CAPTURE_MODES` tablosunda tanımlıdır ve `tests/extension-v82.test.cjs` ile doğrulanır.

**21 özellik seçeneği:** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 hassas seçenek (varsayılan açık):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Arşiv formatı

Eklentinin indirdiği ZIP arşivi (veya klasör olarak açılmış hali) şu girdileri içerir:

| Girdi | İçerik |
| --- | --- |
| `session.json` | Oturum kimliği, origin(ler), zaman aralığı, yakalama modu, seçenekler, framework bilgisi, kategori özeti |
| `summary.json` | Olay sayıları, istek/hata istatistikleri, medyan ve p95 süreler |
| `events.json` | Tüm olaylar (kategori, tür, zaman, sekme, veri) |
| `report.html` | Etkileşimli BBTR görüntüleyicisi; yoksa betiksiz, kaçışlı statik rapor |
| `ANALYSIS.md` | Markdown oturum analizi (hassas veri uyarısı dahil) |
| `network.har` | HAR 1.2 (WebSocket/SSE `_bbtrRealtime` girdileriyle) |
| `categories/<kategori>.json` | Kategoriye göre olaylar (yedek yükleme için) |
| `screenshots/<olay-kimliği>.png` | Ekran görüntüleri (olaylardaki data URL'lerden çıkarılır) |

Adres alanları boş bırakılan tüm sayfalar oturumlarında `session.json` içinde `origin: null` ve `origins: []` yazılır. MCP arşiv yükleyici bu biçimi kabul eder; ZIP (store + deflate, ZIP64 dahil) ve klasör arşivlerini okur, `categories/*.json` yedeğini kullanabilir, CRC/boyut doğrulaması yapar, güvensiz adları ve şifreli girdileri reddeder, arşivi diske **çıkarmaz**.

## Pasif güvenlik denetimi (CLI)

```bash
node mcp/audit.mjs <oturum.zip | arsiv-klasoru> [seçenekler]
# veya npm link sonrası:
bbtr-audit oturum.zip --lang tr --format html --out rapor.html
node mcp/audit.mjs oturum.zip --format md --min-severity high
node mcp/audit.mjs oturum.zip --format json --fail-on high   # yüksek bulgu varsa çıkış kodu 2
```

| Seçenek | Değerler | Varsayılan |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Rapor dosyası yolu (üst klasörler oluşturulur) | ekrana yazdırır |
| `--fail-on` | Bu önem düzeyi ve üzerinde bulgu varsa çıkış kodu `2` | kapalı |
| `--help`, `-h` / `--version`, `-v` | Yardım / sürüm | — |

**Çıkış kodları:** `0` başarılı, `1` hata (geçersiz argüman, eksik/bozuk arşiv), `2` `--fail-on` eşiği aşıldı.

**Diller:** 20 dil kodu ve `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE` gibi yerel ayar takma adları desteklenir. İngilizce ve Türkçe kural başlıkları, açıklamaları, önerileri ve sınırlama metinleri tam çevrilmiştir. Diğer 18 dilde rapor başlıkları, tablo başlıkları, önem etiketleri, özet etiketleri ve Arapça/Farsça için RTL yönü yerelleştirilir; kural açıklamaları ve sınırlamalar İngilizceye geri döner. Ayrıntılar: [docs/CLIENTS.tr.md](docs/CLIENTS.tr.md#diller).

**37 kuralın grupları:**

- **Gizli değerler ve LLM:** HTML, istek başlığı/gövdesi, yanıt gövdesi, URL, depolama değeri/anahtarı, framework state içinde gizli değerler; tarayıcıdan kullanılan LLM sağlayıcı API anahtarı ve LLM API trafiği; uzun ömürlü, `exp` değeri eksik veya `alg=none` JWT'ler.
- **Başlıklar ve tarayıcı politikası:** CORS `*` + credentials, CORS `null` kaynağı + credentials, `Cache-Control: no-store` olmadan önbelleğe alınabilen hassas/kimlik doğrulamalı yanıtlar, zayıf/eksik CSP, eksik güvenlik başlıkları, eksik SRI, `target="_blank"` için `noopener` eksikliği, sunucu banner'ı.
- **Taşıma güvenliği:** karma içerik (aktif/pasif/istek), HTTP form hedefi, HTTP sayfada şifre alanı, GET ile gönderilen kimlik bilgisi alanları, farklı kaynağa gönderilen şifre formları, güvensiz origin.
- **Çerezler:** Secure, HttpOnly, SameSite eksiklikleri, `SameSite=None`, aşırı geniş üst alan adı kapsamı ve `__Host-`/`__Secure-` önek ihlalleri.
- **Bilgi sızıntısı:** herkese açık source map ve `sourceMappingURL` referansı, yanıtlarda yığın izi/SQL/hata ayıklama hataları, hassas dosya veya yedek istekleri (`.env`, `.git`, yapılandırmalar, dökümler).

Kuralların tam listesi `mcp/lib/audit.mjs` içindeki `RULES` tanımındadır ve MCP `bbtr://audit-rules` kaynağından da okunabilir. Tüm kanıtlar maskelenir; ham gizli değerler, çerezler veya tokenlar rapora yazılmaz. HTML raporu betiksizdir, kaçışlıdır ve `Content-Security-Policy` ile kendi kendine yeterlidir.

**Sınırlamalar:** Denetim pasif ve sezgiseldir. Yalnızca eklentinin yakaladığı kanıta bakar; ana doküman HTTP yanıt başlıkları genellikle yakalanmaz (eksik başlık bulgularını `curl` veya DevTools ile doğrulayın). HTML kontrolleri yakalanan HTML snapshot'ı üzerinde regex tabanlıdır. Bulgular sömürülebilirliği kanıtlamaz.

## MCP sunucusu

`mcp/server.mjs`, yeni satırla ayrılmış JSON-RPC 2.0 (stdio) konuşan bağımlılıksız bir MCP sunucusudur. Protokol sürümleri: `2025-06-18` (varsayılan), `2025-03-26`, `2024-11-05`. Arşiv yolları mutlak verilebilir veya `BBTR_ARCHIVE_DIR` (varsayılan: sunucunun çalışma klasörü) altından göreli çözülür.

Örnek istemci yapılandırması (Claude Code / Cursor `.mcp.json` biçimi):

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

**9 araç:**

| Araç | Ne yapar | Not |
| --- | --- | --- |
| `bbtr_open_archive` | Oturum meta verisi, origin(ler), zaman aralığı, mod, seçenekler, hassas veri bayrakları, framework'ler, kategoriler, dosyalar | Buradan başlayın |
| `bbtr_query_events` | Kategori/tür/sekme/zaman/metin filtresiyle sayfalı olay listesi | Ham olay verisi (yerel analiz) |
| `bbtr_search` | Tüm olaylarda tam metin arama | Kompakt eşleşmeler |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Başlık gizli değerleri ve URL parametreleri maskelenir; gövdeler için `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Değerler `includeValues: true` denmedikçe maskelenir |
| `bbtr_forms` | Form alanları ve gönderimleri | Değerler varsayılan maskeli |
| `bbtr_framework` | React/Vue/Angular/Next snapshot'ları | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | 37 kurallı pasif denetim (`json` / `md`, 20 dil) | Kanıtlar daima maskeli |
| `bbtr_export_report` | Çevrimdışı HTML + Markdown rapor dosyası yazar | Çıkarılmış arşiv klasörünün içine yazmayı reddeder |

**Kaynaklar:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**İstemler:** `security-review` ve `session-debug` (her ikisi de `archive` ve `lang` argümanı alır; yanıt dili 20 dilden biri olabilir).

Tam parametre tabloları, istemci kurulumları, örnek ajan akışı ve sorun giderme: [docs/MCP.tr.md](docs/MCP.tr.md) · [Kodlama araçları](docs/CLIENTS.tr.md) · [English](docs/MCP.md).

## Depo yapısı

```text
extension/            Chrome MV3 eklentisi (17 dosya; sürüm ZIP'ine yalnızca bunlar girer)
mcp/
  server.mjs          Bağımlılıksız stdio MCP sunucusu
  audit.mjs           Pasif denetim CLI'si (bbtr-audit)
  lib/                archive.mjs, audit.mjs, report.mjs, i18n.mjs (20 dil)
scripts/
  pack-extension.mjs  İzin listeli sürüm ZIP'i + SHA256SUMS.txt üreticisi
  setup-mcp.mjs       Kodlama araçları için MCP ayar üreticisi (JSON/TOML)
site/                 GitHub Pages (TR kök + EN /en/, örnek raporlar, llms.txt, sitemap)
tests/                Node test paketi (eklenti, MCP, CLI, paketleme, site, tüm sayfalar)
integrations/         İsteğe bağlı çevrimdışı/geliştirici entegrasyonları (bkz. docs/INTEGRATIONS.md)
docs/                 MCP, istemci kurulumu ve entegrasyon kılavuzları (EN/TR)
.github/workflows/    CI, GitHub Pages dağıtımı, sürüm yayını
```

## Geliştirme ve testler

Gereksinim: Node.js 22+ (geliştirme Node 26 ile yapıldı). Çalışma zamanı bağımlılığı yoktur.

```bash
npm test                            # tüm testler (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: eklenti davranışı (Node VM/DOM mock'ları ile; gerçek Chromium veya cihaz testi değildir).
- `tests/all-pages.test.cjs`: boş adresle tüm sayfaları kaydetme, yeni pencere açma, tüm sayfalar oturumlarının dışa aktarımı ve MCP arşiv yükleyici/denetim/rapor uyumu.
- `tests/mcp.test.cjs`: arşiv yükleyici, denetim, raporlar, 20 dil, CLI, MCP sunucusu (stdio) ve maskeleme.
- `tests/pack.test.cjs`: sürüm ZIP'inin yalnızca 17 eklenti dosyasını içerdiğini doğrular.
- `tests/site.test.cjs`: statik site bağlantıları, meta etiketleri, sitemap, örnek raporlar.
- `tests/helpers/fixtures.cjs`: sentetik gizli değerler ve zengin 28 olaylık test arşivi.

Paketleme betiği yalnızca izin listesindeki 17 dosyayı paketler; eksik veya beklenmeyen dosyada hata verir. CI bu paketi üretir, GitHub Pages'e koyar ve etiketli sürümlerde GitHub Release'e ekler.

## Gizlilik ve güvenlik

- **Telemetri yok, arka uç yok.** Eklenti hiçbir sunucuya veri göndermez. Kayıtlar tarayıcı içi IndexedDB'de kalır.
- **Arşivler hassas veri içerebilir.** Varsayılanlar açıktır; paylaşmadan önce kapsamı daraltın ve arşivi inceleyin.
- **MCP/CLI ağ erişimi kullanmaz.** Yalnızca yerel dosyaları okur; rapor yalnızca açıkça `--out` / `outPath` verildiğinde yazılır.
- **Sorumlu kullanım.** Yalnızca kendi siteleriniz veya yazılı izin verilmiş hedefler. Ayrıntılar: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

Güvenlik açığı bildirimi için lütfen genel bir issue açmak yerine GitHub deposundaki **Security → Report a vulnerability** akışını kullanın.

## Lisans

MIT — Copyright (c) 2026 ByBrawe. Ayrıntılar: [LICENSE](LICENSE).

# BBTR Web Inspector MCP Sunucusu — Türkçe Kılavuz

`mcp/server.mjs`, BBTR Web Inspector arşivlerini yapay zekâ ajanlarına açan bağımlılıksız bir [Model Context Protocol](https://modelcontextprotocol.io/) sunucusudur. Yeni satırla ayrılmış JSON-RPC 2.0 mesajlarını standart girdi/çıktı (stdio) üzerinden konuşur; Node.js dışında hiçbir paket gerektirmez, ağ isteği yapmaz ve arşivleri diske çıkarmaz.

> **Kullanım sınırı:** Yalnızca sahibi olduğunuz veya açıkça test etmeye yetkili olduğunuz sitelerin arşivlerini inceleyin. Araç pasiftir; istek göndermez, sömürü denemez, üçüncü taraf oturum çerezlerini/tokenlarını toplamak veya aktarmak için tasarlanmamıştır. Bulgular sömürülebilirliği kanıtlamaz.

[English version](MCP.md) · [README](../README.tr.md) · [Kodlama araçları kurulumu](CLIENTS.tr.md)

## İçindekiler

- [Gereksinimler ve hızlı başlangıç](#gereksinimler-ve-hızlı-başlangıç)
- [İstemci yapılandırması](#i̇stemci-yapılandırması)
- [Çalışma modeli ve güvenlik](#çalışma-modeli-ve-güvenlik)
- [Araçlar](#araçlar)
- [Kaynaklar](#kaynaklar)
- [İstemler (prompts)](#i̇stemler-prompts)
- [Örnek ajan akışı](#örnek-ajan-akışı)
- [Arşiv formatı ve yükleme kuralları](#arşiv-formatı-ve-yükleme-kuralları)
- [CLI ile kullanım (MCP istemcisi olmadan)](#cli-ile-kullanım-mcp-i̇stemcisi-olmadan)
- [İletişim kuralı ayrıntıları](#i̇letişim-kuralı-ayrıntıları)
- [Sorun giderme](#sorun-giderme)

## Gereksinimler ve hızlı başlangıç

- **Node.js 22+** (`node --version`).
- Depo kopyası veya en az `mcp/` klasörü. Sunucu dosyaları: `mcp/server.mjs`, `mcp/lib/archive.mjs`, `mcp/lib/audit.mjs`, `mcp/lib/report.mjs`.
- Eklentiden indirilmiş bir BBTR arşivi (`.zip`) veya klasöre çıkarılmış hali.

Sunucuyu doğrudan stdio üzerinden deneyebilirsiniz:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}' | node mcp/server.mjs
```

(`initialize` sonrasında `notifications/initialized` bildirimi gönderilmelidir; MCP istemcileri bunu kendisi yönetir.)

Sunucu üç ortam değişkeni okur:

| Değişken | Anlamı | Varsayılan |
| --- | --- | --- |
| `BBTR_ARCHIVE_DIR` | Göreli arşiv yollarının çözüleceği klasör (`~` genişletilir) | Sunucunun çalışma klasörü (`process.cwd()`) |

Göreli yollar `BBTR_ARCHIVE_DIR` altından çözülür; **mutlak yollar** kullanmak en güvenilir yöntemdir. Örnek:

```bash
BBTR_ARCHIVE_DIR=/home/kullanici/bbtr-arsivleri node /opt/BBTR-Web-Inspector/mcp/server.mjs
```

Windows PowerShell:

```powershell
$env:BBTR_ARCHIVE_DIR = "C:\Users\Kullanici\bbtr-arsivleri"
node "C:\tools\BBTR-Web-Inspector\mcp\server.mjs"
```

## İstemci yapılandırması

Sunucu komutu her istemcide aynıdır: `node <mutlak-yol>/mcp/server.mjs`. Yol ayırıcı olarak `/` kullanmak Windows'ta da JSON kaçış sorunlarını önler.

En hızlı kurulum: `node scripts/setup-mcp.mjs --client <ad>` (veya `--client all`) komutu Claude Code, Claude Desktop, Cursor, VS Code, Codex CLI, Gemini CLI, Windsurf, Cline ve Zed için kopyalanmaya hazır ayarlar yazdırır. `--write --root <proje>` eklenince `.mcp.json`, `.cursor/mcp.json` ve `.vscode/mcp.json` dosyalarını oluşturur veya birleştirir. Ayrıntılar: [docs/CLIENTS.tr.md](CLIENTS.tr.md).

### Claude Desktop

`claude_desktop_config.json` (Windows: `%APPDATA%\Claude\claude_desktop_config.json`, macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`):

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

### Cursor

Proje kökünde `.cursor/mcp.json` veya kullanıcı genelinde `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives" }
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "bbtr-web-inspector": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "C:/tools/bbtr-archives" }
    }
  }
}
```

### Diğer istemciler

MCP stdio taşımasını destekleyen her istemci aynı `command` + `args` + `env` üçlüsünü kullanabilir. Depodaki `.mcp.json.example` dosyasını kopyalayıp yolları düzenleyebilirsiniz. İstemciniz `cwd` ayarlamıyorsa `BBTR_ARCHIVE_DIR` vermek veya araç çağrılarında mutlak arşiv yolu kullanmak gerekir.

## Çalışma modeli ve güvenlik

Sunucu istemciye şu talimatı iletir: önce `bbtr_open_archive` ile arşivi aç, `bbtr_security_audit` ile pasif denetimi çalıştır, bulguları `bbtr_network`, `bbtr_storage`, `bbtr_forms`, `bbtr_framework`, `bbtr_query_events` veya `bbtr_search` ile doğrula, gerekiyorsa `bbtr_export_report` ile rapor yaz.

- **Salt okunur araçlar:** `bbtr_export_report` dışındaki 8 araç `readOnlyHint: true` taşır; `bbtr_export_report` yalnızca açıkça verilen `outPath` konumuna yazar.
- **Ağ yok:** Sunucu hiçbir HTTP/DNS/soket çağrısı yapmaz; yalnızca yerel dosya sistemi.
- **Arşiv çıkarma yok:** ZIP içeriği bellekte okunur, diske açılmaz.
- **Maskeleme:**
  - `bbtr_network` hassas başlıkları ve URL'deki gizli parametreleri maskeler; gövdeler `includeBodies: true` verilmedikçe dönmez.
  - `bbtr_storage` çerez ve depolama değerlerini `includeValues: true` verilmedikçe maskeler.
  - `bbtr_forms` form değerlerini `includeValues: true` verilmedikçe maskeler.
  - `bbtr_security_audit` ve tüm rapor biçimleri kanıtları **her zaman** maskeler (`sk-…Kk` gibi); ham çerez/token yazmaz.
  - `bbtr_query_events` ve `bbtr_search`, yerel analiz için sıkıştırılmış olay verisini ham döndürebilir. Ajanlara yalnızca güvenilir arşivlerle ve gerekli olduğunda kullandırın.
- **Yol güvenliği:** `bbtr_export_report`, çıkarılmış bir arşiv klasörünün içine yazmayı reddeder; arşiv yükleyici `..`, mutlak yol, ters bölü ve şifreli girdileri reddeder.
- **Sınır:** Araç kendi sitenizde/izinli test ortamınızda pasif inceleme içindir. Bulgular sömürülebilirlik kanıtı değildir; ajan çıktısını her zaman elle doğrulayın.

## Araçlar

Tüm araçlar `archive` parametresiyle çalışır. Aşağıdaki varsayılanlar `mcp/server.mjs` içindeki şema ile birebir aynıdır.

### `bbtr_open_archive`

Arşiv hakkında genel bakış döndürür: oturum meta verisi, origin(ler), zaman aralığı, yakalama modu, seçenekler, hassas veri bayrakları, algılanan framework'ler, kategoriler, dosya listesi ve toplam sayılar. İlk çağrı olarak kullanın.

```json
{ "archive": "oturum.zip" }
```

### `bbtr_query_events`

Olayları sayfalı listeler. Parametreler:

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `category` | string (ör. `network`, `console`) | tümü |
| `kind` | string | tümü |
| `tabId` | sayı | tümü |
| `from`, `to` | epoch milisaniye | sınırsız |
| `text` | string (olay içinde arama) | — |
| `limit` | 1–200 | 25 |
| `offset` | ≥ 0 | 0 |
| `maxChars` | 80–8000 | 400 |

Dönen olay verisi ham/sıkıştırılmıştır; çıktı boyutunu `maxChars` ile sınırlayın.

### `bbtr_search`

Tüm olaylarda büyük/küçük harfe duyarsız tam metin araması yapar.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `query` | string (zorunlu, boş olamaz) | — |
| `categories` | string dizisi | tümü |
| `limit` | 1–100 | 20 |
| `maxChars` | 80–4000 | 500 |

Dönen eşleşmeler kompakt bağlam parçacıklarıdır; ham olay verisi içerebilir.

### `bbtr_network`

Ağ olaylarını farklı görünümlerde özetler.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `mode` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | `requests` |
| `limit` | 1–300 (`slowest` için varsayılan 15) | 50 |
| `offset` | ≥ 0 | 0 |
| `includeBodies` | boolean | `false` |
| `maxBodyChars` | 1–20000 | 1000 |

`requests`: istek listesi ve meta verileri. `exchanges`: yakalanan istek/yanıt çiftleri (gövdeler yalnızca `includeBodies: true` ile). `errors`: başarısız istekler ve HTTP hataları. `slowest`: en yavaş istekler. `domains`: alan adı özeti. `realtime`: WebSocket/SSE olayları. Hassas istek başlıkları (`Authorization`, `Cookie`, API anahtarı başlıkları vb.) ve URL'deki gizli parametreler her modda maskelenir.

### `bbtr_storage`

Depolama, çerez ve tarayıcı API'leri kayıtlarını döndürür.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `section` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | `all` |
| `includeValues` | boolean | `false` |
| `limit` | 1–500 | 100 |
| `maxValueChars` | 1–4000 | 400 |

Varsayılan olarak değerler maskelenir; `includeValues: true` yalnızca yerel analiz için açıkça verilmelidir.

### `bbtr_forms`

Form alanı anlık görüntülerini ve gönderimlerini döndürür.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `includeValues` | boolean | `false` |
| `limit` | 1–200 | 50 |
| `maxValueChars` | 1–1000 | 300 |

### `bbtr_framework`

React, Vue 2/3, Angular ve Next.js framework snapshot'larını döndürür.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `framework` | `react`, `vue2`, `vue3`, `angular`, `next` | tümü |
| `includeData` | boolean | `true` |
| `limit` | 1–20 | 3 |
| `maxChars` | 200–100000 | 20000 |

`includeData: false` yalnızca özet/başlık bilgisini döndürür. Framework state gizli değerler içerebilir; gerekmedikçe veri dökümünü paylaşmayın.

### `bbtr_security_audit`

37 kurallı pasif güvenlik denetimini çalıştırır.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `lang` | 20 kod: `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` (yerel ayar takma adları kabul edilir) | `en` |
| `minSeverity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `format` | `json`, `md` | `json` |

Sonuç önem sırasına göre bulgular, önem dağılımı, kural kimlikleri, maskeli kanıtlar ve öneriler içerir. Bazı bulgular (ör. eksik güvenlik başlıkları) yalnızca yakalanan istemci tarafı kanıta dayanır ve ana doküman yanıt başlıkları yakalanmadığı için yanlış pozitif olabilir.

### `bbtr_export_report`

Denetim sonucunu çevrimdışı, betiksiz, kaçışlı ve yazdırmaya uygun HTML ve/veya Markdown raporu olarak diske yazar.

| Parametre | Tür / değer | Varsayılan |
| --- | --- | --- |
| `archive` | string (zorunlu) | — |
| `outPath` | string (zorunlu) | — |
| `format` | `both`, `html`, `md` | `both` |
| `lang` | 20 kod: `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` (yerel ayar takma adları kabul edilir) | `en` |
| `minSeverity` | `critical`, `high`, `medium`, `low`, `info` | `info` |

`outPath` davranışı:

- `format: "both"` ve uzantısız/dizin yolu → `<outPath>/bbtr-security-report.html` ve `<outPath>/bbtr-security-report.md`.
- `format: "both"` ve `.html`/`.md` tabanlı yol → `<taban>.html` ve `<taban>.md`.
- Tek biçim ve dosya yolu → tam o dosya yazılır.

Hedef klasör yoksa oluşturulur. Hedef, arşiv klasör olarak açıldıysa o klasörün içindeyse araç yazmayı reddeder. HTML raporu `Content-Security-Policy` içerir, `<script>` kullanmaz, dış kaynak yüklemez ve tüm kanıtlar maskelidir.

## Kaynaklar

| URI | İçerik |
| --- | --- |
| `bbtr://guide` | Ajan için çalışma akışı, güvenlik sınırı ve maskeleme özeti |
| `bbtr://archive-format` | BBTR arşiv girdileri, alanlar ve yükleme davranışı |
| `bbtr://audit-rules` | 37 kuralın kimlik, başlık, önem ve açıklamaları |

Kaynaklar `resources/list` ve `resources/read` ile okunur. Bilinmeyen kaynak URI'si `-32002` hatası döndürür.

## İstemler (prompts)

| İstem | Argümanlar | Amaç |
| --- | --- | --- |
| `security-review` | `archive`, `lang` (20 dil, varsayılan `en`) | Arşivi açıp denetim çalıştıran, bulguları kanıtla doğrulayan ve önceliklendirilmiş düzeltme + regresyon testi öneren ajan akışı |
| `session-debug` | `archive`, `lang` (20 dil, varsayılan `en`) | Oturumu hata ayıklama odaklı inceleyen (ağ hataları, konsol, form akışı, state) ajan akışı |

İstemler `prompts/get` ile çağrılır; istemci metni ajana iletir, araç çağrılarını ajan yapar.

## Örnek ajan akışı

```text
Kullanıcı: "Bu arşivde güvenlik açısından neyin düzeltilmesi gerekiyor?"

Ajan:
1. bbtr_open_archive { archive: "C:/arsivler/oturum.zip" }
2. bbtr_security_audit { archive: "...", lang: "tr", minSeverity: "medium" }
3. Yüksek/orta bulgular için:
   - bbtr_network { archive, mode: "exchanges", includeBodies: false }
   - bbtr_storage { archive, section: "local" }
   - bbtr_forms { archive }
   - bbtr_framework { archive, includeData: false }
   - bbtr_search { archive, query: "api.openai.com" }
4. Talep edilirse: bbtr_export_report { archive, outPath: "C:/raporlar/oturum", lang: "tr" }
5. Bulguları kanıtlarıyla özetler; belirsiz olanları "elle doğrulanmalı" olarak işaretler.
```

Örnek `tools/call`:

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"bbtr_security_audit","arguments":{"archive":"C:/arsivler/oturum.zip","lang":"tr","minSeverity":"high"}}}
```

## Arşiv formatı ve yükleme kuralları

Arşiv bir ZIP dosyası veya klasördür. ZIP yükleyici:

- **store** ve **deflate** sıkıştırmasını, **ZIP64** merkezi dizin ve ek alanlarını destekler; şifreli girdileri reddeder.
- Girdi adlarında `..`, mutlak yol, sürücü harfi veya ters bölü içerenleri reddeder; çıkarılan boyut ve CRC32 doğrulaması yapar.
- Girdileri diske **çıkarmaz**, bellekte okur ve dosya başına önbelleğe alır (`noCache` seçeneği test/araç kullanımı içindir).
- Öncelikle `session.json`, `events.json` ve `summary.json` okur. `events.json` yoksa veya bozuksa `categories/*.json` dosyalarından olayları birleştirmeye çalışır.
- Klasör arşivlerinde de aynı mantık uygulanır.

Beklenen girdiler: `session.json`, `summary.json`, `events.json`, `network.har`, `categories/<kategori>.json`, `screenshots/<id>.png`. Rapor oluşturma kapalıyken `report.html` ve `ANALYSIS.md` bulunmayabilir; eski arşivlerde `ANALIZ.md` kullanılabilir ve okunmaya devam eder. Büyük içerik çıkarma açıksa olaylar `dom/<sha256>.html` ve `sources/<sha256>.<uzantı>` altındaki içerik-adresli dosyalara `{file, bytes, sha256}` referansı verir; yükleyici bu referansları arşivden çözümler ve dosya eksikse uyarı verir. Adres alanları boş bırakılan tüm sayfalar oturumları `session.json` içinde `origin: null` ve `origins: []` saklar; yükleyici bu biçimi kabul eder ve oturum origin'i yoksa denetimin origin'e bağlı kontrolleri atlanır. Ekran görüntüleri ve bazı alanlar eksikse araçlar mevcut veriyle çalışır ve eksikliği belirtir.

Büyük oturumlarda eklentinin parçalı dışa aktarımı (`index.json` + `part-00001.zip`, ...) tek bir arşiv değildir; önce birleştirin:

```bash
python integrations/merge-parts.py <parca-klasoru> birlesik.zip
```

## CLI ile kullanım (MCP istemcisi olmadan)

```bash
node mcp/audit.mjs <oturum.zip | arsiv-klasoru> [--format md|html|json] [--lang <kod>] [--min-severity <düzey>] [--out <dosya>] [--fail-on <düzey>]
```

- `--format`: `md` (varsayılan), `html`, `json`.
- `--lang`: 20 dil — `en` (varsayılan), `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv`; `en-US`, `tr-TR`, `pt-BR`, `zh-CN` gibi takma adlar kabul edilir. İngilizce ve Türkçe tam kural çevirisi içerir; diğer 18 dil rapor arayüzünü ve RTL yönünü (Arapça, Farsça) yerelleştirir, kural açıklamaları ve sınırlamalarda İngilizceye döner.
- `--min-severity`: `critical`, `high`, `medium`, `low`, `info` (varsayılan `info`).
- `--out <dosya>`: raporu dosyaya yazar (üst klasörleri oluşturur); aksi halde stdout'a basar.
- `--fail-on <düzey>`: bu düzey veya üzerinde bulgu varsa çıkış kodu `2`.
- Çıkış kodları: `0` başarılı, `1` hata, `2` eşik aşıldı.
- `--help`, `--version` desteklenir (`bbtr-audit` adı `package.json` bin girişidir).

## İletişim kuralı ayrıntıları

- **Taşıma:** stdio; her satır bir JSON-RPC 2.0 iletisi (JSON-RPC toplu dizileri desteklenir).
- **Protokol sürümleri:** İstemcinin istediği sürüm destekleniyorsa (`2025-06-18`, `2025-03-26`, `2024-11-05`) o sürüm döner; bilinmiyorsa varsayılan `2025-06-18` döner.
- **Yöntemler:** `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `resources/templates/list`, `prompts/list`, `prompts/get`.
- **Hatalar:** Bilinmeyen yöntem `-32601`, geçersiz parametreler/araç adı `-32602`, bilinmeyen kaynak `-32002`, ayrıştırma hatası `-32700`, geçersiz istek `-32600`.
- **Araç hataları:** Arşiv/doğrulama hataları JSON-RPC protokol hatası yerine `result.isError: true` ve `"Archive error: ..."` metniyle döner; ajan bunu kullanıcıya raporlayabilir.
- **Bildirimler:** `id` içermeyen istekler bildirimdir ve yanıtlanmaz.

## Sorun giderme

| Belirti | Olası neden / çözüm |
| --- | --- |
| İstemci sunucuyu başlatamıyor | `node` PATH'te olmayabilir; `command` alanına `node` tam yolunu yazın (ör. `C:/Program Files/nodejs/node.exe`). Node 22+ olduğundan emin olun. |
| `Archive not found` | Yol yanlış veya `BBTR_ARCHIVE_DIR` ayarlı değil. Mutlak yol kullanın veya `env` bloğunu ekleyin. |
| `Archive error: ...` | ZIP bozuk, şifreli, güvenli olmayan girdi adı içeriyor ya da BBTR arşivi değil. Arşivi eklentiden yeniden indirin. |
| Eksik başlık bulguları şüpheli | Ana doküman HTTP yanıt başlıkları yakalanmaz; `curl -I` veya DevTools ile doğrulayın. |
| Çok fazla/ham veri dönüyor | `limit`, `maxChars`, `maxValueChars`, `maxBodyChars` düşürün; `includeValues` ve `includeBodies` varsayılan `false` kalsın. |
| Rapor yazılamıyor | `outPath` arşiv klasörünün içinde olabilir; arşiv klasörü dışında bir yol verin. |

Ek bağlam: [README](../README.tr.md) · [Kodlama araçları kurulumu](CLIENTS.tr.md) · [Entegrasyonlar](INTEGRATIONS.md).

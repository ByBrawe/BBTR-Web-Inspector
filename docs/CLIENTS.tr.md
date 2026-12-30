# Kodlama araçları ve CLI kurulumu

BBTR Web Inspector bağımlılıksız bir stdio MCP sunucusu (`mcp/server.mjs`) ve çevrimdışı denetim CLI'ı (`mcp/audit.mjs`) içerir. İkisi de Node.js 22 veya üzeriyle çalışır; `npm install` gerekmez.

## Hızlı kurulum

Depo kopyasında:

```bash
# Tüm desteklenen istemcilerin ayarlarını yazdır
node scripts/setup-mcp.mjs

# Tek istemci veya virgülle ayrılmış liste
node scripts/setup-mcp.mjs --client claude,cursor,vscode

# Proje içi ayarları oluştur/birleştir (.mcp.json, .cursor/mcp.json, .vscode/mcp.json)
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write --root D:/work/uygulamam

# Arşiv klasörünü değiştir (varsayılan: $BBTR_ARCHIVE_DIR veya ~/BBTR-archives)
node scripts/setup-mcp.mjs --client all --archive-dir D:/work/bbtr-archives

# Kendi betikleriniz için JSON çıktısı
node scripts/setup-mcp.mjs --client all --json
```

Betik `mcp/server.mjs` dosyasının mutlak yolunu çözer ve kopyalanmaya hazır JSON (Codex için TOML) yazdırır. `--write` yalnızca proje içi dosyalara dokunur ve mevcut diğer MCP sunucularını korur. Genel kullanıcı ayarları otomatik değiştirilmez; yazdırılan girdiyi istemciniz için gösterilen dosyaya ekleyip istemciyi yeniden başlatın.\n\nBu depo Claude Code için kökte bir `.mcp.json` dosyası da içerir; sunucuyu depo köküne göre göreli yolla (`mcp/server.mjs`) başlatır (`BBTR_ARCHIVE_DIR=./archives`). Diğer istemciler veya başka projeler için mutlak yolları üretmek üzere kurulum betiğini kullanın.

Desteklenen `--client` değerleri: `claude` (Claude Code), `claude-desktop`, `cursor`, `vscode` (GitHub Copilot ajan modu), `codex` (Codex CLI), `gemini` (Gemini CLI), `windsurf`, `cline`, `zed` veya `all`. Takma adlar: `claude-code`, `vs-code`, `codex-cli`, `gemini-cli`.

## MCP olmadan CLI kullanımı

```bash
node mcp/audit.mjs arsiv.zip --format html --lang tr --out rapor.html
node mcp/audit.mjs arsiv.zip --format json --min-severity medium --fail-on high
node mcp/audit.mjs --list-rules --lang en

# İsteğe bağlı: bbtr-mcp ve bbtr-audit komutlarını PATH'e ekle
npm link
bbtr-audit arsiv.zip --format markdown --lang en
```

`--lang` 20 dil kodunu kabul eder. CLI başarıda `0`, `--fail-on` tetiklendiğinde `2`, kullanım veya arşiv hatasında `1` döndürür.

## İstemci ayarları

Tüm ayarlar sunucuyu `node <mutlak-yol>/mcp/server.mjs` ile başlatır ve ajanların dışa aktarılan ZIP arşivlerini bulması için `BBTR_ARCHIVE_DIR` tanımlar. `BBTR_ARCHIVE_DIR` yoksa MCP araçları açık arşiv yolu da kabul eder.

### Claude Code

Proje dosyası: depo kökünde `.mcp.json` (`--client claude --write`).

```json
{
  "mcpServers": {
    "bbtr-web-inspector": {
      "command": "node",
      "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
    }
  }
}
```

İsterseniz CLI'dan ekleyin:

```bash
claude mcp add bbtr-web-inspector -- node D:/tools/BBTR-Web-Inspector/mcp/server.mjs
```

### Claude Desktop

Ayar dosyası:

- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

Yazdırılan `mcpServers` girdisini birleştirip Claude Desktop'ı yeniden başlatın.

### Cursor

Proje dosyası: `.cursor/mcp.json` (`--client cursor --write`) veya genel `~/.cursor/mcp.json`. Claude Code ile aynı `mcpServers` JSON yapısını kullanır.

### VS Code (GitHub Copilot ajan modu)

Proje dosyası: `.vscode/mcp.json` (`--client vscode --write`). VS Code `servers` nesnesi ve açık `type` ister:

```json
{
  "servers": {
    "bbtr-web-inspector": {
      "type": "stdio",
      "command": "node",
      "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
      "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
    }
  }
}
```

Dosyayı açıp sunucu girdisinin üstündeki **Start** bağlantısını kullanın veya Komut Paletinden **MCP: List Servers** çalıştırın.

### Codex CLI

Ayar dosyası: `~/.codex/config.toml`. Betiğin yazdırdığı TOML bloğunu ekleyin:

```toml
[mcp_servers.bbtr-web-inspector]
command = "node"
args = ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"]
env = { BBTR_ARCHIVE_DIR = "D:/tools/bbtr-archives" }
```

### Gemini CLI

Ayar dosyası: `~/.gemini/settings.json`. `mcpServers` girdisini mevcut JSON'a birleştirin (yukarıdaki Claude Code yapısıyla aynı).

### Windsurf

Ayar dosyası: `~/.codeium/windsurf/mcp_config.json`. Aynı `mcpServers` yapısını kullanın, ardından Windsurf ayarlarından MCP sunucularını yenileyin.

### Cline

Cline'ın **MCP Servers** panelinden stdio sunucusu ekleyin veya `mcpServers` girdisini Cline'ın `cline_mcp_settings.json` dosyasına birleştirin (betik işletim sisteminize uygun yolu yazdırır).

### Zed

`context_servers` girdisini Zed'in `settings.json` dosyasına birleştirin:

```json
{
  "context_servers": {
    "bbtr-web-inspector": {
      "command": {
        "path": "node",
        "args": ["D:/tools/BBTR-Web-Inspector/mcp/server.mjs"],
        "env": { "BBTR_ARCHIVE_DIR": "D:/tools/bbtr-archives" }
      }
    }
  }
}
```

## Tipik ajan akışı

1. [Son sürüm](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) ZIP dosyasını indirin, `chrome://extensions` sayfasında Geliştirici modunu açıp **Paketlenmemiş öğe yükle** ile yükleyin.
2. Kaydı başlatın. Proje adresi alanları isteğe bağlıdır: boş bırakırsanız tüm HTTP(S) sayfaları kaydedilir, adres girerseniz yalnızca o siteler izlenir. **Kaydı başlatınca yeni Chrome penceresi aç** seçeneği kayıtla birlikte temiz bir Chrome penceresi açar.
3. Sahibi olduğunuz veya test izniniz olan sitede gezinin, kaydı durdurup ZIP'i dışa aktarın.
4. Kodlama ajanınıza ZIP'i gösterin (veya `BBTR_ARCHIVE_DIR` klasörüne koyun); arşivi açmasını, güvenlik denetimini çalıştırmasını ve bulguları açıklamasını veya düzeltmesini isteyin. Örnek istemler:

```text
Dışa aktarılan BBTR arşivlerini listele ve en yenisini aç.
Pasif güvenlik denetimini Türkçe çalıştır ve yüksek önem dereceli bulguları özetle.
Denetim raporunu İngilizce HTML olarak dışa aktar ve yolunu bana ver.
```

## Diller

Rapor arayüz etiketleri, önem derecesi etiketleri, yön (Arapça, Farsça gibi RTL dilleri dahil) ve istemler 20 dili destekler:

`en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv`.

İngilizce ve Türkçe kural başlıkları, açıklamaları, önerileri ve sınırlamaları tam çevrilmiştir. Diğer 18 dilde rapor arayüzü (başlıklar, tablo başlıkları, önem etiketleri, özet etiketleri, RTL yönü) yerelleştirilir; kural açıklamaları ve sınırlamalar İngilizceye geri döner. `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `zh-TW`, `de-DE` gibi yerel ayar takma adları temel koda normalize edilir.

## Doğrulama ve sorun giderme

```bash
node mcp/audit.mjs --version
node mcp/audit.mjs --help
node scripts/setup-mcp.mjs --client codex
```

- **Sunucu istemcide görünmüyor:** `args` içindeki mutlak yolu, `node --version` çıktısının 22 veya üzeri olduğunu doğrulayın ve ayarı düzenledikten sonra istemciyi yeniden başlatın.
- **Arşiv bulunamadı:** `BBTR_ARCHIVE_DIR` değerini ZIP arşivlerinin bulunduğu klasöre ayarlayın veya `bbtr_open_archive` aracına tam yolu verin.
- **Windows yolları:** İleri eğik çizgi (`D:/tools/...`) JSON ve TOML için uygundur; kurulum betiği bu biçimde yazdırır.
- **Güvenlik:** MCP sunucusu ve CLI yalnızca verdiğiniz yerel arşivleri okur; URL indirmez veya yakalanan betikleri çalıştırmaz. Eklentiyi ve arşivleri yalnızca sahibi olduğunuz ya da test izniniz olan sitelerde kullanın.

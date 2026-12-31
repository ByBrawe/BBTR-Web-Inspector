# Export Customization Design (Parçalı aktarım)

## Amaç ve neden

Kullanıcı büyük oturumları dışa aktarırken arşivin şişmesini ve içinde inceleme yapmayı zorlaştıran dev satırları istemiyor. `Parçalı aktarım` sayfasında dışa aktarma anında:

- hangi kategorilerin indirileceğini seçebilmeli,
- belirli bir boyutun üzerindeki olayları tamamen atlayabilmeli,
- kalan olaylardaki büyük metin alanlarını kısaltabilmeli,
- rapor dosyalarını isteğe bağlı olarak üretebilmeli veya atlayabilmeli,
- DOM HTML snapshot'larını ve kaynak/metin içeriklerini ayrı dosyalara yazabilmeli,
- aynı tekrarlanan içerikleri (özellikle DOM snapshot'ları ve aynı metin gövdelerini) arşivde yalnızca bir kez saklayabilmeli.

Kayıt veritabanındaki orijinal oturum değişmez; yalnızca dışa aktarılan kopya filtrelenir, kısaltılır ve yeniden düzenlenir.

## Hedefler

- Kategori bazlı seçim: kategori başına olay sayısı ve yaklaşık boyut görünür; tümünü seç / temizle vardır.
- Olay boyutu sınırı: seçilen sınırı aşan olaylar arşive hiç girmez.
- Alan kısaltma: seçilen karakter sınırını aşan metin alanları, olay korunarak kısaltılır.
- Rapor anahtarı: kapatılınca `report.html` ve `ANALYSIS.md` üretilmez; `session.json`, `summary.json`, `events.json`, `categories/*.json`, `network.har`, ekran görüntüleri ve ayrı içerik dosyaları kalır.
- Ayrı içerik dosyaları: DOM HTML snapshot'ları `dom/<hash>.html`, diğer büyük kaynak/metin içerikleri (JS/CSS/JSON/text ağ gövdeleri, framework/storage metinleri vb.) `sources/<hash>.<uzantı>` altında içerik-adresli saklanır. Olay verisinde ham metin yerine `{file, bytes, sha256}` benzeri referans kalır; böylece aynı içerik `events.json`, `categories/*.json` ve raporda tekrar tekrar yazılmaz.
- Tekrar ayıklama: aynı içerik hash'i arşivde yalnızca bir dosyaya yazılır. Aynı DOM HTML snapshot'ı birden çok olayda veya sayfada görünse bile tek dosya paylaşılır; tekrarlanan ağ gövdeleri/kaynak metinleri de aynı şekilde paylaşılır.
- Filtreler üç aktarım yolunda da aynı çalışır: `Tek ZIP indir`, `Klasörü seç ve aktar`, mobil sıralı parça indirme.
- Dışa aktarma öncesi önizleme: seçili olay sayısı, tahmini boyut, atlanan olay, kısaltılan alan ve ayrı dosyaya çıkarılan/tekrar ayıklanan içerik sayısı.
- Arşiv şeması ve MCP uyumluluğu korunur: temel girdiler `session.json`, `summary.json`, `events.json`, `categories/*.json`, `network.har`, `screenshots/*.png`, `dom/*.html`, `sources/*`; rapor açıksa `report.html` ve `ANALYSIS.md` de eklenir.

## Kapsam dışı

- Kayıtlı oturumu sonradan düzenleme veya veritabanından olay silme.
- Yakalama (capture) sınırlarını değiştirme.
- ZIP64 / akışlı sıkıştırma altyapısı ekleme.
- Yaklaşık-benzer DOM diff/3-way merge veya bulanık (fuzzy) tekrar ayıklama; yalnızca birebir aynı içerik hash'e göre tekilleştirilir.
- Site sayfalarını değiştirme.

## Seçilen yaklaşım

Tek bir filtre hattı kullanılır; hem "olayı atla" hem "alanı kısalt" hem "ayrı dosyaya çıkar/tekilleştir" seçenekleri aynı anda açılabilir. Sıra:

1. Kategori seçimi: seçilmeyen kategoriler dışarıda kalır.
2. Alan kısaltma (açıksa): seçilen olayın `data` nesnesi içindeki sınırı aşan metin alanları kısaltılır; olay ve diğer alanları korunur.
3. Olay boyutu sınırı (açıksa): kısaltma sonrası (ve dosyaya çıkarma öncesi) compact JSON bayt boyutu sınırı aşan olay tamamen atlanır.
4. Ayrı dosyalara çıkarma + tekilleştirme (açıksa): kalan olayların büyük metin alanları içerik-adresli dosyalara taşınır; olayda yalnızca referans kalır. Aynı içerik hash'i varsa dosya yeniden yazılmaz.

Böylece ikisi birlikte açıldığında dev bir HTML/network gövdesi olayı tamamen kaybetmeden küçültülür; kısaltmayla küçülmeyen (ör. dev sayı dizisi) olaylar ise atlanır veya ayrı dosyaya taşınır.

### Filtre seçenekleri

- Kategoriler: her kategori için onay kutusu, olay sayısı ve yaklaşık boyut. Varsayılan: tümü seçili.
- Olay boyutu sınırı: `Kapalı`, `256 KB`, `1 MB`, `5 MB` (compact JSON'un UTF-8 bayt boyutuna göre).
- Metin alanı kısaltma: `Kapalı`, `16 KB`, `64 KB`, `256 KB` (karakter sınırı; aşılan metin `…[BBTR: N karakter kısaltıldı]` son ekiyle korunur).
- `Rapor oluştur (report.html + ANALYSIS.md)`: varsayılan açık; kapatılınca rapor üretilmez.
- `Büyük metinleri ayrı dosyalara yaz ve tekrarları ayıkla`: varsayılan açık (arayüzde); kapalıyken metinler eskisi gibi olay verisinde kalır.
- `Tümünü seç` / `Temizle` düğmeleri.
- Hiç kategori seçilmezse dışa aktarma düğmeleri pasif kalır ve açıklayıcı uyarı gösterilir.

Metin kısaltma, `data` içindeki metin değerlerine özyinelemeli uygulanır. Ekran görüntüsü `png` base64 verisi bozulmaması için kısaltılmaz ve ayrı metin dosyasına taşınmaz; ekran görüntüleri kategori seçimi veya olay boyutu sınırıyla yönetilir.

### Ayrı içerik dosyaları ve tekrar ayıklama

- DOM HTML (`dom/html` olaylarındaki `data.html`): `dom/<sha256>.html`. Olay verisinde `data.html` yerine `{file:"dom/<hash>.html", bytes, sha256, length, truncated}` referansı tutulur.
- Diğer büyük metin alanları (`network` istek/yanıt gövdeleri, framework/storage metinleri, kaynak kodu benzeri gövdeler): `sources/<sha256>.<uzantı>` (`js`, `css`, `json`, `html`, `txt`; bilinmiyorsa `txt`). Olay verisinde ham metin yerine `{file, bytes, sha256, mimeType?}` referansı tutulur.
- Dosya adı içerik hash'inden türetilir; aynı içerik kaç olayda geçerse geçsin tek dosya yazılır. Bu, tekrarlanan DOM snapshot'larını ve aynı kaynak/gövde metinlerini kapsar.
- Rapor açıksa `report.html`/`ANALYSIS.md` filtrelenmiş olayları ve dosya referanslarını kullanır; ham içerikleri tekrar rapora gömmez. Kapalıysa rapor dosyaları hiç oluşturulmaz.
- `network.har` içindeki gövdeler ayrı dosyaya çıkarıldıysa HAR'da ham gövde yerine `_bbtrFile` referansı bulunur; HAR geçerli kalır.
- MCP arşiv yükleyici `events.json`/`categories/*.json` içindeki referansları okuyabilir; ek içerik dosyaları standart ZIP girdileridir.

### Önizleme ve veri erişimi

- `db.js` içine sayfalı tarama yardımcısı eklenir; tüm olayları tek seferde belleğe almadan kategori sayısı/boyutu ve boyut eşiği istatistikleri toplanır.
- Sayfa açılışında tarama "Hesaplanıyor…" durumuyla yapılır; filtre değişikliklerinde önizleme güncellenir. Ayrı dosya/tekrar sayısı ancak aktarım sırasında kesinleşir; önizlemede "dosyaya çıkarılacak/tekrar ayıklanacak alan" tahmini gösterilir.
- Önizleme yalnızca bilgi verir; asıl filtreleme dışa aktarma sırasında olay kopyaları üzerinde uygulanır.
- `parts.js` aktarım düğmeleri tarama sırasında kilitlenir; `Klasörü seç ve aktar` öncesi durum metni temizlenir (eski hata mesajı klasör seçici açıkken görünmez).

### Arşiv ve sayaçlar

- `export.js` filtre uygulanmış olay listesini ve filtrelenmiş oturum kopyasını alır; seçeneklere göre rapor ve ayrı içerik dosyalarını üretir.
- `summary.json` / `session.json` içindeki `count`, `categories`, `bytes` dışa aktarılan görünür olayları yansıtır; `export` altında filtre özeti bulunur: seçilen kategoriler, eşikler, rapor açık/kapalı, ayrı dosya/tekrar ayıklama durumu, taranan/aktarılan/atlanan olay, kısaltılan alan, yazılan/tekrar kullanılan içerik dosyası sayısı, orijinal ve aktarılan bayt.
- `summary(session, events)` kategori dağılımını `session.categories` yerine gerçek filtrelenmiş olaylardan hesaplar.
- `network.har`, `report.html` (açıksa), `ANALYSIS.md` (açıksa), `events.json`, `categories/*.json` yalnızca filtrelenmiş olayları içerir.
- Klasör ve sıralı parça aktarımında ham sayfalar `BBTRDB.page` ile okunur; filtre sonrası boş kalan sayfalar için boş ZIP üretilmez, bir sonraki ham sayfaya geçilir. Ham taranan olay sayısı `session.count` ile doğrulanır; dışa aktarılan sayı ayrı tutulur.
- `index.json` / `indexFile()` filtrelenmiş sayıları ve filtre özetini içerir.
- Tek ZIP yolu filtreli olayları yükler; filtre yoksa mevcut davranış korunur. Mevcut `BBTREXPORT.build(session, events)` çağrıları seçenek verilmediğinde eski arşiv biçimini korur; yeni davranış `exportOptions` ile açılır.

## Arayüz akışı (metin taslağı)

```
Parçalı aktarım
Tüm sayfalar · 5766 olay · 96.4 MB

Aktarım filtreleri                         [Tümünü seç] [Temizle]
[x] network   3421 olay · ~42 MB
[x] dom        412 olay · ~28 MB
[ ] screenshots 18 olay · ~12 MB
[x] storage    310 olay · ~9 MB
...
Olay boyutu sınırı: [Kapalı ▼]  (256 KB / 1 MB / 5 MB)
Metin alanlarını kısalt: [Kapalı ▼]  (16 KB / 64 KB / 256 KB)
[x] Rapor oluştur (report.html + ANALYSIS.md)
[x] Büyük metinleri ayrı dosyalara yaz ve tekrarları ayıkla
Seçili: 4200 / 5766 olay · tahmini ~61 MB · Atlanan: 450 · Kısaltılacak alan: 1200

[Tek ZIP indir]
Klasörü seç ve aktar
```

## Test yaklaşımı

- Birim testleri: kategori filtresi, olay boyutu atlama, metin kısaltma, ikisinin birlikte sırası, ekran görüntüsü kısaltmama, filtre özeti ve `summary` kategori sayıları.
- Ayrı dosya/tekrar testleri: DOM HTML'nin `dom/<hash>.html` olarak yazılması, aynı snapshot'ın tek dosyada tekilleşmesi, kaynak/metin gövdelerinin `sources/` altına çıkması, olay referanslarının tutarlılığı, rapor kapalıyken `report.html`/`ANALYSIS.md` üretilmemesi, rapor açıkken ham içeriğin rapora tekrar gömülmemesi, HAR referansı.
- `parts.js` VM testleri: kategori seçimi kapalıyken düğmelerin pasifliği; Tek ZIP, klasör ve sıralı parça akışında aynı filtrenin uygulanması; boş filtrelenmiş sayfaların atlanması; `index.json` sayıları; yeniden deneme güvenliği.
- `export.js` VM testleri: arşiv girdilerinin filtrelenmiş olayları içermesi, `session.json`/`summary.json`/HAR tutarlılığı, kompakt JSON regresyonunun korunması.
- `tests/pack.test.cjs` 17 dosya izin listesi değişmez.

## Kararlar (uygulayıcı için)

- Yeni extension dosyası eklenmez; değişiklikler `parts.html`, `parts.js`, `popup.css`, `db.js`, `export.js` ve testlerde kalır.
- Varsayılan filtre "hepsi seçili + eşikler kapalı"dır; arayüzde rapor açık, ayrı dosya/tekrar ayıklama açıktır. Doğrudan API çağrılarında seçenek verilmezse mevcut arşiv biçimi korunur.
- Filtre metaverisi opsiyonel `export` alanıdır; eski arşiv okuyucuları ek alanı yok sayar.

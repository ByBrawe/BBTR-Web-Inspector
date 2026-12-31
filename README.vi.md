# Thanh tra web BBTR

**Chiếm lấy. Thanh tra. Làm cứng lại.**

[Tất cả ngôn ngữ](#ngôn-ngữ) · [Trang web](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Hướng dẫn MCP](docs/MCP.md) · [Thiết lập tác nhân mã hóa](docs/CLIENTS.md) · [Phát hành](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Changelog](CHANGELOG.md) · [Giấy phép MIT](LICENSE)

BBTR Web Inspector là tiện ích mở rộng Chrome Manifest V3 ghi lại phiên web **cục bộ**: lưu lượng mạng, DOM, bộ nhớ, biểu mẫu, ảnh chụp màn hình và trạng thái khung. **Máy chủ MCP** và **kiểm tra CLI** không phụ thuộc đi kèm của nó cho phép các tác nhân AI kiểm tra các kho lưu trữ đó ngoại tuyến và chạy **kiểm tra bảo mật thụ động theo quy tắc 37**.

> **Phạm vi:** Chỉ sử dụng trên các trang web bạn sở hữu hoặc được ủy quyền rõ ràng để kiểm tra. Công cụ này thụ động: nó không phát lại các yêu cầu, khai thác bất cứ thứ gì hoặc thu thập/chuyển cookie hoặc mã thông báo từ tài khoản của bên thứ ba. Kết quả kiểm tra không chứng minh được khả năng khai thác; xác minh chúng bằng tay.

## Nội dung

- [Ngôn ngữ](#ngôn-ngữ)
- [Điểm nổi bật](#điểm-nổi-bật)
- [Cài đặt](#cài-đặt)
- [Sử dụng tiện ích mở rộng](#sử-dụng-tiện-ích-mở-rộng)
- [Chế độ chụp](#chế-độ-chụp)
- [Định dạng lưu trữ](#định-dạng-lưu-trữ)
- [Kiểm tra bảo mật thụ động (CLI)](#kiểm-tra-bảo-mật-thụ-động-cli)
- [Máy chủ MCP](#máy-chủ-mcp)
- [Bố trí kho lưu trữ](#bố-cục-kho-lưu-trữ)
- [Phát triển và thử nghiệm](#phát-triển-và-thử-nghiệm)
- [Quyền riêng tư và bảo mật](#quyền-riêng-tư-và-bảo-mật)
- [Giấy phép](#giấy-phép)

## Điểm nổi bật

- **4 chế độ chụp** — **Nhẹ**, **Cân bằng**, **Sâu** và mặc định **Sao**. Các chế độ chỉ thay đổi ngân sách hàng, kích thước và thời gian; 21 nút chuyển đổi tính năng và 8 tùy chọn dữ liệu nhạy cảm luôn độc lập.
- **Địa chỉ dự án tùy chọn** — các trường địa chỉ bật lên bắt đầu trống. Để trống chúng để ghi lại tất cả các trang và tab HTTP(S); nhập địa chỉ để hạn chế chụp vào những nguồn gốc đó.
- **Bắt đầu trong cửa sổ Chrome mới** — tùy chọn bật mặc định sẽ mở một cửa sổ Chrome mới khi quá trình ghi bắt đầu và các tab HTTP(S) được mở ở đó (hoặc mới hơn) sẽ tự động tham gia phiên.
- **Ghi phiên toàn diện** — Yêu cầu HTTP(S), nội dung và tiêu đề tìm nạp/XHR, sự kiện WebSocket/SSE, xuất HAR 1.2, ảnh chụp nhanh DOM/HTML, trường biểu mẫu và gửi, localStorage/sessionStorage, cờ cookie (với các giá trị tùy chọn), IndexedDB, Bộ nhớ đệm, OPFS, Service Workers, Web Lock, hiệu suất, bảng điều khiển và nhật ký lỗi, ảnh chụp màn hình.
- **Khả năng hiển thị khung** — Cây thành phần React, Vue 2/3 và Angular; `hookKinds` phân tách trạng thái/ref/effect/callback/memo; Trích xuất `#__NEXT_DATA__` của Bộ định tuyến trang Next.js.
- **Kiểm tra bảo mật thụ động 37 quy tắc** — bí mật bị rò rỉ cho khách hàng, khóa API LLM được sử dụng từ trình duyệt, nội dung hỗn hợp, SRI/CSP bị thiếu, cookie không an toàn hoặc quá rộng, cấu hình sai CORS, phản hồi nhạy cảm có thể lưu vào bộ nhớ đệm, biểu mẫu mật khẩu, dấu vết ngăn xếp bị lộ và tiết lộ thông tin. Mọi bằng chứng đều bị che giấu; báo cáo bằng **20 ngôn ngữ** dưới dạng HTML, Markdown hoặc JSON (văn bản quy tắc đầy đủ bằng tiếng Anh và tiếng Thổ Nhĩ Kỳ, giao diện người dùng báo cáo được bản địa hóa với mô tả quy tắc bằng tiếng Anh cho 18 ngôn ngữ còn lại).
- **Thiết lập máy chủ MCP và tác nhân mã hóa** — không phụ thuộc ngoài Node.js, JSON-RPC 2.0 trên stdio. 9 công cụ, 3 tài nguyên, 2 lời nhắc. `scripts/setup-mcp.mjs` in hoặc ghi các cấu hình sẵn sàng cho Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline và Zed.
- **Cục bộ và minh bạch** — không có phụ trợ, quảng cáo, phân tích hoặc đo từ xa. Các bản ghi trực tiếp trong IndexedDB cục bộ của trình duyệt; kho lưu trữ được xuất dưới dạng tệp ZIP cục bộ.

## Cài đặt

### 1. Tiện ích mở rộng của Chrome

ZIP phát hành chỉ chứa 17 tệp mở rộng (`manifest.json` và tập lệnh mở rộng); máy chủ MCP, CLI và các bài kiểm tra vẫn nằm trong kho lưu trữ.

1. [Tải xuống ZIP mới nhất](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (hoặc trực tiếp [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip)) và xác minh nó bằng `SHA256SUMS.txt`.
2. Giải nén ZIP. Nó chứa một thư mục `BBTR-Web-Inspector-8.3.0/`.
3. Mở `chrome://extensions` trong Chrome và bật **Chế độ nhà phát triển** ở góc trên bên phải.
4. Nhấp vào **Tải đã giải nén** và chọn thư mục đã giải nén. Ghim biểu tượng tiện ích mở rộng vào thanh công cụ của bạn.

Nếu bạn nhân bản kho lưu trữ, bạn có thể tải thư mục `extension/` theo cách tương tự. Không có bản phân phối Cửa hàng Chrome trực tuyến.

### 2. Máy chủ MCP và CLI

- Yêu cầu **Node.js 22 trở lên** (`node --version`). Không có sự phụ thuộc nào khác; `npm install` là không cần thiết.
- Sao chép kho lưu trữ hoặc tải xuống bản phát hành ZIP:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Tạo cấu hình cho tác nhân mã hóa của bạn (thêm `--write` để tạo/hợp nhất các tệp dự án cục bộ):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Xem [docs/CLIENTS.md](docs/CLIENTS.md) cho mọi máy khách, [docs/MCP.md](docs/MCP.md) để tham khảo máy chủ và [Ngôn ngữ](#ngôn-ngữ) cho README bằng các ngôn ngữ khác.

## Ngôn ngữ

Bản dịch README: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Bản dịch trang web có sẵn tại [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/vi/).

## Sử dụng tiện ích mở rộng

1. Nhấp vào biểu tượng **BBTR Web Inspector** trên thanh công cụ.
2. **Địa chỉ dự án (tùy chọn)** bắt đầu trống. Để trống để ghi lại tất cả các trang HTTP(S) trong trình duyệt. Để giới hạn việc chụp ở các trang web cụ thể, hãy nhập địa chỉ (ví dụ: `https://staging.example.com`); thêm nhiều nguồn gốc hơn, mỗi nguồn một dòng, trong **Địa chỉ dự án bổ sung (tùy chọn)** nếu cần.
3. Chọn một **chế độ chụp** và xem lại các tùy chọn trong **Phạm vi chụp**. Chế độ mặc định là **Sao chép** và 8 tùy chọn nhạy cảm được bật theo mặc định.
4. **Mở cửa sổ Chrome mới khi bắt đầu ghi** được chọn theo mặc định. Nhấp vào **Bắt đầu ghi** sẽ mở ra một cửa sổ Chrome mới; các trang bạn mở ở đó hoặc trong các tab HTTP(S) sau này đều được ghi lại. Bỏ chọn nó để tiếp tục hoạt động trong các tab hiện có của bạn. Trong quá trình ghi, bạn có thể sử dụng **Chụp ảnh màn hình của tab này** để đính kèm ảnh chụp màn hình của tab hiện tại.
5. Nhấp vào **Dừng ghi**. Trong danh sách **Session archive**, sử dụng **Download ZIP** để tải xuống kho lưu trữ; **Xóa** xóa bản ghi cục bộ. Phiên tất cả các trang được liệt kê là **Tất cả các trang**.

> Các nhãn bật lên ở trên được bản địa hóa để dễ đọc; giao diện người dùng bật lên trực tiếp hiện có nhãn Thổ Nhĩ Kỳ.

**Phiên lớn.** Khi một phiên vượt quá ngưỡng sự kiện hoặc kích thước, tiện ích mở rộng sẽ mở trang tải xuống (`parts.html`). Từ đó, bạn có thể tải xuống một ZIP duy nhất, viết các phần và `index.json` vào một thư mục trong các trình duyệt hỗ trợ `showDirectoryPicker` hoặc tải xuống các tệp tuần tự. Để hợp nhất các phần thư mục vào một kho lưu trữ ZIP64 mà máy chủ MCP/CLI có thể đọc:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Cảnh báo dữ liệu nhạy cảm:** Khi bật các tùy chọn nhạy cảm (mặc định ở mọi chế độ, bao gồm Bản sao), kho lưu trữ có thể chứa các giá trị mã thông báo và cookie văn bản gốc, bản ghi lưu trữ/IndexedDB, giá trị biểu mẫu, trạng thái khung, tiêu đề và nội dung HTML và HTTP/WebSocket/SSE thô. Tắt những gì bạn không cần, chỉ sử dụng kho lưu trữ cho các dự án của riêng bạn và không chia sẻ chúng với những người mà bạn không tin tưởng. Công cụ MCP xử lý lại các giá trị nhạy cảm theo mặc định khi đọc; tệp lưu trữ thô không có sự bảo vệ đó.

## Chế độ chụp

Chế độ chỉ thay đổi giới hạn và thời gian chờ. Chuyển đổi tính năng (21 tùy chọn boolean) và 8 tùy chọn nhạy cảm vẫn độc lập ở mọi chế độ.

| Chế độ | Tốt nhất cho | IndexedDB | DOM HTML / nút | Khung | Hết giờ |
| --- | --- | --- | --- | --- | --- |
| Ánh sáng | Chụp nhanh, tốn ít tài nguyên | 15 DB · 60 hàng gỡ lỗi | 150 KB / 800 | 60 thành phần · 12 móc · Dữ liệu tiếp theo 30 KB | 3000 mili giây |
| Cân bằng | Phát triển và gỡ lỗi hàng ngày | 40 DB · 120 hàng gỡ lỗi | 300 KB / 1200 | 120 thành phần · 25 móc · Dữ liệu tiếp theo 60 KB | 5000 mili giây |
| Sâu | SPA phức tạp và các trang nặng dữ liệu | 50 DB · 160 hàng gỡ lỗi | 400 KB / 1600 | 180 thành phần · 40 móc · Dữ liệu tiếp theo 100 KB | 7000 mili giây |
| Sao chép **(mặc định)** | Kho lưu trữ đầy đủ nhất | 60 DB · 200 hàng gỡ lỗi | 500 KB / 2000 | 240 thành phần · 50 móc · Dữ liệu tiếp theo 160 KB | 10000 mili giây |

Ngân sách bổ sung (các hàng IndexedDB, Bộ nhớ đệm, OPFS, khoảng thời gian chụp nhanh khung) được xác định trong bảng `CAPTURE_MODES` trong `extension/core.js` và được `tests/extension-v82.test.cjs` xác minh.

**21 tùy chọn tính năng::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 tùy chọn nhạy cảm (bật mặc định):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Định dạng lưu trữ

ZIP được tiện ích mở rộng tải xuống (hoặc dạng thư mục được giải nén của nó) chứa:

| Nhập cảnh | Nội dung |
| --- | --- |
| `session.json` | Id phiên, (các) nguồn gốc, phạm vi thời gian, chế độ chụp, tùy chọn, thông tin khung, tóm tắt danh mục |
| `summary.json` | Số lượng sự kiện, số liệu thống kê yêu cầu/lỗi, thời gian trung bình và p95 |
| `events.json` | Tất cả sự kiện (danh mục, loại, dấu thời gian, tab, dữ liệu) |
| `report.html` | Trình xem BBTR tương tác hoặc báo cáo tĩnh thoát không có tập lệnh khi trình xem không khả dụng |
| `ANALYSIS.md` | Phân tích phiên giảm giá (bao gồm cảnh báo dữ liệu nhạy cảm) |
| `network.har` | HAR 1.2 (với các mục WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Sự kiện cho mỗi danh mục (được sử dụng làm dự phòng tải) |
| `screenshots/<event-id>.png` | Ảnh chụp màn hình (trích từ URL dữ liệu trong sự kiện) |

Phiên tất cả các trang bắt đầu với trường địa chỉ trống lưu trữ `origin: null` và `origins: []` trong `session.json`; trình tải kho lưu trữ MCP chấp nhận hình dạng này. Trình tải đọc ZIP (store + deflate, bao gồm ZIP64) và các kho lưu trữ thư mục, có thể quay lại `categories/*.json`, xác thực CRC/kích thước, từ chối các tên không an toàn và các mục nhập được mã hóa, đồng thời **không bao giờ trích xuất** các kho lưu trữ vào đĩa.

## Kiểm tra bảo mật thụ động (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Tùy chọn | Giá trị | Mặc định |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Đường dẫn tệp báo cáo (thư mục mẹ được tạo) | in ra thiết bị xuất chuẩn |
| `--fail-on` | Thoát bằng mã `2` nếu có bất kỳ phát hiện nào ở mức hoặc cao hơn mức độ nghiêm trọng này | tắt |
| `--help`, `-h` / `--version`, `-v` | Trợ giúp / phiên bản | — |

**Mã thoát:** `0` thành công, lỗi `1` (đối số không hợp lệ, kho lưu trữ bị thiếu/hỏng), vượt quá ngưỡng `2` `--fail-on`.

**Ngôn ngữ:** 20 mã ngôn ngữ cộng với các bí danh ngôn ngữ như `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Tiếng Anh và tiếng Thổ Nhĩ Kỳ bao gồm các tiêu đề, mô tả, đề xuất và giới hạn quy tắc được dịch đầy đủ. 18 ngôn ngữ còn lại bản địa hóa các tiêu đề báo cáo, tiêu đề bảng, nhãn mức độ nghiêm trọng, nhãn tóm tắt và hướng RTL (tiếng Ả Rập, tiếng Ba Tư); mô tả quy tắc và giới hạn rơi vào tiếng Anh. Xem [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).



- **Bí mật và LLM:** bí mật trong HTML, tiêu đề/nội dung yêu cầu, nội dung phản hồi, URL, giá trị/khóa lưu trữ và trạng thái khung; Khóa API của nhà cung cấp LLM được sử dụng từ trình duyệt và lưu lượng API LLM phía trình duyệt; long-lived, missing-`exp` or `alg=none` JWTs.
- **Chính sách tiêu đề và trình duyệt:** Thông tin xác thực CORS `*` +, thông tin xác thực CORS `null` +, phản hồi nhạy cảm/xác thực có thể lưu vào bộ nhớ đệm mà không có `Cache-Control: no-store`, CSP yếu/thiếu, thiếu tiêu đề bảo mật, thiếu SRI, `target="_blank"` không có `noopener`, biểu ngữ máy chủ.
- **Bảo mật truyền tải:** nội dung hỗn hợp (chủ động/thụ động/yêu cầu), mục tiêu biểu mẫu HTTP, trường mật khẩu trên trang HTTP, trường thông tin xác thực được gửi bằng GET, biểu mẫu mật khẩu đăng trên nhiều nguồn gốc, nguồn gốc không an toàn.
- **Cookie:** thiếu Secure, HttpOnly, SameSite, `SameSite=None`, phạm vi miền gốc quá rộng và vi phạm tiền tố `__Host-`/`__Secure-`.
- **Tiết lộ thông tin:** bản đồ nguồn công khai và tham chiếu `sourceMappingURL`, lỗi ngăn xếp/SQL/gỡ lỗi trong phản hồi, tệp nhạy cảm hoặc yêu cầu sao lưu (`.env`, `.git`, cấu hình, kết xuất).

Danh sách quy tắc đầy đủ nằm trong `RULES` bên trong `mcp/lib/audit.mjs` và cũng được hiển thị dưới dạng tài nguyên MCP `bbtr://audit-rules`. Mọi bằng chứng đều bị che giấu; bí mật thô, cookie và mã thông báo không bao giờ được ghi vào báo cáo. Báo cáo HTML không có tập lệnh, được thoát, độc lập và được bảo vệ bởi `Content-Security-Policy`.

**Hạn chế:** Quá trình kiểm tra mang tính thụ động và mang tính phỏng đoán. Nó chỉ nhìn thấy những gì tiện ích mở rộng đã ghi lại; các tiêu đề phản hồi HTTP của tài liệu chính thường không được ghi lại (xác nhận các phát hiện về tiêu đề bị thiếu bằng `curl` hoặc DevTools). Kiểm tra HTML dựa trên biểu thức chính quy dựa trên ảnh chụp nhanh HTML đã chụp. Các phát hiện không chứng minh được khả năng khai thác.

## máy chủ MCP

`mcp/server.mjs` là máy chủ MCP không phụ thuộc sử dụng JSON-RPC 2.0 được phân tách bằng dòng mới qua stdio. Phiên bản giao thức: `2025-06-18` (mặc định), `2025-03-26`, `2024-11-05`. Đường dẫn lưu trữ có thể tuyệt đối hoặc tương đối với `BBTR_ARCHIVE_DIR` (mặc định: thư mục làm việc của máy chủ).

Cấu hình máy khách mẫu (Mã Claude/kiểu Con trỏ `.mcp.json`):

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

**9 công cụ:**

| Công cụ | Nó làm gì | Ghi chú |
| --- | --- | --- |
| `bbtr_open_archive` | Siêu dữ liệu phiên, (các) nguồn gốc, phạm vi thời gian, chế độ, tùy chọn, cờ dữ liệu nhạy cảm, khung, danh mục, tệp | Bắt đầu ở đây |
| `bbtr_query_events` | Các sự kiện được phân trang được lọc theo danh mục/loại/tab/thời gian/văn bản | Dữ liệu sự kiện thô (phân tích cục bộ) |
| `bbtr_search` | Tìm kiếm toàn văn trên các sự kiện | Diêm nhỏ gọn |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Các giá trị tiêu đề nhạy cảm và thông số URL bị loại bỏ; cơ thể cần `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Các giá trị được sắp xếp lại trừ khi `includeValues: true` được thông qua một cách rõ ràng |
| `bbtr_forms` | Các trường biểu mẫu và nội dung gửi | Các giá trị được điều chỉnh lại theo mặc định |
| `bbtr_framework` | Ảnh chụp nhanh React/Vue/Angular/Tiếp theo | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Kiểm tra thụ động 37 quy tắc (`json` / `md`, 20 ngôn ngữ) | Bằng chứng luôn bị che giấu |
| `bbtr_export_report` | Viết tệp báo cáo HTML + Markdown ngoại tuyến | Từ chối ghi vào thư mục lưu trữ được giải nén |

**Tài nguyên:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Lời nhắc:** `security-review` và `session-debug` (cả hai đều sử dụng `archive` và `lang`; ngôn ngữ trả lời có thể là bất kỳ ngôn ngữ nào trong số 20 ngôn ngữ được hỗ trợ).

Bảng tham số đầy đủ, thiết lập máy khách, quy trình làm việc của tác nhân mẫu và xử lý sự cố: [docs/MCP.md](docs/MCP.md) · [thiết lập tác nhân mã hóa](docs/CLIENTS.md).

## Bố cục kho lưu trữ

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

## Phát triển và thử nghiệm

Yêu cầu: Node.js 22+ (được phát triển trên Node 26). Không có phụ thuộc thời gian chạy.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: hành vi mở rộng trong mô hình Node VM/DOM (không phải thử nghiệm thiết bị hoặc Crom thực).
- `tests/all-pages.test.cjs`: chụp tất cả các trang theo địa chỉ trống, cửa sổ Chrome mới khi khởi động, xuất tất cả các trang và khả năng tương thích với trình tải/kiểm tra/báo cáo MCP.
- `tests/mcp.test.cjs`: trình tải lưu trữ, kiểm tra, báo cáo, 20 ngôn ngữ, CLI, máy chủ MCP (stdio) và biên tập.
- `tests/pack.test.cjs`: xác minh ZIP phát hành chỉ chứa 17 tệp mở rộng.
- `tests/site.test.cjs`: liên kết trang web tĩnh, thẻ meta, sơ đồ trang web và báo cáo mẫu.
- `tests/helpers/fixtures.cjs`: bí mật tổng hợp và kho lưu trữ thử nghiệm 28 sự kiện phong phú.

Tập lệnh đóng gói chỉ gói 17 tệp được liệt kê cho phép và không thành công đối với các tệp bị thiếu hoặc không mong muốn. CI xây dựng ZIP, triển khai Trang GitHub và đính kèm ZIP cũng như tổng kiểm tra vào các Bản phát hành GitHub được gắn thẻ.

## Quyền riêng tư và bảo mật

- **Không đo từ xa, không phụ trợ.** Tiện ích mở rộng không gửi dữ liệu đến đâu cả. Các bản ghi nằm trong IndexedDB cục bộ của trình duyệt.
- **Bản lưu trữ có thể chứa dữ liệu nhạy cảm.** Mặc định là bật; thu hẹp phạm vi và xem lại kho lưu trữ trước khi chia sẻ.
- **MCP/CLI không sử dụng quyền truy cập mạng.** Họ chỉ đọc các tệp cục bộ; báo cáo chỉ được viết khi `--out` / `outPath` được cung cấp rõ ràng.
- **Sử dụng có trách nhiệm.** Chỉ các trang web hoặc mục tiêu của riêng bạn mới được ủy quyền bằng văn bản để kiểm tra. Xem [PRIVACY.md](PRIVACY.md) và [SECURITY.md](SECURITY.md).

Đối với các báo cáo về lỗ hổng bảo mật, vui lòng sử dụng **Bảo mật → Báo cáo lỗ hổng** trên kho lưu trữ GitHub thay vì mở một vấn đề công khai.

## Giấy phép

MIT — Bản quyền (c) 2026 ByBrawe. Xem [LICENSE](LICENSE).

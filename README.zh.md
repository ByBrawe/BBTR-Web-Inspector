# BBTR 网络检查器

**捕获。检查。硬化。**

[所有语言](#语言) · [网站](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP 指南](docs/MCP.md) · [编码代理设置](docs/CLIENTS.md) · [发布](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [变更日志](CHANGELOG.md) · [MIT 许可证](LICENSE)

BBTR Web Inspector 是一个 Chrome Manifest V3 扩展，可在**本地**记录 Web 会话：网络流量、DOM、存储、表单、屏幕截图和框架状态。其捆绑的无依赖**MCP服务器**和**审计CLI**让AI代理离线检查这些档案并运行**37规则被动安全审计**。

> **范围：** 仅在您拥有或明确授权测试的网站上使用。该工具是被动的：它不会重放请求、利用任何内容或从第三方帐户获取/传输 cookie 或令牌。审计结果不能证明可利用性；手动验证它们。

## 内容

- [语言](#语言)
- 【亮点】(#亮点)
- [安装](#安装)
- [使用扩展](#使用扩展)
- [拍摄模式](#拍摄模式)
- [存档格式](#存档格式)
- [被动安全审核（CLI）](#被动安全审核-cli)
- [MCP服务器](#mcp服务器)
- [存储库布局](#存储库布局)
- 【开发与测试】(#开发与测试)
- [隐私与安全](#隐私和安全)
- [许可证](#执照)

## 亮点

- **4 种捕捉模式** — **浅**、**平衡**、**深度** 和默认 **克隆**。模式仅更改行、大小和时间预算； 21 个功能切换和 8 个敏感数据选项保持独立。
- **可选的项目地址** — 弹出地址字段开始为空。将其留空以记录所有 HTTP(S) 页面和选项卡；输入地址以限制对这些来源的捕获。
- **在新的 Chrome 窗口中启动** — 默认开启选项会在录制开始时打开一个新的 Chrome 窗口，并且在那里（或稍后）打开的 HTTP(S) 选项卡会自动加入会话。
- **全面的会话捕获** — HTTP(S) 请求、获取/XHR 正文和标头、WebSocket/SSE 事件、HAR 1.2 导出、DOM/HTML 快照、表单字段和提交、localStorage/sessionStorage、cookie 标志（带有可选值）、IndexedDB、缓存存储、OPFS、Service Workers、Web Locks、性能、控制台和错误日志、屏幕截图。
- **框架可见性** — React、Vue 2/3 和 Angular 组件树； `hookKinds` 分离state/ref/effect/callback/memo； Next.js 页面路由器 `#__NEXT_DATA__` 提取。
- **37 条规则被动安全审计** — 秘密泄露给客户端、浏览器使用的 LLM API 密钥、混合内容、缺少 SRI/CSP、不安全或过于宽泛的 cookie、CORS 错误配置、可缓存的敏感响应、密码表单、暴露的堆栈跟踪和信息泄露。所有证据都被掩盖；以 **20 种语言** 格式生成 HTML、Markdown 或 JSON 格式的报告（英语和土耳其语的完整规则文本，本地化报告 UI 以及其他 18 种语言的英语规则描述）。
- **MCP 服务器和编码代理设置** — Node.js 之外的零依赖关系，stdio 上的 JSON-RPC 2.0。 9 个工具、3 个资源、2 个提示。 `scripts/setup-mcp.mjs` 打印或写入 Claude Code、Claude Desktop、Cursor、VS Code、Codex、Gemini CLI、Windsurf、Cline 和 Zed 的就绪配置。
- **本地且透明** — 无后端、广告、分析或遥测。记录位于浏览器本地 IndexedDB 中；存档导出为本地 ZIP 文件。

## 安装

### 1.Chrome扩展程序

发布ZIP仅包含17个扩展文件（`manifest.json`和扩展脚本）； MCP 服务器、CLI 和测试保留在存储库中。

1. [下载最新的ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest)（或直接[BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip)）并使用`SHA256SUMS.txt`进行验证。
2. 提取 ZIP。它包含一个 `BBTR-Web-Inspector-8.3.0/` 文件夹。
3. 在 Chrome 中打开 `chrome://extensions` 并启用右上角的**开发者模式**。
4. 单击**加载解压**并选择解压的文件夹。将扩展图标固定到工具栏上。

如果您克隆了存储库，则可以以相同的方式加载 `extension/` 文件夹。没有 Chrome Web Store 发行版。

### 2.MCP服务器和CLI

- 需要 **Node.js 22 或更高版本** (`node --version`)。没有其他依赖关系；不需要 `npm install`。
- 克隆存储库或下载发布 ZIP：

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- 为您的编码代理生成配置（添加 `--write` 以创建/合并项目本地文件）：

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- 请参阅每个客户端的 [docs/CLIENTS.md](docs/CLIENTS.md)、服务器参考的 [docs/MCP.md](docs/MCP.md) 以及其他语言的自述文件的 [语言](#语言)。

## 语言

自述文件翻译： [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). 网站翻译可在 [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/zh/).

## 使用扩展

1. 单击工具栏中的 **BBTR Web Inspector** 图标。
2. **项目地址（可选）** 开头为空。将其留空以记录浏览器中的所有 HTTP(S) 页面。要限制对特定站点的捕获，请输入地址（例如 `https://staging.example.com`）；如果需要，在 **其他项目地址（可选）** 下添加更多源，每行一个。
3. 选择**捕获模式**并查看**捕获范围**下的选项。默认模式为**克隆**，8 个敏感选项默认打开。
4. 默认情况下会选中 **录制开始时打开新的 Chrome 窗口**。单击 **开始录制** 将打开一个新的 Chrome 窗口；您在此处或稍后的 HTTP(S) 选项卡中打开的页面将被记录。取消选中它可继续在现有选项卡中工作。在录制过程中，您可以使用**捕获此选项卡的屏幕截图**来附加当前选项卡的屏幕截图。
5. 单击“**停止录制**”。在 **Session archive** 列表中，使用 **Download ZIP** 下载存档； **删除**删除本地录音。所有页面会话列为**所有页面**。

> 上面的弹出标签已进行本地化以提高可读性；实时弹出用户界面目前附带土耳其标签。

**大型会话。** 当会话超过事件或大小阈值时，扩展程序将打开其下载页面 (`parts.html`)。从那里，您可以下载单个 ZIP、将部件和 `index.json` 写入支持 `showDirectoryPicker` 的浏览器中的文件夹中，或按顺序下载文件。要将文件夹部分合并到 MCP 服务器/CLI 可以读取的一个 ZIP64 存档中：

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**敏感数据警告：** 启用敏感选项（每种模式下的默认设置，包括克隆），存档可能包含纯文本 cookie 和令牌值、存储/IndexedDB 记录、表单值、框架状态、原始 HTML 和 HTTP/WebSocket/SSE 标头和正文。关闭您不需要的内容，仅将档案用于您自己的项目，并且不要与您不信任的人共享它们。 MCP工具在读取时默认对敏感值进行编辑；原始存档文件没有这种保护。

## 拍摄模式

模式仅更改限制和超时。功能切换（21 个布尔选项）和 8 个敏感选项在每种模式下保持独立。

|模式|最适合 |索引数据库 | DOM HTML / 节点 |框架|超时 |
| --- | --- | --- | --- | --- | --- |
|光|快速、低资源捕获 | 15 个 DB · 60 个调试行 | 150 KB / 800 | 60 个组件 · 12 个挂钩 · 下一个数据 30 KB | 3000 毫秒 |
|平衡 |日常开发与调试 | 40 个 DB · 120 个调试行 | 300 KB / 1200 | 120 个组件 · 25 个挂钩 · 下一个数据 60 KB | 5000 毫秒 |
|深|复杂的 SPA 和数据量大的页面 | 50 个 DB · 160 个调试行 | 400 KB / 1600 | 180 个组件 · 40 个挂钩 · 下一个数据 100 KB | 7000 毫秒 |
|克隆 **（默认）** |最完整的存档 | 60 个 DB · 200 个调试行 | 500 KB / 2000 | 240 个组件 · 50 个挂钩 · 下一个数据 160 KB | 10000 毫秒 |

额外预算（IndexedDB 行、缓存存储、OPFS、框架快照间隔）在 `extension/core.js` 的 `CAPTURE_MODES` 表中定义，并由 `tests/extension-v82.test.cjs` 验证。

**21个功能选项：:** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 个敏感选项（默认打开）：** `storageValues`、`cookies`、`httpBodies`、`formValues`、`frameworkState`、`indexedDb`、`extendedStorage`、`htmlSnapshot`。

## 存档格式

扩展程序下载的 ZIP（或其提取的文件夹形式）包含：

|进入|内容 |
| --- | --- |
| `session.json` |会话 ID、来源、时间范围、捕获模式、选项、框架信息、类别摘要 |
| `summary.json` |事件计数、请求/错误统计、中值和 p95 计时 |
| `events.json` |所有事件（类别、种类、时间戳、选项卡、数据）|
| `report.html` |交互式 BBTR 查看器，或查看器不可用时的无脚本转义静态报告 |
| `ANALYSIS.md` | Markdown 会话分析（包括敏感数据警告）|
| `network.har` | HAR 1.2（带有 WebSocket/SSE `_bbtrRealtime` 条目）|
| `categories/<category>.json` |每个类别的事件（用作加载回退）|
| `screenshots/<event-id>.png` |屏幕截图（从事件中的数据 URL 中提取）|

以空白地址字段开始的所有页面会话将 `origin: null` 和 `origins: []` 存储在 `session.json` 中； MCP 存档加载器接受此形状。加载程序读取 ZIP（存储+压缩，包括 ZIP64）和文件夹存档，可以回退到 `categories/*.json`，验证 CRC/大小，拒绝不安全的名称和加密条目，并且**从不将**存档提取到磁盘。

## 被动安全审核 (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

|选项 |价值观 |默认 |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`、`-o` |报告文件路径（创建父文件夹）|打印到标准输出 |
| `--fail-on` |如果任何发现达到或高于此严重性，则退出并使用代码 `2` |关闭 |
| `--help`、`-h` / `--version`、`-v` |帮助/版本| — |

**退出代码：** `0` 成功、`1` 错误（参数无效、存档丢失/损坏）、`2` `--fail-on` 阈值已超出。

**语言：** 20 种语言代码以及区域设置别名，例如 `en-US`、`tr-TR`、`pt-BR`、`zh-CN`、`de-DE`。英语和土耳其语包括完整翻译的规则标题、描述、建议和限制。其他 18 种语言本地化报告标题、表格标题、严重性标签、摘要标签和 RTL 方向（阿拉伯语、波斯语）；规则描述和限制又回到英语。参见 [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages)。

**37 条规则组：**

- **秘密和 LLM：** HTML 中的秘密、请求标头/主体、响应主体、URL、存储值/键和框架状态；从浏览器和浏览器端 LLM API 流量使用的 LLM 提供商 API 密钥；寿命长、缺失的 `exp` 或 `alg=none` JWT。
- **标头和浏览器策略：** CORS `*` + 凭据、CORS `null` 来源 + 凭据、可缓存的敏感/经过身份验证的响应（无需 `Cache-Control: no-store`）、弱/缺失 CSP、缺少安全标头、缺少 SRI、不含 `noopener` 的 `target="_blank"`、服务器横幅。
- **传输安全：**混合内容（主动/被动/请求）、HTTP 表单目标、HTTP 页面上的密码字段、使用 GET 提交的凭证字段、发布跨源、不安全来源的密码表单。
- **Cookie：** 缺少 Secure、HttpOnly、SameSite、`SameSite=None`、过于宽泛的父域范围和 `__Host-`/`__Secure-` 前缀违规。
- **信息披露：**公共源映射和 `sourceMappingURL` 引用、响应中的堆栈/SQL/调试错误、敏感文件或备份请求（`.env`、`.git`、配置、转储）。

完整的规则列表位于 `mcp/lib/audit.mjs` 内的 `RULES` 中，并且也作为 MCP 资源 `bbtr://audit-rules` 公开。所有证据都被掩盖；原始秘密、cookie 和令牌永远不会写入报告。 HTML 报告无脚本、转义、独立并受 `Content-Security-Policy` 保护。

**限制：** 审核是被动的、启发式的。它只能看到扩展捕获的内容；通常不会捕获主文档 HTTP 响应标头（使用 `curl` 或 DevTools 确认缺少标头的结果）。 HTML 检查基于正则表达式，对捕获的 HTML 快照进行检查。调查结果并不能证明可利用性。

## MCP服务器

`mcp/server.mjs` 是一个无依赖的 MCP 服务器，通过 stdio 使用换行符分隔的 JSON-RPC 2.0。协议版本：`2025-06-18`（默认）、`2025-03-26`、`2024-11-05`。存档路径可以是绝对路径，也可以是相对于 `BBTR_ARCHIVE_DIR` 的相对路径（默认：服务器工作目录）。

客户端配置示例（Claude 代码/光标 `.mcp.json` 样式）：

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

**9个工具：**

|工具|它有什么作用 |笔记|
| --- | --- | --- |
| `bbtr_open_archive` |会话元数据、来源、时间范围、模式、选项、敏感数据标志、框架、类别、文件 |从这里开始 |
| `bbtr_query_events` |按类别/种类/选项卡/时间/文本过滤的分页事件 |原始事件数据（本地分析）|
| `bbtr_search` |跨事件全文搜索 |紧凑型火柴|
| `bbtr_network` | `requests`、`exchanges`、`errors`、`slowest`、`domains`、`realtime` |敏感标头值和 URL 参数已被编辑；机构需要 `includeBodies: true` |
| `bbtr_storage` | `all`、`cookies`、`local`、`session`、`indexeddb`、`cache`、`opfs`、`service-workers`、`web-locks`、`inventory` |除非显式传递 `includeValues: true`，否则值将被编辑 |
| `bbtr_forms` |表单字段和提交内容 |默认情况下编辑的值 |
| `bbtr_framework` | React/Vue/Angular/Next 快照 | `includeData`、`framework`、`limit` |
| `bbtr_security_audit` | 37 条规则被动审核（`json` / `md`，20 种语言）|证据总是被掩盖|
| `bbtr_export_report` |编写离线 HTML + Markdown 报告文件 |拒绝在提取的存档文件夹内写入 |

**资源：** `bbtr://guide`、`bbtr://archive-format`、`bbtr://audit-rules`。
**提示：** `security-review` 和 `session-debug`（均采用 `archive` 和 `lang`；回复语言可以是支持的 20 种语言中的任何一种）。

完整参数表、客户端设置、代理工作流程示例和故障排除：[docs/MCP.md](docs/MCP.md) · [编码代理设置](docs/CLIENTS.md)。

## 存储库布局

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

## 开发与测试

要求：Node.js 22+（在 Node 26 上开发）。没有运行时依赖性。

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`、`extension-v71.test.cjs`、`extension-v81.test.cjs`、`extension-v82.test.cjs`、`worker-v7.test.cjs`：Node VM/DOM 模拟下的扩展行为（不是真正的 Chromium 或设备测试）。
- `tests/all-pages.test.cjs`：空白地址所有页面捕获、启动时的新 Chrome 窗口、所有页面导出和 MCP 加载器/审核/报告兼容性。
- `tests/mcp.test.cjs`：存档加载器、审计、报告、20 种语言、CLI、MCP 服务器 (stdio) 和修订。
- `tests/pack.test.cjs`：验证发布 ZIP 仅包含 17 个扩展文件。
- `tests/site.test.cjs`：静态站点链接、元标记、站点地图和示例报告。
- `tests/helpers/fixtures.cjs`：合成秘密和丰富的 28 事件测试档案。

打包脚本仅捆绑 17 个允许列出的文件，并且在丢失或意外文件时失败。 CI 构建 ZIP、部署 GitHub Pages 并将 ZIP 和校验和附加到标记的 GitHub 版本。

## 隐私和安全

- **没有遥测，没有后端。** 扩展程序将数据发送到任何地方。记录保留在浏览器本地 IndexedDB 中。
- **档案可以包含敏感数据。**默认为打开；缩小范围并在共享之前审查存档。
- **MCP/CLI 不使用网络访问。** 它们仅读取本地文件；仅当明确提供 `--out` / `outPath` 时才会写入报告。
- **负责任的使用。** 只有您自己的网站或目标才被书面授权进行测试。请参见 [PRIVACY.md](PRIVACY.md) 和 [SECURITY.md](SECURITY.md)。

对于漏洞报告，请使用 GitHub 存储库上的**安全 → 报告漏洞**，而不是打开公共问题。

## 执照

麻省理工学院 — 版权所有 (c) 2026 ByBrawe。请参阅 [LICENSE](LICENSE)。

# BBTR Web インスペクター

**捕獲。検査します。硬化します。**

[全言語](#言語) · [Web サイト](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP ガイド](docs/MCP.md) · [コーディング エージェント セットアップ](docs/CLIENTS.md) · [リリース](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [変更ログ](CHANGELOG.md) · [MIT ライセンス](LICENSE)

BBTR Web Inspector は、ネットワーク トラフィック、DOM、ストレージ、フォーム、スクリーンショット、フレームワークの状態などの Web セッションを **ローカル** に記録する Chrome Manifest V3 拡張機能です。バンドルされている依存関係のない **MCP サーバー** と **監査 CLI** により、AI エージェントはこれらのアーカイブをオフラインで検査し、**37 ルールのパッシブ セキュリティ監査**を実行できます。

> **範囲:** あなたが所有するサイト、または明示的にテストを許可されているサイトでのみ使用してください。このツールは受動的です。リクエストをリプレイしたり、何かを悪用したり、サードパーティのアカウントから Cookie やトークンを収集/転送したりすることはありません。監査結果は悪用可能性を証明するものではありません。手動で確認してください。

## コンテンツ

- [言語](#言語)
- 【ハイライト】(#ハイライト)
- 【インストール】(#インストール)
- 【拡張子の使用】(#拡張機能の使用)
- 【キャプチャモード】(#キャプチャモード)
- 【アーカイブ形式】(#アーカイブ形式)
- [パッシブセキュリティ監査(CLI)](#受動的セキュリティ監査-cli)
- [MCPサーバー](#mcpサーバー)
- [リポジトリのレイアウト](#リポジトリのレイアウト)
- 【開発・テスト】(#開発とテスト)
- [プライバシーとセキュリティ](#プライバシーとセキュリティ)
- 【ライセンス】(#ライセンス)

## ハイライト

- **4 つのキャプチャ モード** - **ライト**、**バランス**、**ディープ**、およびデフォルトの**クローン**。モードでは、行、サイズ、時間バジェットのみが変更されます。 21 個の機能切り替えと 8 個の機密データ オプションは独立したままです。
- **オプションのプロジェクト アドレス** — ポップアップ アドレス フィールドは空から始まります。すべての HTTP(S) ページとタブを記録するには、空白のままにします。アドレスを入力して、キャプチャをそれらの発信元に制限します。
- **新しい Chrome ウィンドウで開始** — デフォルトでオンになっているオプションでは、記録の開始時に新しい Chrome ウィンドウが開き、そこで (またはそれ以降) 開かれた HTTP(S) タブが自動的にセッションに参加します。
- **包括的なセッション キャプチャ** — HTTP(S) リクエスト、フェッチ/XHR ボディとヘッダー、WebSocket/SSE イベント、HAR 1.2 エクスポート、DOM/HTML スナップショット、フォーム フィールドと送信、localStorage/sessionStorage、Cookie フラグ (オプションの値あり)、IndexedDB、キャッシュ ストレージ、OPFS、サービス ワーカー、Web ロック、パフォーマンス、コンソールとエラー ログ、スクリーンショット。
- **フレームワークの可視性** — React、Vue 2/3、Angular コンポーネント ツリー。 `hookKinds` は状態/参照/効果/コールバック/メモを分離します。 Next.js Pages Router `#__NEXT_DATA__` の抽出。
- **37 ルールのパッシブ セキュリティ監査** - クライアントへの秘密漏洩、ブラウザから使用される LLM API キー、混合コンテンツ、SRI/CSP の欠落、安全でないまたは広すぎる Cookie、CORS の設定ミス、キャッシュ可能な機密応答、パスワード フォーム、公開されたスタック トレース、情報漏洩。すべての証拠は隠蔽されます。 HTML、Markdown、または JSON として **20 言語**のレポート (英語とトルコ語の完全なルール テキスト、他の 18 言語については英語のルール説明を含むローカライズされたレポート UI)。
- **MCP サーバーとコーディング エージェントのセットアップ** — Node.js、標準入出力上の JSON-RPC 2.0 を超える依存関係はありません。 9 つのツール、3 つのリソース、2 つのプロンプト。 `scripts/setup-mcp.mjs` は、Claude Code、Claude Desktop、Cursor、VS Code、Codex、Gemini CLI、Windsurf、Cline、および Zed の準備完了設定を印刷または書き込みます。
- **ローカルかつ透過的** — バックエンド、広告、分析、テレメトリはありません。記録はブラウザローカルの IndexedDB に保存されます。アーカイブはローカル ZIP ファイルとしてエクスポートされます。

## インストール

### 1.Chrome拡張機能

リリース ZIP には 17 個の拡張ファイル (`manifest.json` および拡張スクリプト) のみが含まれています。 MCP サーバー、CLI、およびテストはリポジトリに残ります。

1. [最新の ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (または [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) を直接ダウンロード) をダウンロードし、`SHA256SUMS.txt` で検証します。
2. ZIP を解凍します。 `BBTR-Web-Inspector-8.3.0/` フォルダーが含まれています。
3. Chrome で `chrome://extensions` を開き、右上隅で **開発者モード** を有効にします。
4. [**解凍してロード**] をクリックし、解凍したフォルダーを選択します。拡張機能アイコンをツールバーに固定します。

リポジトリのクローンを作成した場合は、同じ方法で `extension/` フォルダーをロードできます。 Chrome ウェブストアでの配布はありません。

### 2. MCPサーバーとCLI

- **Node.js 22 以降** (`node --version`) が必要です。他に依存関係はありません。 `npm install`は必要ありません。
- リポジトリのクローンを作成するか、リリース ZIP をダウンロードします。

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- コーディング エージェントの構成を生成します (`--write` を追加して、プロジェクト ローカル ファイルを作成/マージします)。

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- 各クライアントについては [docs/CLIENTS.md](docs/CLIENTS.md)、サーバー参照については [docs/MCP.md](docs/MCP.md)、その他の言語の README については [言語](#言語) を参照してください。

## 言語

README の翻訳: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). ウェブサイトの翻訳は次の場所で入手できます。 [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/ja/).

## 拡張機能の使用

1. ツールバーの **BBTR Web インスペクター** アイコンをクリックします。
2. **プロジェクト アドレス (オプション)** は空で始まります。ブラウザ内のすべての HTTP(S) ページを記録するには、空白のままにします。キャプチャを特定のサイトに制限するには、アドレスを入力します (例: `https://staging.example.com`)。必要に応じて、**追加のプロジェクト アドレス (オプション)** の下に、1 行に 1 つずつオリジンを追加します。
3. **キャプチャ モード**を選択し、**キャプチャ スコープ**のオプションを確認します。デフォルトのモードは **クローン** で、8 つの機密性の高いオプションがデフォルトでオンになっています。
4. **録画開始時に新しい Chrome ウィンドウを開く** はデフォルトでオンになっています。 [**録画開始**] をクリックすると、新しい Chrome ウィンドウが開きます。そこで開いたページ、またはその後の HTTP(S) タブで開いたページが記録されます。既存のタブで作業を続けるには、チェックを外します。記録中に、**このタブのスクリーンショットをキャプチャ** を使用して、現在のタブのスクリーンショットを添付できます。
5. [**記録を停止**] をクリックします。 **セッション アーカイブ** リストで、**Download ZIP** を使用してアーカイブをダウンロードします。 **削除** はローカル録音を削除します。全ページのセッションは **すべてのページ** としてリストされます。

> 上記のポップアップ ラベルは読みやすいようにローカライズされています。現在、ライブ ポップアップ UI にはトルコ語のラベルが付いています。

**大規模なセッション。** セッションがイベントまたはサイズのしきい値を超えると、拡張機能はダウンロード ページ (`parts.html`) を開きます。そこから、単一の ZIP をダウンロードしたり、`showDirectoryPicker` をサポートするブラウザのフォルダーにパーツと `index.json` を書き込んだり、ファイルを順番にダウンロードしたりできます。フォルダー部分を MCP サーバー/CLI が読み取れる 1 つの ZIP64 アーカイブにマージするには、次の手順を実行します。

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**機密データに関する警告:** 機密オプションが有効になっている場合 (クローンを含むすべてのモードのデフォルト)、アーカイブにはプレーンテキストの Cookie とトークンの値、ストレージ/IndexedDB レコード、フォーム値、フレームワークの状態、生の HTML、HTTP/WebSocket/SSE ヘッダーと本文が含まれる可能性があります。不要なものはオフにし、アーカイブは自分のプロジェクトにのみ使用し、信頼できない人と共有しないでください。 MCP ツールは、読み取り時にデフォルトで機密値を編集します。生のアーカイブ ファイルにはそのような保護がありません。

## キャプチャモード

モードは制限とタイムアウトのみを変更します。機能の切り替え (21 のブール値オプション) と 8 つの機密オプションは、どのモードでも独立したままです。

|モード |こんな方に最適 |インデックス付きDB | DOM HTML / ノード |フレームワーク |タイムアウト |
| --- | --- | --- | --- | --- | --- |
|ライト |高速で低リソースのキャプチャ | 15 DB · 60 デバッグ行 | 150 KB / 800 | 60 コンポーネント · 12 フック · 次のデータ 30 KB | 3000ミリ秒 |
|バランスの取れた |日常の開発とデバッグ | 40 DB · 120 デバッグ行 | 300 KB / 1200 | 120 コンポーネント · 25 フック · 次のデータ 60 KB | 5000ミリ秒 |
|ディープ |複雑な SPA とデータ量の多いページ | 50 DB · 160 デバッグ行 | 400 KB / 1600 | 180 コンポーネント · 40 フック · 次のデータ 100 KB | 7000ミリ秒 |
|クローン **(デフォルト)** |最も完全なアーカイブ | 60 DB · 200 デバッグ行 | 500 KB / 2000 | 240 コンポーネント · 50 フック · 次のデータ 160 KB | 10000ミリ秒 |

追加のバジェット (IndexedDB 行、キャッシュ ストレージ、OPFS、フレームワーク スナップショット間隔) は、`extension/core.js` の `CAPTURE_MODES` テーブルで定義され、`tests/extension-v82.test.cjs` によって検証されます。

**21 の機能オプション::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 つの敏感なオプション (デフォルトでオン):** `storageValues`、`cookies`、`httpBodies`、`formValues`、`frameworkState`、`indexedDb`、`extendedStorage`、`htmlSnapshot`。

## アーカイブ形式

拡張機能によってダウンロードされた ZIP (またはその抽出されたフォルダー形式) には次の内容が含まれています。

|エントリー |コンテンツ |
| --- | --- |
| `session.json` |セッション ID、オリジン、時間範囲、キャプチャ モード、オプション、フレームワーク情報、カテゴリの概要 |
| `summary.json` |イベント数、リクエスト/エラー統計、中央値および p95 タイミング |
| `events.json` |すべてのイベント (カテゴリ、種類、タイムスタンプ、タブ、データ) |
| `report.html` |インタラクティブな BBTR ビューア、またはビューアが使用できない場合のスクリプト不要のエスケープ静的レポート。
| `ANALYSIS.md` |マークダウン セッション分析 (機密データの警告を含む) |
| `network.har` | HAR 1.2 (WebSocket/SSE `_bbtrRealtime` エントリを使用) |
| `categories/<category>.json` |カテゴリごとのイベント (読み込みフォールバックとして使用) |
| `screenshots/<event-id>.png` |スクリーンショット (イベント内のデータ URL から抽出) |

空白のアドレス フィールドで開始された全ページ セッションは、`origin: null` および `origins: []` を `session.json` に格納します。 MCP アーカイブ ローダーはこの形式を受け入れます。ローダーは ZIP (ZIP64 を含む格納 + 圧縮) とフォルダー アーカイブを読み取り、`categories/*.json` にフォールバックでき、CRC/サイズを検証し、安全でない名前と暗号化されたエントリを拒否し、アーカイブをディスクに**抽出することはありません**。

## 受動的セキュリティ監査 (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

|オプション |値 |デフォルト |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`、`-o` |レポート ファイルのパス (親フォルダーが作成されます) |標準出力に出力 |
| `--fail-on` |検出結果がこの重大度以上の場合は、コード `2` で終了します。オフ |
| `--help`、`-h` / `--version`、`-v` |ヘルプ / バージョン | — |

**終了コード:** `0` 成功、`1` エラー (無効な引数、アーカイブの欠落/破損)、`2` `--fail-on` しきい値を超えました。

**言語:** 20 の言語コードと、`en-US`、`tr-TR`、`pt-BR`、`zh-CN`、`de-DE` などのロケール エイリアス。英語とトルコ語には、完全に翻訳されたルール タイトル、説明、推奨事項、制限事項が含まれています。他の 18 言語は、レポートの見出し、テーブルのヘッダー、重大度ラベル、概要ラベル、および RTL 方向 (アラビア語、ペルシア語) をローカライズします。ルールの説明と制限は英語に戻ります。 [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages)を参照してください。

**37 ルールのグループ:**

- **シークレットと LLM:** HTML、リクエスト ヘッダー/ボディ、レスポンスボディ、URL、ストレージ値/キー、およびフレームワーク状態のシークレット。ブラウザおよびブラウザ側 LLM API トラフィックから使用される LLM プロバイダー API キー。有効期間が長く、欠落している `exp` または `alg=none` JWT。
- **ヘッダーとブラウザ ポリシー:** CORS `*` + 認証情報、CORS `null` オリジン + 認証情報、`Cache-Control: no-store` なしのキャッシュ可能な機密/認証済み応答、CSP が弱い/欠落している、セキュリティ ヘッダーの欠落、SRI の欠落、`noopener` のない `target="_blank"`、サーバー バナー。
- **トランスポート セキュリティ:** 混合コンテンツ (アクティブ/パッシブ/リクエスト)、HTTP フォーム ターゲット、HTTP ページのパスワード フィールド、GET で送信された認証情報フィールド、クロスオリジン、安全でないオリジンに投稿されたパスワード フォーム。
- **Cookie:** Secure、HttpOnly、SameSite、`SameSite=None`、広すぎる親ドメインのスコープ、`__Host-`/`__Secure-` プレフィックス違反がありません。
- **情報開示:** パブリック ソース マップと `sourceMappingURL` リファレンス、応答内のスタック/SQL/デバッグ エラー、機密ファイルまたはバックアップ リクエスト (`.env`、`.git`、構成、ダンプ)。

完全なルール リストは `mcp/lib/audit.mjs` 内の `RULES` に存在し、MCP リソース `bbtr://audit-rules` としても公開されます。すべての証拠は隠蔽されます。未加工のシークレット、Cookie、トークンがレポートに書き込まれることはありません。 HTML レポートはスクリプト不要でエスケープされ、自己完結型であり、`Content-Security-Policy` によって保護されています。

**制限事項:** 監査は受動的かつヒューリスティックです。拡張機能がキャプチャしたものだけが表示されます。 main-document HTTP 応答ヘッダーは通常はキャプチャされません (`curl` または DevTools でヘッダー欠落の結果を確認してください)。 HTML チェックは、キャプチャされた HTML スナップショットに対して正規表現に基づいて行われます。調査結果は悪用可能性を証明するものではありません。

## MCPサーバー

`mcp/server.mjs` は、stdio 経由で改行区切りの JSON-RPC 2.0 を話す依存関係のない MCP サーバーです。プロトコル バージョン: `2025-06-18` (デフォルト)、`2025-03-26`、`2024-11-05`。アーカイブ パスは、絶対パスまたは `BBTR_ARCHIVE_DIR` に対する相対パス (デフォルト: サーバーの作業ディレクトリ) です。

クライアント構成の例 (クロード コード / カーソル `.mcp.json` スタイル):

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

**9 つのツール:**

|ツール |何をするのか |メモ |
| --- | --- | --- |
| `bbtr_open_archive` |セッション メタデータ、オリジン、時間範囲、モード、オプション、機密データ フラグ、フレームワーク、カテゴリ、ファ​​イル |ここから始めましょう |
| `bbtr_query_events` |カテゴリ/種類/タブ/時間/テキストでフィルタリングされたページ分割されたイベント |生のイベント データ (ローカル分析) |
| `bbtr_search` |イベント全体の全文検索 |コンパクトマッチ |
| `bbtr_network` | `requests`、`exchanges`、`errors`、`slowest`、`domains`、`realtime` |機密のヘッダー値と URL パラメーターは編集されます。ボディには`includeBodies: true`が必要です。
| `bbtr_storage` | `all`、`cookies`、`local`、`session`、`indexeddb`、`cache`、`opfs`、`service-workers`、`web-locks`、`inventory` | `includeValues: true` が明示的に渡されない限り、値は編集されます。
| `bbtr_forms` |フォームフィールドと送信 |デフォルトで編集される値 |
| `bbtr_framework` | React/Vue/Angular/Next スナップショット | `includeData`、`framework`、`limit` |
| `bbtr_security_audit` | 37 ルールのパッシブ監査 (`json` / `md`、20 言語) |証拠は常に隠蔽される |
| `bbtr_export_report` |オフライン HTML + Markdown レポート ファイルを書き込みます。抽出されたアーカイブ フォルダー内への書き込みを拒否します。

**リソース:** `bbtr://guide`、`bbtr://archive-format`、`bbtr://audit-rules`。
**プロンプト:** `security-review` および `session-debug` (どちらも `archive` および `lang` を使用します。応答言語はサポートされている 20 言語のいずれかです)。

完全なパラメータ テーブル、クライアント セットアップ、エージェント ワークフローの例、およびトラブルシューティング: [docs/MCP.md](docs/MCP.md) · [コーディング エージェント セットアップ](docs/CLIENTS.md)。

## リポジトリのレイアウト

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

## 開発とテスト

要件: Node.js 22+ (Node 26 で開発)。実行時の依存関係はありません。

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`、`extension-v71.test.cjs`、`extension-v81.test.cjs`、`extension-v82.test.cjs`、`worker-v7.test.cjs`: ノード VM/DOM モックでの拡張機能の動作 (実際の Chromium またはデバイスのテストではありません)。
- `tests/all-pages.test.cjs`: 空白アドレスの全ページ キャプチャ、起動時の新しい Chrome ウィンドウ、全ページのエクスポート、および MCP ローダー/監査/レポートの互換性。
- `tests/mcp.test.cjs`: アーカイブ ローダー、監査、レポート、20 言語、CLI、MCP サーバー (stdio)、および編集。
- `tests/pack.test.cjs`: リリース ZIP に 17 個の拡張ファイルのみが含まれていることを確認します。
- `tests/site.test.cjs`: 静的サイト リンク、メタ タグ、サイトマップ、サンプル レポート。
- `tests/helpers/fixtures.cjs`: 合成シークレットと豊富な 28 イベントのテスト アーカイブ。

パッケージ化スクリプトは、許可リストに登録された 17 個のファイルのみをバンドルし、欠落しているファイルや予期しないファイルがある場合は失敗します。 CI は ZIP を構築し、GitHub Pages をデプロイし、ZIP とチェックサムをタグ付き GitHub リリースに添付します。

## プライバシーとセキュリティ

- **テレメトリもバックエンドもありません。** 拡張機能はデータをどこにも送信しません。記録はブラウザローカルの IndexedDB に残ります。
- **アーカイブには機密データが含まれる場合があります。** デフォルトはオンです。共有する前に範囲を絞り、アーカイブを確認してください。
- **MCP/CLI はネットワーク アクセスを使用しません。** ローカル ファイルのみを読み取ります。レポートは、`--out` / `outPath` が明示的に指定された場合にのみ書き込まれます。
- **責任ある使用。** 書面でテストを許可された自分のサイトまたはターゲットのみ。 [PRIVACY.md](PRIVACY.md) および [SECURITY.md](SECURITY.md) を参照してください。

脆弱性を報告するには、公開問題を開く代わりに、GitHub リポジトリで [**セキュリティ] → [脆弱性を報告]** を使用してください。

## ライセンス

MIT — 著作権 (c) 2026 ByBrawe. [LICENSE](LICENSE)を参照してください。

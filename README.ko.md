# BBTR 웹 검사기

**포착. 검사합니다. 강하게 하다.**

[모든 언어](#언어) · [웹사이트](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [MCP 가이드](docs/MCP.md) · [코딩 에이전트 설정](docs/CLIENTS.md) · [릴리스](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [변경 로그](CHANGELOG.md) · [MIT 라이센스](LICENSE)

BBTR Web Inspector는 네트워크 트래픽, DOM, 저장소, 양식, 스크린샷, 프레임워크 상태 등 웹 세션을 **로컬로** 기록하는 Chrome 매니페스트 V3 확장 프로그램입니다. 번들로 제공되는 종속성 없는 **MCP 서버** 및 **감사 CLI**를 사용하면 AI 에이전트가 해당 아카이브를 오프라인으로 검사하고 **37개 규칙 수동 보안 감사**를 실행할 수 있습니다.

> **범위:** 귀하가 소유하고 있거나 명시적으로 테스트 승인을 받은 사이트에서만 사용하십시오. 이 도구는 수동적입니다. 요청을 재생하거나 어떤 것도 이용하지 않으며 제3자 계정에서 쿠키나 토큰을 수집/전송하지 않습니다. 감사 결과는 악용 가능성을 입증하지 않습니다. 수동으로 확인하세요.

## 내용물

- [언어](#언어)
- [하이라이트](#하이라이트)
- [설치](#설치)
- [확장 프로그램 사용](#확장-프로그램-사용)
- [캡처 모드](#캡처-모드)
- [아카이브 형식](#아카이브-형식)
- [수동적 보안 감사(CLI)](#수동적-보안-감사cli)
- [MCP 서버](#mcp-서버)
- [리포지토리 레이아웃](#저장소-레이아웃)
- [개발 및 테스트](#개발-및-테스트)
- [개인정보 보호 및 보안](#개인-정보-보호-및-보안)
- [라이센스](#특허)

## 하이라이트

- **4가지 캡처 모드** — **Light**, **Balanced**, **Deep** 및 기본 **Clone**. 모드는 행, 크기 및 시간 예산만 변경합니다. 21개의 기능 전환과 8개의 민감한 데이터 옵션이 독립적으로 유지됩니다.
- **선택적 프로젝트 주소** — 팝업 주소 필드는 비어 있는 상태로 시작됩니다. 모든 HTTP(S) 페이지와 탭을 기록하려면 공백으로 남겨두세요. 캡처를 해당 출처로 제한하려면 주소를 입력하세요.
- **새 Chrome 창에서 시작** — 기본 설정 옵션은 녹화가 시작될 때 새 Chrome 창을 열고 여기(또는 그 이상)에서 열린 HTTP(S) 탭이 자동으로 세션에 참여합니다.
- **포괄적인 세션 캡처** — HTTP(S) 요청, 가져오기/XHR 본문 및 헤더, WebSocket/SSE 이벤트, HAR 1.2 내보내기, DOM/HTML 스냅샷, 양식 필드 및 제출, localStorage/sessionStorage, 쿠키 플래그(선택적 값 포함), IndexedDB, 캐시 저장소, OPFS, 서비스 워커, 웹 잠금, 성능, 콘솔 및 오류 로그, 스크린샷.
- **프레임워크 가시성** — React, Vue 2/3 및 Angular 구성 요소 트리; `hookKinds`는 상태/참조/효과/콜백/메모를 분리합니다. Next.js 페이지 라우터 `#__NEXT_DATA__` 추출.
- **37가지 규칙 수동 보안 감사** — 클라이언트로의 비밀 유출, 브라우저에서 사용되는 LLM API 키, 혼합 콘텐츠, SRI/CSP 누락, 안전하지 않거나 과도한 쿠키, CORS 구성 오류, 캐시 가능한 민감한 응답, 비밀번호 양식, 노출된 스택 추적 및 정보 공개. 모든 증거는 가려져 있습니다. HTML, Markdown 또는 JSON으로 **20개 언어**로 보고서(영어 및 터키어로 전체 규칙 텍스트, 나머지 18개 언어에 대해서는 영어 규칙 설명이 포함된 현지화된 보고서 UI)
- **MCP 서버 및 코딩 에이전트 설정** — Node.js, stdio를 통한 JSON-RPC 2.0 이외의 종속성은 없습니다. 9개의 도구, 3개의 리소스, 2개의 프롬프트. `scripts/setup-mcp.mjs`는 Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline 및 Zed에 대한 준비된 구성을 인쇄하거나 작성합니다.
- **로컬 및 투명** — 백엔드, 광고, 분석 또는 원격 측정이 없습니다. 기록은 브라우저 로컬 IndexedDB에 있습니다. 아카이브는 로컬 ZIP 파일로 내보내집니다.

## 설치

### 1. 크롬 확장 프로그램

릴리스 ZIP에는 17개의 확장 파일(`manifest.json` 및 확장 스크립트)만 포함되어 있습니다. MCP 서버, CLI 및 테스트는 저장소에 유지됩니다.

1. [최신 ZIP을 다운로드](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest)(또는 [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) 직접)하고 `SHA256SUMS.txt`로 확인하세요.
2. ZIP을 추출하세요. `BBTR-Web-Inspector-8.3.0/` 폴더가 포함되어 있습니다.
3. Chrome에서 `chrome://extensions`를 열고 오른쪽 상단에서 **개발자 모드**를 활성화합니다.
4. **압축해제된 파일 로드**를 클릭하고 추출된 폴더를 선택하세요. 확장 프로그램 아이콘을 도구 모음에 고정하세요.

리포지토리를 복제한 경우 동일한 방식으로 `extension/` 폴더를 로드할 수 있습니다. Chrome 웹 스토어 배포가 없습니다.

### 2. MCP 서버 및 CLI

- **Node.js 22 이상**(`node --version`)이 필요합니다. 다른 종속성은 없습니다. `npm install`는 필요하지 않습니다.
- 저장소를 복제하거나 릴리스 ZIP을 다운로드하십시오.

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- 코딩 에이전트에 대한 구성을 생성합니다(`--write`를 추가하여 프로젝트 로컬 파일 생성/병합):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- 모든 클라이언트에 대해서는 [docs/CLIENTS.md](docs/CLIENTS.md)를, 서버 참조에 대해서는 [docs/MCP.md](docs/MCP.md)를, 다른 언어의 README에 대해서는 [Languages](#언어)를 참조하세요.

## 언어

읽어보기 번역: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). 웹사이트 번역은 다음에서 제공됩니다. [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/ko/).

## 확장 프로그램 사용

1. 툴바에서 **BBTR 웹 검사기** 아이콘을 클릭하세요.
2. **프로젝트 주소(선택 사항)**는 비어 있는 상태로 시작됩니다. 브라우저에 모든 HTTP(S) 페이지를 기록하려면 공백으로 남겨두세요. 특정 사이트로 캡처를 제한하려면 주소(예: `https://staging.example.com`)를 입력하세요. 필요한 경우 **추가 프로젝트 주소(선택 사항)** 아래에 한 줄에 하나씩 원본을 추가합니다.
3. **캡처 모드**를 선택하고 **캡처 범위** 아래의 옵션을 검토하세요. 기본 모드는 **Clone**이며 8가지 중요 옵션이 기본적으로 켜져 있습니다.
4. **녹화 시작 시 새 Chrome 창 열기**가 기본적으로 선택되어 있습니다. **녹화 시작**을 클릭하면 새 Chrome 창이 열립니다. 해당 탭이나 이후 HTTP(S) 탭에서 연 페이지가 기록됩니다. 기존 탭에서 계속 작업하려면 선택을 취소하세요. 녹화 중에 **이 탭의 스크린샷 캡처**를 사용하여 현재 탭의 스크린샷을 첨부할 수 있습니다.
5. **녹화 중지**를 클릭합니다. **세션 아카이브** 목록에서 **Download ZIP**을 사용하여 아카이브를 다운로드합니다. **삭제**는 로컬 녹음을 제거합니다. 모든 페이지 세션은 **모든 페이지**로 나열됩니다.

> 위의 팝업 레이블은 가독성을 위해 현지화되었습니다. 라이브 팝업 UI는 현재 터키어 라벨과 함께 제공됩니다.

**대규모 세션.** 세션이 이벤트 또는 크기 임계값을 초과하면 확장 프로그램에서 다운로드 페이지(`parts.html`)를 엽니다. 여기에서 단일 ZIP을 다운로드하고, `showDirectoryPicker`를 지원하는 브라우저의 폴더에 부품과 `index.json`를 쓰거나, 파일을 순차적으로 다운로드할 수 있습니다. 폴더 부분을 MCP 서버/CLI가 읽을 수 있는 하나의 ZIP64 아카이브로 병합하려면:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**민감한 데이터 경고:** 민감한 옵션이 활성화되면(복제를 포함한 모든 모드의 기본값) 아카이브에 일반 텍스트 쿠키 및 토큰 값, 저장소/IndexedDB 레코드, 양식 값, 프레임워크 상태, 원시 HTML 및 HTTP/WebSocket/SSE 헤더 및 본문이 포함될 수 있습니다. 필요하지 않은 것은 끄고, 자신의 프로젝트에만 아카이브를 사용하고, 신뢰하지 않는 사람들과 공유하지 마세요. MCP 도구는 읽을 때 기본적으로 민감한 값을 수정합니다. 원시 아카이브 파일에는 해당 보호 기능이 없습니다.

## 캡처 모드

모드는 제한과 시간 초과만 변경합니다. 기능 토글(21개의 부울 옵션)과 8개의 민감한 옵션은 모든 모드에서 독립적으로 유지됩니다.

| 모드 | | 인덱스DB | DOM HTML/노드 | 프레임워크 | 시간 초과 |
| --- | --- | --- | --- | --- | --- |
| 빛 | 빠른 저자원 캡처 | DB 15개 · 디버그 행 60개 | 150KB/800 | 구성 요소 60개 · 후크 12개 · 다음 데이터 30KB | 3000ms |
| 균형잡힌 | 일상적인 개발 및 디버깅 | DB 40개 · 디버그 행 120개 | 300KB / 1200 | 구성 요소 120개 · 후크 25개 · 다음 데이터 60KB | 5000ms |
| 깊은 | 복잡한 SPA 및 데이터가 많은 페이지 | DB 50개 · 디버그 행 160개 | 400KB / 1600 | 구성 요소 180개 · 후크 40개 · 다음 데이터 100KB | 7000ms |
| 복제 **(기본값)** | 가장 완벽한 아카이브 | DB 60개 · 디버그 행 200개 | 500KB/2000 | 구성 요소 240개 · 후크 50개 · 다음 데이터 160KB | 10000ms |

추가 예산(IndexedDB 행, 캐시 스토리지, OPFS, 프레임워크 스냅샷 간격)은 `extension/core.js`의 `CAPTURE_MODES` 테이블에 정의되고 `tests/extension-v82.test.cjs`에 의해 확인됩니다.

**21가지 기능 옵션::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8개의 민감한 옵션(기본값):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## 아카이브 형식

확장 프로그램(또는 추출된 폴더 형식)으로 다운로드한 ZIP에는 다음이 포함됩니다.

| 입장 | 내용 |
| --- | --- |
| `session.json` | 세션 ID, 출처, 시간 범위, 캡처 모드, 옵션, 프레임워크 정보, 카테고리 요약 |
| `summary.json` | 이벤트 수, 요청/오류 통계, 중앙값 및 p95 타이밍 |
| `events.json` | 모든 이벤트(카테고리, 종류, 타임스탬프, 탭, 데이터) |
| `report.html` | 대화형 BBTR 뷰어 또는 뷰어를 사용할 수 없는 경우 스크립트가 필요 없는 이스케이프된 정적 보고서 |
| `ANALYSIS.md` | 마크다운 세션 분석(민감한 데이터 경고 포함) |
| `network.har` | HAR 1.2(WebSocket/SSE `_bbtrRealtime` 항목 포함) |
| `categories/<category>.json` | 카테고리별 이벤트(폴백 로딩으로 사용) |
| `screenshots/<event-id>.png` | 스크린샷(이벤트의 데이터 URL에서 추출) |

빈 주소 필드로 시작된 모든 페이지 세션은 `origin: null` 및 `origins: []`를 `session.json`에 저장합니다. MCP 아카이브 로더는 이 형태를 허용합니다. 로더는 ZIP(ZIP64를 포함하여 저장 + 수축) 및 폴더 아카이브를 읽고, `categories/*.json`로 대체할 수 있으며, CRC/크기를 확인하고, 안전하지 않은 이름과 암호화된 항목을 거부하고, 아카이브를 디스크에 **절대 추출하지 않습니다**.

## 수동적 보안 감사(CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| 옵션 | 가치 | 기본값 |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | 보고서 파일 경로(상위 폴더가 생성됨) | 표준 출력으로 인쇄 |
| `--fail-on` | 결과가 이 심각도 이상인 경우 `2` 코드로 종료 | 떨어져 |
| `--help`, `-h` / `--version`, `-v` | 도움말/버전 | — |

**종료 코드:** `0` 성공, `1` 오류(잘못된 인수, 누락/손상된 아카이브), `2` `--fail-on` 임계값 초과.

**언어:** 20개 언어 코드와 `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`와 같은 로케일 별칭. 영어와 터키어에는 완전히 번역된 규칙 제목, 설명, 권장 사항 및 제한 사항이 포함됩니다. 다른 18개 언어는 보고서 제목, 테이블 헤더, 심각도 레이블, 요약 레이블 및 RTL 방향(아랍어, 페르시아어)을 현지화합니다. 규칙 설명 및 제한 사항은 영어로 대체됩니다. [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages)를 참조하세요.

**37개 규칙 그룹:**

- **비밀 및 LLM:** HTML의 비밀, 요청 헤더/본문, 응답 본문, URL, 저장소 값/키 및 프레임워크 상태. 브라우저 및 브라우저 측 LLM API 트래픽에서 사용되는 LLM 공급자 API 키. 수명이 길고 누락된 `exp` 또는 `alg=none` JWT.
- **헤더 및 브라우저 정책:** CORS `*` + 자격 증명, CORS `null` 원본 + 자격 증명, `Cache-Control: no-store` 없이 캐시 가능한 민감한/인증된 응답, 약한/누락된 CSP, 누락된 보안 헤더, 누락된 SRI, `noopener` 없는 `target="_blank"`, 서버 배너.
- **전송 보안:** 혼합 콘텐츠(활성/수동/요청), HTTP 양식 대상, HTTP 페이지의 비밀번호 필드, GET으로 제출된 자격 증명 필드, 교차 출처를 게시하는 비밀번호 양식, 안전하지 않은 출처.
- **쿠키:** Secure, HttpOnly, SameSite, `SameSite=None`, 지나치게 광범위한 상위 도메인 범위 지정 및 `__Host-`/`__Secure-` 접두사 위반이 누락되었습니다.
- **정보 공개:** 공개 소스 맵 및 `sourceMappingURL` 참조, 응답의 스택/SQL/디버그 오류, 중요한 파일 또는 백업 요청(`.env`, `.git`, 구성, 덤프).

전체 규칙 목록은 `mcp/lib/audit.mjs` 내부의 `RULES`에 있으며 MCP 리소스 `bbtr://audit-rules`로도 노출됩니다. 모든 증거는 가려져 있습니다. 원시 비밀, 쿠키 및 토큰은 보고서에 기록되지 않습니다. HTML 보고서는 스크립트가 없고 이스케이프 처리되었으며 자체 포함되어 있으며 `Content-Security-Policy`로 보호됩니다.

**제한 사항:** 감사는 수동적이고 경험적입니다. 확장 프로그램이 캡처한 내용만 볼 수 있습니다. 기본 문서 HTTP 응답 헤더는 일반적으로 캡처되지 않습니다(`curl` 또는 DevTools를 사용하여 누락된 헤더 결과 확인). HTML 검사는 캡처된 HTML 스냅샷에 대한 정규식 기반입니다. 조사 결과는 악용 가능성을 입증하지 않습니다.

## MCP 서버

`mcp/server.mjs`는 stdio를 통해 개행으로 구분된 JSON-RPC 2.0을 사용하는 종속성 없는 MCP 서버입니다. 프로토콜 버전: `2025-06-18`(기본값), `2025-03-26`, `2024-11-05`. 아카이브 경로는 `BBTR_ARCHIVE_DIR`에 대해 절대적이거나 상대적일 수 있습니다(기본값: 서버 작업 디렉터리).

클라이언트 구성 예시(Claude Code / Cursor `.mcp.json` 스타일):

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

**9가지 도구:**

| 도구 | 그것이 하는 일 | 메모 |
| --- | --- | --- |
| `bbtr_open_archive` | 세션 메타데이터, 출처, 시간 범위, 모드, 옵션, 민감한 데이터 플래그, 프레임워크, 카테고리, 파일 | 여기서 시작하세요 |
| `bbtr_query_events` | 카테고리/종류/탭/시간/텍스트별로 필터링된 페이지가 매겨진 이벤트 | 원시 이벤트 데이터(로컬 분석) |
| `bbtr_search` | 이벤트 전체에 대한 전체 텍스트 검색 | 콤팩트 매치 |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | 민감한 헤더 값과 URL 매개변수는 수정됩니다. 신체에는 `includeBodies: true`가 필요합니다 |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | `includeValues: true`가 명시적으로 전달되지 않으면 값이 수정됩니다. |
| `bbtr_forms` | 양식 필드 및 제출 | 기본적으로 수정된 값 |
| `bbtr_framework` | React/Vue/Angular/Next 스냅샷 | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | 37규칙 패시브 감사(`json` / `md`, 20개 언어) | 증거는 항상 가려져 있습니다 |
| `bbtr_export_report` | 오프라인 HTML + Markdown 보고서 파일 작성 | 추출된 아카이브 폴더 내부에 쓰기를 거부합니다 |

**자원:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**프롬프트:** `security-review` 및 `session-debug`(둘 다 `archive` 및 `lang`를 사용합니다. 응답 언어는 지원되는 20개 언어 중 하나일 수 있습니다.)

전체 매개변수 테이블, 클라이언트 설정, 예제 에이전트 워크플로 및 문제 해결: [docs/MCP.md](docs/MCP.md) · [코딩 에이전트 설정](docs/CLIENTS.md).

## 저장소 레이아웃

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

## 개발 및 테스트

요구 사항: Node.js 22+(Node 26에서 개발). 런타임 종속성이 없습니다.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: Node VM/DOM 모의에서의 확장 동작(실제 Chromium 또는 장치 테스트 아님)
- `tests/all-pages.test.cjs`: 빈 주소 모든 페이지 캡처, 시작 시 새 Chrome 창, 모든 페이지 내보내기 및 MCP 로더/감사/보고서 호환성.
- `tests/mcp.test.cjs`: 아카이브 로더, 감사, 보고서, 20개 언어, CLI, MCP 서버(stdio) 및 수정.
- `tests/pack.test.cjs`: 릴리스 ZIP에 17개의 확장 파일만 포함되어 있는지 확인합니다.
- `tests/site.test.cjs`: 정적 사이트 링크, 메타 태그, 사이트맵 및 샘플 보고서.
- `tests/helpers/fixtures.cjs`: 합성 비밀과 풍부한 28개 이벤트 테스트 아카이브.

패키징 스크립트는 허용 목록에 있는 17개의 파일만 번들링하며 누락되거나 예상치 못한 파일에서는 실패합니다. CI는 ZIP을 빌드하고 GitHub 페이지를 배포하며 태그가 지정된 GitHub 릴리스에 ZIP 및 체크섬을 첨부합니다.

## 개인 정보 보호 및 보안

- **원격 측정 없음, 백엔드 없음.** 확장 프로그램은 아무데도 데이터를 보내지 않습니다. 기록은 브라우저 로컬 IndexedDB에 유지됩니다.
- **아카이브에는 민감한 데이터가 포함될 수 있습니다.** 기본값은 켜져 있습니다. 공유하기 전에 범위를 좁히고 아카이브를 검토하세요.
- **MCP/CLI는 네트워크 액세스를 사용하지 않습니다.** 로컬 파일만 읽습니다. 보고서는 `--out` / `outPath`가 명시적으로 제공되는 경우에만 작성됩니다.
- **책임 있는 사용.** 서면으로 테스트 승인을 받은 자체 사이트나 대상만 사용하십시오. [PRIVACY.md](PRIVACY.md) 및 [SECURITY.md](SECURITY.md)를 참조하세요.

취약점 보고서의 경우 공개 문제를 여는 대신 GitHub 저장소의 **보안 → 취약점 보고**를 사용하세요.

## 특허

MIT — 저작권 (c) 2026 ByBrawe. [LICENSE](LICENSE)를 참조하세요.

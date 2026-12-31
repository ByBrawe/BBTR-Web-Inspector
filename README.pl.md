# Inspektor sieciowy BBTR

**Schwytać. Sprawdzać. Stwardnieć.**

[Wszystkie języki](#języki) · [Strona internetowa](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Przewodnik MCP](docs/MCP.md) · [Konfiguracja agenta kodującego](docs/CLIENTS.md) · [Wersje](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Dziennik zmian](CHANGELOG.md) · [Licencja MIT](LICENSE)

BBTR Web Inspector to rozszerzenie Chrome Manifest V3, które rejestruje sesję internetową **lokalnie**: ruch sieciowy, DOM, pamięć, formularze, zrzuty ekranu i stan struktury. Dołączony, wolny od zależności **serwer MCP** i **CLI audytu** umożliwiają agentom AI sprawdzanie tych archiwów w trybie offline i przeprowadzanie **37-regułowego audytu pasywnego**.

> **Zakres:** Używaj wyłącznie w witrynach, których jesteś właścicielem lub do których testowania masz wyraźne upoważnienie. Narzędzie jest pasywne: nie odtwarza żądań, nie wykorzystuje niczego ani nie zbiera/nie przesyła plików cookie ani tokenów z kont osób trzecich. Ustalenia audytu nie dowodzą możliwości wykorzystania; zweryfikuj je ręcznie.

## Zawartość

- [Języki](#języki)
- [Najważniejsze](#przegląd-najważniejszych-wydarzeń)
- [Instalacja](#instalacja)
- [Korzystanie z rozszerzenia](#korzystanie-z-rozszerzenia)
- [Tryby przechwytywania](#tryby-przechwytywania)
- [Format archiwum](#format-archiwum)
- [Audyt bezpieczeństwa pasywnego (CLI)](#audyt-bezpieczeństwa-pasywnego-cli)
- [Serwer MCP](#serwer-mpk)
- [Układ repozytorium](#układ-repozytorium)
- [Rozwój i testy](#rozwój-i-testy)
- [Prywatność i bezpieczeństwo](#prywatność-i-bezpieczeństwo)
- [Licencja](#licencja)

## Przegląd najważniejszych wydarzeń

- **4 tryby przechwytywania** — **Jasny**, **Zrównoważony**, **Głęboki** i domyślny **Klon**. Tryby zmieniają tylko budżety wierszy, rozmiaru i czasu; 21 przełączników funkcji i 8 opcji dotyczących wrażliwych danych pozostaje niezależnych.
- **Opcjonalny adres projektu** — pola adresu w wyskakującym okienku zaczynają się puste. Pozostaw je puste, aby zarejestrować wszystkie strony i karty HTTP(S); wprowadź adresy, aby ograniczyć przechwytywanie do tych źródeł.
- **Rozpocznij w nowym oknie Chrome** — opcja domyślnie włączona otwiera nowe okno Chrome po rozpoczęciu nagrywania, a karty HTTP(S) otwarte w tym oknie (lub nowsze) automatycznie dołączają do sesji.
- **Kompleksowe przechwytywanie sesji** — żądania HTTP(S), treści i nagłówki fetch/XHR, zdarzenia WebSocket/SSE, eksport HAR 1.2, migawki DOM/HTML, pola formularzy i przesłania, localStorage/sessionStorage, flagi plików cookie (z wartościami opcjonalnymi), IndexedDB, pamięć podręczna, OPFS, Service Workers, blokady sieciowe, wydajność, logi konsoli i błędów, zrzuty ekranu.
- **Widoczność frameworka** — Drzewa komponentów React, Vue 2/3 i Angular; `hookKinds` oddziela stan/ref/efekt/wywołanie zwrotne/notatkę; Ekstrakcja Next.js Pages Router `#__NEXT_DATA__`.
- **Audyt bezpieczeństwa pasywnego na podstawie 37 reguł** — wyciek tajemnic do klienta, klucze API LLM używane z przeglądarki, mieszana zawartość, brak SRI/CSP, niezabezpieczone lub nadmierne pliki cookie, błędne konfiguracje CORS, wrażliwe odpowiedzi przechowywane w pamięci podręcznej, formularze haseł, ujawnione ślady stosu i ujawnienie informacji. Wszystkie dowody są zamaskowane; raporty w **20 językach** w formacie HTML, Markdown lub JSON (pełny tekst reguł w języku angielskim i tureckim, zlokalizowany interfejs raportów z angielskimi opisami reguł dla pozostałych 18).
- **Konfiguracja serwera MCP i agenta kodującego** — zero zależności poza Node.js, JSON-RPC 2.0 przez stdio. 9 narzędzi, 3 zasoby, 2 podpowiedzi. `scripts/setup-mcp.mjs` drukuje lub zapisuje gotowe konfiguracje dla Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline i Zed.
- **Lokalne i przejrzyste** — bez backendu, reklam, analiz i telemetrii. Nagrania są dostępne w lokalnej bazie danych IndexedDB w przeglądarce; archiwa są eksportowane jako lokalne pliki ZIP.

## Instalacja

### 1. Rozszerzenie do Chrome

Wydanie ZIP zawiera tylko 17 plików rozszerzeń (`manifest.json` i skrypty rozszerzeń); serwer MCP, CLI i testy pozostają w repozytorium.

1. [Pobierz najnowszy plik ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (lub bezpośrednio [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip)) i zweryfikuj go za pomocą `SHA256SUMS.txt`.
2. Wyodrębnij ZIP. Zawiera folder `BBTR-Web-Inspector-8.3.0/`.
3. Otwórz `chrome://extensions` w przeglądarce Chrome i włącz **Tryb programisty** w prawym górnym rogu.
4. Kliknij **Załaduj rozpakowane** i wybierz wyodrębniony folder. Przypnij ikonę rozszerzenia do paska narzędzi.

Jeśli sklonowałeś repozytorium, możesz załadować folder `extension/` w ten sam sposób. Nie ma dystrybucji Chrome Web Store.

### 2. Serwer MCP i CLI

- Wymaga **Node.js 22 lub nowszego** (`node --version`). Nie ma innych zależności; `npm install` nie jest potrzebny.
- Sklonuj repozytorium lub pobierz wersję ZIP:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Wygeneruj konfigurację dla swojego agenta kodującego (dodaj `--write`, aby utworzyć/scalić pliki lokalne projektu):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Zobacz [docs/CLIENTS.md](docs/CLIENTS.md) dla każdego klienta, [docs/MCP.md](docs/MCP.md) dla odniesienia do serwera i [Języki](#języki) dla README w innych językach.

## Języki

PRZECZYTAJ tłumaczenia: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Tłumaczenia stron internetowych są dostępne pod adresem [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/pl/).

## Korzystanie z rozszerzenia

1. Kliknij ikonę **BBTR Web Inspector** na pasku narzędzi.
2. **Adres projektu (opcjonalnie)** zaczyna się pusty. Pozostaw to pole puste, aby rejestrować wszystkie strony HTTP(S) w przeglądarce. Aby ograniczyć przechwytywanie do określonych witryn, wprowadź adres (np. `https://staging.example.com`); w razie potrzeby dodaj więcej źródeł, po jednym w wierszu, w obszarze **Dodatkowe adresy projektu (opcjonalnie)**.
3. Wybierz **tryb przechwytywania** i przejrzyj opcje w sekcji **Zakres przechwytywania**. Domyślnym trybem jest **Klonuj**, a 8 wrażliwych opcji jest domyślnie włączonych.
4. Domyślnie zaznaczona jest opcja **Otwórz nowe okno Chrome po rozpoczęciu nagrywania**. Kliknięcie **Rozpocznij nagrywanie** otwiera nowe okno Chrome; strony, które otwierasz w tych lub późniejszych zakładkach HTTP(S), są rejestrowane. Odznacz tę opcję, aby kontynuować pracę w istniejących kartach. Podczas nagrywania możesz użyć opcji **Zrób zrzut ekranu tej karty**, aby załączyć zrzut ekranu bieżącej karty.
5. Kliknij **Zatrzymaj nagrywanie**. Na liście **Archiwum sesji** użyj opcji **Pobierz ZIP**, aby pobrać archiwum; **Usuń** usuwa nagranie lokalne. Sesje obejmujące wszystkie strony są wymienione jako **Wszystkie strony**.

> Powyższe etykiety wyskakujących okienek są zlokalizowane w celu zapewnienia czytelności; wyskakujący interfejs użytkownika na żywo jest obecnie dostarczany z tureckimi etykietami.

**Duże sesje.** Kiedy sesja przekracza próg zdarzenia lub rozmiaru, rozszerzenie otwiera stronę pobierania (`parts.html`). Stamtąd możesz pobrać pojedynczy plik ZIP, zapisać części i `index.json` w folderze w przeglądarkach obsługujących `showDirectoryPicker` lub pobrać pliki sekwencyjnie. Aby połączyć części folderów w jedno archiwum ZIP64, które może odczytać serwer MCP/CLI:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Ostrzeżenie o wrażliwych danych:** po włączeniu wrażliwych opcji (domyślnie w każdym trybie, w tym w trybie Klonowania), archiwum może zawierać pliki cookie i wartości tokenów w postaci zwykłego tekstu, rekordy pamięci masowej/IndexedDB, wartości formularzy, stan struktury, nieprzetworzone nagłówki i treści HTML oraz HTTP/WebSocket/SSE. Wyłącz to, czego nie potrzebujesz, wykorzystuj archiwa tylko do własnych projektów i nie udostępniaj ich osobom, którym nie ufasz. Narzędzia MCP domyślnie redagują wrażliwe wartości podczas odczytu; surowy plik archiwum nie ma takiej ochrony.

## Tryby przechwytywania

Tryby zmieniają tylko limity i limity czasu. Przełączniki funkcji (21 opcji boolowskich) i 8 wrażliwych opcji pozostają niezależne w każdym trybie.

| Tryb | Najlepsze dla | Indeksowana baza danych | DOM HTML / węzły | Ramy | Limit czasu |
| --- | --- | --- | --- | --- | --- |
| Światło | Szybkie przechwytywanie przy niewielkich zasobach | 15 baz danych · 60 wierszy debugowania | 150 KB / 800 | 60 elementów · 12 haków · Następne dane 30 KB | 3000 ms |
| Zrównoważony | Codzienny rozwój i debugowanie | 40 baz danych · 120 wierszy debugowania | 300 KB / 1200 | 120 elementów · 25 haków · Następne dane 60 KB | 5000 ms |
| Głęboko | Złożone SPA i strony z dużą ilością danych | 50 baz danych · 160 wierszy debugowania | 400 KB / 1600 | 180 elementów · 40 haków · Następne dane 100 KB | 7000 ms |
| Klon **(domyślnie)** | Najbardziej kompletne archiwum | 60 baz danych · 200 wierszy debugowania | 500 KB / 2000 | 240 elementów · 50 haków · Następne dane 160 KB | 10000 ms |

Dodatkowe budżety (wiersze IndexedDB, pamięć podręczna, OPFS, interwał migawki frameworku) są zdefiniowane w tabeli `CAPTURE_MODES` w `extension/core.js` i weryfikowane przez `tests/extension-v82.test.cjs`.

**21 opcji funkcji::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 czułych opcji (domyślnie włączone):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Format archiwum

Plik ZIP pobrany przez rozszerzenie (lub wyodrębniony formularz folderu) zawiera:

| Wpis | Treść |
| --- | --- |
| `session.json` | Identyfikator sesji, pochodzenie, zakres czasu, tryb przechwytywania, opcje, informacje o strukturze, podsumowanie kategorii |
| `summary.json` | Liczba zdarzeń, statystyki żądań/błędów, mediana i czasy p95 |
| `events.json` | Wszystkie zdarzenia (kategoria, rodzaj, znacznik czasu, zakładka, dane) |
| `report.html` | Interaktywna przeglądarka BBTR lub raport statyczny bez skryptów, gdy przeglądarka jest niedostępna |
| `ANALYSIS.md` | Analiza sesji Markdown (w tym ostrzeżenie o wrażliwych danych) |
| `network.har` | HAR 1.2 (z wpisami WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Zdarzenia według kategorii (używane jako rezerwowe ładowanie) |
| `screenshots/<event-id>.png` | Zrzuty ekranu (wyciągnięte z adresów URL danych w zdarzeniach) |

Sesje obejmujące wszystkie strony rozpoczęte z pustymi polami adresowymi przechowującymi `origin: null` i `origins: []` w `session.json`; moduł ładujący archiwum MCP akceptuje ten kształt. Program ładujący odczytuje archiwa ZIP (store + deflate, w tym ZIP64) i foldery, może powrócić do `categories/*.json`, sprawdza CRC/rozmiary, odrzuca niebezpieczne nazwy i zaszyfrowane wpisy oraz **nigdy nie wyodrębnia** archiwów na dysk.

## Audyt bezpieczeństwa pasywnego (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Opcja | Wartości | Domyślne |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Ścieżka pliku raportu (tworzone są foldery nadrzędne) | wydrukuj na standardowe wyjście |
| `--fail-on` | Wyjdź z kodem `2`, jeśli jakikolwiek wynik ma poziom ważności lub wyższy | wyłączone |
| `--help`, `-h` / `--version`, `-v` | Pomoc / wersja | — |

**Kody wyjścia:** sukces `0`, błąd `1` (nieprawidłowy argument, brakujące/uszkodzone archiwum), przekroczono próg `2` `--fail-on`.

**Języki:** 20 kodów języków plus aliasy regionalne, takie jak `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. W języku angielskim i tureckim znajdują się w pełni przetłumaczone tytuły zasad, opisy, zalecenia i ograniczenia. Pozostałe 18 języków lokalizuje nagłówki raportów, nagłówki tabel, etykiety ważności, etykiety podsumowań i kierunek RTL (arabski, perski); opisy reguł i ograniczenia odnoszą się do języka angielskiego. Zobacz [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Grupy 37 zasad:**

- **Sekrety i LLM:** sekrety w HTML, nagłówki/treści żądań, treści odpowiedzi, adresy URL, wartości/klucze przechowywania i stan struktury; Klucze API dostawcy LLM używane z przeglądarki i ruchu LLM API po stronie przeglądarki; długowieczne, brakujące JWT `exp` lub `alg=none`.
- **Nagłówki i zasady przeglądarki:** CORS `*` + dane uwierzytelniające, CORS `null` pochodzenie + dane uwierzytelniające, wrażliwe/uwierzytelnione odpowiedzi z możliwością buforowania bez `Cache-Control: no-store`, słaby/brakujący CSP, brakujące nagłówki zabezpieczeń, brak SRI, `target="_blank"` bez `noopener`, banery serwera.
- **Bezpieczeństwo transportu:** treść mieszana (aktywna/pasywna/żądanie), cele formularzy HTTP, pola haseł na stronach HTTP, pola danych uwierzytelniających przesłane za pomocą GET, formularze haseł wysyłające dane z różnych źródeł, niepewne źródła.
- **Pliki cookie:** brak zabezpieczeń, HttpOnly, SameSite, `SameSite=None`, zbyt szeroki zakres domeny nadrzędnej i naruszenia prefiksów `__Host-`/`__Secure-`.
- **Ujawnianie informacji:** publiczne mapy źródeł i odniesienia do `sourceMappingURL`, błędy stosu/SQL/debugowania w odpowiedziach, wrażliwe pliki lub żądania kopii zapasowych (`.env`, `.git`, konfiguracje, zrzuty).

Pełna lista reguł znajduje się w `RULES` wewnątrz `mcp/lib/audit.mjs` i jest również widoczna jako zasób MCP `bbtr://audit-rules`. Wszystkie dowody są zamaskowane; Surowe klucze tajne, pliki cookie i tokeny nigdy nie są zapisywane w raportach. Raporty HTML nie zawierają skryptów, są niezależne i chronione przez `Content-Security-Policy`.

**Ograniczenia:** Audyt jest pasywny i heurystyczny. Widzi tylko to, co przechwyciło rozszerzenie; nagłówki odpowiedzi HTTP dokumentu głównego zwykle nie są przechwytywane (potwierdź brakujące nagłówki za pomocą `curl` lub DevTools). Kontrole HTML opierają się na wyrażeniach regularnych w przechwyconej migawce HTML. Wyniki nie potwierdzają możliwości wykorzystania.

## Serwer MPK

`mcp/server.mjs` to wolny od zależności serwer MCP posługujący się językiem JSON-RPC 2.0 rozdzielanym znakami nowej linii przez stdio. Wersje protokołu: `2025-06-18` (domyślnie), `2025-03-26`, `2024-11-05`. Ścieżki archiwów mogą być bezwzględne lub względne w stosunku do `BBTR_ARCHIVE_DIR` (domyślnie: katalog roboczy serwera).

Przykładowa konfiguracja klienta (styl Claude Code / Cursor `.mcp.json`):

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

**9 narzędzi:**

| Narzędzie | Co to robi | Notatki |
| --- | --- | --- |
| `bbtr_open_archive` | Metadane sesji, pochodzenie, zakres czasu, tryb, opcje, flagi danych wrażliwych, struktury, kategorie, pliki | Zacznij tutaj |
| `bbtr_query_events` | Paginowane wydarzenia filtrowane według kategorii/rodzaju/zakładki/czasu/tekstu | Surowe dane o zdarzeniach (analiza lokalna) |
| `bbtr_search` | Wyszukiwanie pełnotekstowe w wydarzeniach | Kompaktowe zapałki |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Wrażliwe wartości nagłówka i parametry adresu URL są redagowane; ciała potrzebują `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Wartości są redagowane, chyba że `includeValues: true` zostanie jawnie przekazane |
| `bbtr_forms` | Pola formularzy i zgłoszenia | Wartości domyślnie zredagowane |
| `bbtr_framework` | Reaguj/Vue/Angular/Następne migawki | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Audyt pasywny składający się z 37 reguł (`json` / `md`, 20 języków) | Dowody zawsze zamaskowane |
| `bbtr_export_report` | Zapisuje pliki raportów offline HTML + Markdown | Odmawia zapisu w wyodrębnionym folderze archiwum |

**Zasoby:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Podpowiedzi:** `security-review` i `session-debug` (oba obsługują `archive` i `lang`; językiem odpowiedzi może być dowolny z 20 obsługiwanych języków).

Pełne tabele parametrów, konfiguracja klienta, przykładowy przebieg pracy agenta i rozwiązywanie problemów: [docs/MCP.md](docs/MCP.md) · [konfiguracja agenta kodującego](docs/CLIENTS.md).

## Układ repozytorium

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

## Rozwój i testy

Wymagania: Node.js 22+ (opracowany na Node 26). Brak zależności wykonawczych.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: zachowanie rozszerzenia w próbach Node VM/DOM (nie prawdziwe testy Chromium lub urządzenia).
- `tests/all-pages.test.cjs`: przechwytywanie wszystkich stron z pustym adresem, nowe okno Chrome przy uruchomieniu, eksport wszystkich stron i kompatybilność modułu ładującego/audytu/raportu MCP.
- `tests/mcp.test.cjs`: moduł ładujący archiwum, audyt, raporty, 20 języków, CLI, serwer MCP (stdio) i redakcja.
- `tests/pack.test.cjs`: sprawdza, czy wersja ZIP zawiera tylko 17 plików rozszerzeń.
- `tests/site.test.cjs`: statyczne linki do witryn, metatagi, mapa witryny i przykładowe raporty.
- `tests/helpers/fixtures.cjs`: syntetyczne sekrety i bogate archiwum testów zawierające 28 zdarzeń.

Skrypt pakujący pakuje tylko 17 plików z listy dozwolonych i kończy się niepowodzeniem w przypadku brakujących lub nieoczekiwanych plików. CI tworzy plik ZIP, wdraża strony GitHub i dołącza plik ZIP oraz sumę kontrolną do oznaczonych wydań GitHub.

## Prywatność i bezpieczeństwo

- **Brak telemetrii, brak backendu.** Rozszerzenie nie wysyła danych donikąd. Nagrania pozostają w lokalnej bazie danych IndexedDB w przeglądarce.
- **Archiwa mogą zawierać wrażliwe dane.** Wartości domyślne są włączone; zawęź zakres i przejrzyj archiwum przed udostępnieniem.
- **MCP/CLI nie korzystają z dostępu do sieci.** Odczytują tylko pliki lokalne; raporty są zapisywane tylko wtedy, gdy wyraźnie podano `--out` / `outPath`.
- **Odpowiedzialne użytkowanie.** Tylko własne witryny lub cele, do testowania których masz pisemne upoważnienie. Zobacz [PRIVACY.md](PRIVACY.md) i [SECURITY.md](SECURITY.md).

Aby uzyskać raporty o lukach w zabezpieczeniach, zamiast otwierać problem publiczny, użyj opcji **Bezpieczeństwo → Zgłoś lukę** w repozytorium GitHub.

## Licencja

MIT — Prawa autorskie (c) 2026 ByBrawe. Zobacz [LICENSE](LICENSE).

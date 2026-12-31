# Inspector web BBTR

**Captura. Inspeccionar. Endurecer.**

[Todos los idiomas](#idiomas) · [Sitio web](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Guía MCP](docs/MCP.md) · [Configuración del agente de codificación](docs/CLIENTS.md) · [Lanzamientos](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Registro de cambios](CHANGELOG.md) · [Licencia MIT](LICENSE)

BBTR Web Inspector es una extensión de Chrome Manifest V3 que registra una sesión web **localmente**: tráfico de red, DOM, almacenamiento, formularios, capturas de pantalla y estado del marco. Su **servidor MCP** sin dependencia incluido y su **CLI de auditoría** permiten a los agentes de IA inspeccionar esos archivos sin conexión y ejecutar una **auditoría de seguridad pasiva de 37 reglas**.

> **Alcance:** Úselo solo en sitios de su propiedad o que estén explícitamente autorizados para realizar pruebas. La herramienta es pasiva: no reproduce solicitudes, no explota nada ni recopila/transfiere cookies o tokens de cuentas de terceros. Los resultados de la auditoría no prueban la explotabilidad; verificarlos manualmente.

## Contenido

- [Idiomas](#idiomas)
- [Aspectos destacados](#reflejos)
- [Instalación](#instalación)
- [Usando la extensión](#usando-la-extensión)
- [Modos de captura](#modos-de-captura)
- [Formato de archivo](#formato-de-archivo)
- [Auditoría de seguridad pasiva (CLI)](#auditoría-de-seguridad-pasiva-cli)
- [Servidor MCP](#servidor-mcp)
- [Diseño del repositorio](#diseño-del-repositorio)
- [Desarrollo y pruebas](#desarrollo-y-pruebas)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Licencia](#licencia)

## Reflejos

- **4 modos de captura**: **Ligero**, **Equilibrado**, **Profundo** y el predeterminado **Clonar**. Los modos cambian sólo los presupuestos de fila, tamaño y tiempo; 21 alternancias de funciones y 8 opciones de datos confidenciales permanecen independientes.
- **Dirección de proyecto opcional**: los campos de dirección emergente comienzan vacíos. Déjelos en blanco para registrar todas las páginas y pestañas HTTP(S); introduzca direcciones para limitar la captura a esos orígenes.
- **Comenzar en una nueva ventana de Chrome**: la opción predeterminada abre una nueva ventana de Chrome cuando comienza la grabación, y las pestañas HTTP(S) abiertas allí (o más tarde) se unen a la sesión automáticamente.
- **Captura de sesión completa**: solicitudes HTTP(S), cuerpos y encabezados de recuperación/XHR, eventos WebSocket/SSE, exportación HAR 1.2, instantánea DOM/HTML, campos y envíos de formulario, almacenamiento local/almacenamiento de sesiones, indicadores de cookies (con valores opcionales), IndexedDB, almacenamiento en caché, OPFS, trabajadores de servicios, bloqueos web, rendimiento, registros de errores y de consola, capturas de pantalla.
- **Visibilidad del marco**: árboles de componentes React, Vue 2/3 y Angular; `hookKinds` separa estado/ref/efecto/devolución de llamada/memo; Extracción `#__NEXT_DATA__` del enrutador de páginas Next.js.
- **Auditoría de seguridad pasiva de 37 reglas**: secretos filtrados al cliente, claves API LLM utilizadas desde el navegador, contenido mixto, SRI/CSP faltantes, cookies inseguras o demasiado amplias, configuraciones incorrectas de CORS, respuestas confidenciales almacenables en caché, formularios de contraseña, seguimientos de pila expuestos y divulgación de información. Toda la evidencia está enmascarada; informes en **20 idiomas** como HTML, Markdown o JSON (texto completo de la regla en inglés y turco, interfaz de usuario de informe localizada con descripciones de las reglas en inglés para los otros 18).
- **Configuración del servidor MCP y agente de codificación**: cero dependencias más allá de Node.js, JSON-RPC 2.0 sobre stdio. 9 herramientas, 3 recursos, 2 indicaciones. `scripts/setup-mcp.mjs` imprime o escribe configuraciones listas para Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline y Zed.
- **Local y transparente**: sin backend, anuncios, análisis ni telemetría. Las grabaciones se guardan en IndexedDB local del navegador; Los archivos se exportan como archivos ZIP locales.

## Instalación

### 1. Extensión de Chrome

El ZIP de lanzamiento contiene sólo los 17 archivos de extensión (`manifest.json` y scripts de extensión); el servidor MCP, la CLI y las pruebas permanecen en el repositorio.

1. [Descargue el último ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (o [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) directamente) y verifíquelo con `SHA256SUMS.txt`.
2. Extrae el ZIP. Contiene una carpeta `BBTR-Web-Inspector-8.3.0/`.
3. Abra `chrome://extensions` en Chrome y habilite **Modo de desarrollador** en la esquina superior derecha.
4. Haga clic en **Cargar descomprimido** y seleccione la carpeta extraída. Fije el icono de la extensión a su barra de herramientas.

Si clonó el repositorio, puede cargar la carpeta `extension/` de la misma manera. No existe una distribución de Chrome Web Store.

### 2. Servidor MCP y CLI

- Requiere **Node.js 22 o posterior** (`node --version`). No hay otras dependencias; `npm install` no es necesario.
- Clona el repositorio o descarga el ZIP de la versión:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Genere una configuración para su agente de codificación (agregue `--write` para crear/fusionar archivos locales del proyecto):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Consulte [docs/CLIENTS.md](docs/CLIENTS.md) para cada cliente, [docs/MCP.md](docs/MCP.md) para la referencia del servidor y [Idiomas](#idiomas) para el archivo README en otros idiomas.

## Idiomas

Léame traducciones: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Las traducciones del sitio web están disponibles en [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/es/).

## Usando la extensión

1. Haga clic en el icono **BBTR Web Inspector** en la barra de herramientas.
2. **Dirección del proyecto (opcional)** comienza vacía. Déjelo en blanco para registrar todas las páginas HTTP(S) en el navegador. Para limitar la captura a sitios específicos, ingrese una dirección (por ejemplo, `https://staging.example.com`); agregue más orígenes, uno por línea, en **Direcciones de proyectos adicionales (opcional)** si es necesario.
3. Elija un **modo de captura** y revise las opciones en **Alcance de captura**. El modo predeterminado es **Clonar** y las 8 opciones sensibles están activadas de forma predeterminada.
4. **Abrir una nueva ventana de Chrome cuando comience la grabación** está marcado de forma predeterminada. Al hacer clic en **Iniciar grabación** se abre una nueva ventana de Chrome; Se registran las páginas que abre allí o en pestañas HTTP(S) posteriores. Desmárquelo para seguir trabajando en sus pestañas existentes. Durante la grabación, puede utilizar **Capturar una captura de pantalla de esta pestaña** para adjuntar una captura de pantalla de la pestaña actual.
5. Haga clic en **Detener grabación**. En la lista **Archivo de sesión**, utilice **Descargar ZIP** para descargar el archivo; **Eliminar** elimina la grabación local. Las sesiones de todas las páginas aparecen como **Todas las páginas**.

> Las etiquetas emergentes anteriores están traducidas para facilitar la lectura; La interfaz de usuario emergente en vivo actualmente se envía con etiquetas turcas.

**Sesiones grandes.** Cuando una sesión excede el umbral de evento o tamaño, la extensión abre su página de descarga (`parts.html`). Desde allí puede descargar un único ZIP, escribir partes y `index.json` en una carpeta en navegadores que admitan `showDirectoryPicker` o descargar archivos secuencialmente. Para fusionar partes de una carpeta en un archivo ZIP64 que el servidor MCP/CLI pueda leer:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Advertencia de datos confidenciales:** Con las opciones confidenciales habilitadas (el valor predeterminado en todos los modos, incluido Clonar), el archivo puede contener cookies de texto sin formato y valores de token, registros de almacenamiento/IndexedDB, valores de formulario, estado del marco, HTML sin formato y encabezados y cuerpos HTTP/WebSocket/SSE. Desactiva lo que no necesites, utiliza archivos sólo para tus propios proyectos y no los compartas con personas en las que no confías. Las herramientas MCP redactan valores confidenciales de forma predeterminada al leer; el archivo sin formato no tiene esa protección.

## Modos de captura

Los modos cambian solo los límites y los tiempos de espera. Las funciones alternan (21 opciones booleanas) y las 8 opciones sensibles permanecen independientes en cada modo.

| Modo | Lo mejor para | DB indexado | DOM HTML/nodos | Marco | Tiempo de espera |
| --- | --- | --- | --- | --- | --- |
| Luz | Capturas rápidas y con pocos recursos | 15 bases de datos · 60 filas de depuración | 150 KB / 800 | 60 componentes · 12 ganchos · Datos siguientes 30 KB | 3000 ms |
| Equilibrado | Desarrollo y depuración diarios | 40 bases de datos · 120 filas de depuración | 300 KB / 1200 | 120 componentes · 25 ganchos · Datos siguientes 60 KB | 5000 ms |
| Profundo | SPA complejos y páginas con gran cantidad de datos | 50 bases de datos · 160 filas de depuración | 400 KB / 1600 | 180 componentes · 40 ganchos · Datos siguientes 100 KB | 7000 ms |
| Clonar **(predeterminado)** | Archivo más completo | 60 bases de datos · 200 filas de depuración | 500 KB / 2000 | 240 componentes · 50 ganchos · Datos siguientes 160 KB | 10000 ms |

Los presupuestos adicionales (filas IndexedDB, almacenamiento en caché, OPFS, intervalo de instantáneas del marco) se definen en la tabla `CAPTURE_MODES` en `extension/core.js` y `tests/extension-v82.test.cjs` los verifica.

**21 opciones de funciones::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 opciones sensibles (activadas por defecto):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Formato de archivo

El ZIP descargado por la extensión (o su formato de carpeta extraída) contiene:

| Entrada | Contenido |
| --- | --- |
| `session.json` | ID de sesión, origen(es), rango de tiempo, modo de captura, opciones, información del marco, resumen de categoría |
| `summary.json` | Recuentos de eventos, estadísticas de solicitudes/errores, mediana y tiempos de p95 |
| `events.json` | Todos los eventos (categoría, tipo, marca de tiempo, pestaña, datos) |
| `report.html` | Visor BBTR interactivo o informe estático de escape sin secuencias de comandos cuando el visor no está disponible |
| `ANALYSIS.md` | Análisis de sesión de rebajas (incluida advertencia de datos confidenciales) |
| `network.har` | HAR 1.2 (con entradas WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Eventos por categoría (utilizados como respaldo de carga) |
| `screenshots/<event-id>.png` | Capturas de pantalla (extraídas de URL de datos en eventos) |

Las sesiones de todas las páginas iniciadas con campos de dirección en blanco almacenan `origin: null` y `origins: []` en `session.json`; el cargador de archivos MCP acepta esta forma. El cargador lee archivos ZIP (almacenar + desinflar, incluido ZIP64) y carpetas, puede recurrir a `categories/*.json`, valida CRC/tamaños, rechaza nombres no seguros y entradas cifradas y **nunca extrae** archivos al disco.

## Auditoría de seguridad pasiva (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Opción | Valores | Predeterminado |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Ruta del archivo del informe (se crean las carpetas principales) | imprimir en salida estándar |
| `--fail-on` | Salga con el código `2` si algún hallazgo es igual o superior a esta gravedad | apagado |
| `--help`, `-h` / `--version`, `-v` | Ayuda/versión | — |

**Códigos de salida:** éxito de `0`, error de `1` (argumento no válido, archivo faltante/dañado), umbral de `2` `--fail-on` cruzado.

**Idiomas:** 20 códigos de idioma más alias de configuración regional como `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. El inglés y el turco incluyen títulos de reglas, descripciones, recomendaciones y limitaciones completamente traducidos. Los otros 18 idiomas localizan encabezados de informes, encabezados de tablas, etiquetas de gravedad, etiquetas de resumen y dirección RTL (árabe, persa); Las descripciones y limitaciones de las reglas vuelven al inglés. Ver [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Grupos de las 37 reglas:**

- **Secretos y LLM:** secretos en HTML, encabezados/cuerpos de solicitud, cuerpos de respuesta, URL, valores/claves de almacenamiento y estado del marco; Claves API del proveedor de LLM utilizadas desde el navegador y el tráfico de API de LLM del lado del navegador; JWT `exp` o `alg=none` desaparecidos y de larga duración.
- **Encabezados y política del navegador:** CORS `*` + credenciales, origen CORS `null` + credenciales, respuestas confidenciales/autenticadas almacenables en caché sin `Cache-Control: no-store`, CSP débil/faltante, encabezados de seguridad faltantes, SRI faltante, `target="_blank"` sin `noopener`, pancartas del servidor.
- **Seguridad de transporte:** contenido mixto (activo/pasivo/solicitud), destinos de formulario HTTP, campos de contraseña en páginas HTTP, campos de credenciales enviados con GET, formularios de contraseña que publican orígenes cruzados, orígenes inseguros.
- **Cookies:** faltan Secure, HttpOnly, SameSite, `SameSite=None`, alcance de dominio principal demasiado amplio e infracciones de prefijos `__Host-`/`__Secure-`.
- **Divulgación de información:** mapas de fuentes públicas y referencias de `sourceMappingURL`, errores de pila/SQL/depuración en respuestas, archivos confidenciales o solicitudes de respaldo (`.env`, `.git`, configuraciones, volcados).

La lista completa de reglas se encuentra en `RULES` dentro de `mcp/lib/audit.mjs` y también está expuesta como el recurso MCP `bbtr://audit-rules`. Toda la evidencia está enmascarada; Los secretos sin procesar, las cookies y los tokens nunca se escriben en los informes. Los informes HTML no tienen secuencias de comandos, tienen escapes, son autónomos y están protegidos por un `Content-Security-Policy`.

**Limitaciones:** La auditoría es pasiva y heurística. Sólo ve lo que capturó la extensión; Los encabezados de respuesta HTTP del documento principal generalmente no se capturan (confirme los hallazgos de encabezados faltantes con `curl` o DevTools). Las comprobaciones de HTML se basan en expresiones regulares sobre la instantánea HTML capturada. Los hallazgos no prueban la explotabilidad.

## servidor MCP

`mcp/server.mjs` es un servidor MCP libre de dependencias que habla JSON-RPC 2.0 delimitado por nuevas líneas sobre stdio. Versiones de protocolo: `2025-06-18` (predeterminado), `2025-03-26`, `2024-11-05`. Las rutas de archivo pueden ser absolutas o relativas a `BBTR_ARCHIVE_DIR` (predeterminado: el directorio de trabajo del servidor).

Ejemplo de configuración de cliente (Código Claude/estilo Cursor `.mcp.json`):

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

**9 herramientas:**

| Herramienta | Qué hace | Notas |
| --- | --- | --- |
| `bbtr_open_archive` | Metadatos de sesión, origen(es), rango de tiempo, modo, opciones, indicadores de datos confidenciales, marcos, categorías, archivos | Comience aquí |
| `bbtr_query_events` | Eventos paginados filtrados por categoría/tipo/pestaña/hora/texto | Datos brutos del evento (análisis local) |
| `bbtr_search` | Búsqueda de texto completo entre eventos | Partidos compactos |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Los valores de encabezado confidenciales y los parámetros de URL están redactados; los cuerpos necesitan `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Los valores se redactan a menos que `includeValues: true` se pase explícitamente |
| `bbtr_forms` | Campos de formulario y envíos | Valores redactados por defecto |
| `bbtr_framework` | Reaccionar/Vue/Angular/Siguientes instantáneas | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Auditoría pasiva de 37 reglas (`json` / `md`, 20 idiomas) | Pruebas siempre enmascaradas |
| `bbtr_export_report` | Escribe archivos de informes HTML + Markdown sin conexión | Se niega a escribir dentro de una carpeta de archivo extraído |

**Recursos:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Indicaciones:** `security-review` y `session-debug` (ambos aceptan `archive` y `lang`; el idioma de respuesta puede ser cualquiera de los 20 idiomas admitidos).

Tablas de parámetros completas, configuración del cliente, un ejemplo de flujo de trabajo del agente y solución de problemas: [docs/MCP.md](docs/MCP.md) · [configuración del agente de codificación](docs/CLIENTS.md).

## Diseño del repositorio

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

## Desarrollo y pruebas

Requisito: Node.js 22+ (desarrollado en Node 26). Sin dependencias de tiempo de ejecución.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: comportamiento de extensión en simulaciones de Node VM/DOM (no pruebas reales de Chromium o de dispositivo).
- `tests/all-pages.test.cjs`: captura de todas las páginas con direcciones en blanco, nueva ventana de Chrome al inicio, exportación de todas las páginas y compatibilidad con cargador/auditoría/reporte MCP.
- `tests/mcp.test.cjs`: cargador de archivos, auditoría, informes, 20 idiomas, CLI, servidor MCP (stdio) y redacción.
- `tests/pack.test.cjs`: verifica que el ZIP de la versión contenga solo los 17 archivos de extensión.
- `tests/site.test.cjs`: enlaces a sitios estáticos, metaetiquetas, mapas del sitio e informes de muestra.
- `tests/helpers/fixtures.cjs`: secretos sintéticos y un rico archivo de pruebas de 28 eventos.

El script de empaquetado solo incluye los 17 archivos permitidos y falla cuando faltan archivos o son inesperados. CI crea el ZIP, implementa páginas de GitHub y adjunta el ZIP y la suma de comprobación a las versiones de GitHub etiquetadas.

## Privacidad y seguridad

- **Sin telemetría, sin backend.** La extensión no envía datos a ninguna parte. Las grabaciones permanecen en IndexedDB local del navegador.
- **Los archivos pueden contener datos confidenciales.** Los valores predeterminados están activados; reduzca el alcance y revise el archivo antes de compartirlo.
- **MCP/CLI no utiliza acceso a la red.** Solo leen archivos locales; Los informes se escriben solo cuando `--out` / `outPath` se proporciona explícitamente.
- **Uso responsable.** Sólo sus propios sitios u objetivos están autorizados por escrito a probar. Consulte [PRIVACY.md](PRIVACY.md) y [SECURITY.md](SECURITY.md).

Para informes de vulnerabilidad, utilice **Seguridad → Informar una vulnerabilidad** en el repositorio de GitHub en lugar de abrir una incidencia pública.

## Licencia

MIT — Copyright (c) 2026 ByBrawe. Ver [LICENSE](LICENSE).

# Inspetor Web BBTR

**Capturar. Inspecionar. Endurecer.**

[Todos os idiomas](#idiomas) · [Site](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Guia MCP](docs/MCP.md) · [Configuração do agente de codificação](docs/CLIENTS.md) · [Lançamentos](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Registro de alterações](CHANGELOG.md) · [Licença MIT](LICENSE)

BBTR Web Inspector é uma extensão do Chrome Manifest V3 que registra uma sessão da web **localmente**: tráfego de rede, DOM, armazenamento, formulários, capturas de tela e estado da estrutura. Seu **servidor MCP** livre de dependências e **CLI de auditoria** permitem que os agentes de IA inspecionem esses arquivos off-line e executem uma **auditoria de segurança passiva com 37 regras**.

> **Escopo:** Use somente em sites de sua propriedade ou que estejam explicitamente autorizados a testar. A ferramenta é passiva: ela não reproduz solicitações, não explora nada, nem coleta/transfere cookies ou tokens de contas de terceiros. As conclusões da auditoria não comprovam a explorabilidade; verificá-los manualmente.

## Conteúdo

- [Idiomas](#idiomas)
- [Destaques](#destaques)
- [Instalação](#instalação)
- [Usando a extensão](#usando-a-extensão)
- [Modos de captura](#modos-de-captura)
- [Formato de arquivo](#formato-de-arquivo)
- [Auditoria de segurança passiva (CLI)](#auditoria-de-segurança-passiva-cli)
- [servidor MCP](#servidor-mcp)
- [Layout do repositório](#layout-do-repositório)
- [Desenvolvimento e testes](#desenvolvimento-e-testes)
- [Privacidade e segurança](#privacidade-e-segurança)
- [Licença](#licença)

## Destaques

- **4 modos de captura** — **Leve**, **Equilibrado**, **Profundo** e o padrão **Clone**. Os modos alteram apenas os orçamentos de linha, tamanho e tempo; 21 alternâncias de recursos e 8 opções de dados confidenciais permanecem independentes.
- **Endereço opcional do projeto** — os campos de endereço pop-up começam vazios. Deixe-os em branco para registrar todas as páginas e guias HTTP(S); insira endereços para limitar a captura a essas origens.
- **Iniciar em uma nova janela do Chrome** — a opção padrão abre uma nova janela do Chrome quando a gravação é iniciada, e as guias HTTP(S) abertas lá (ou posteriormente) ingressam na sessão automaticamente.
- **Captura de sessão abrangente** — solicitações HTTP(S), corpos e cabeçalhos de busca/XHR, eventos WebSocket/SSE, exportação HAR 1.2, snapshot DOM/HTML, campos de formulário e envios, localStorage/sessionStorage, sinalizadores de cookies (com valores opcionais), IndexedDB, armazenamento em cache, OPFS, Service Workers, Web Locks, desempenho, console e logs de erros, capturas de tela.
- **Visibilidade do framework** — Árvores de componentes React, Vue 2/3 e Angular; `hookKinds` separa estado/ref/efeito/retorno de chamada/memorando; Extração do roteador de páginas Next.js `#__NEXT_DATA__`.
- **Auditoria de segurança passiva de 37 regras** — vazamento de segredos para o cliente, chaves de API LLM usadas no navegador, conteúdo misto, SRI/CSP ausente, cookies inseguros ou muito amplos, configurações incorretas de CORS, respostas confidenciais armazenáveis ​​em cache, formulários de senha, rastreamentos de pilha expostos e divulgação de informações. Todas as evidências são mascaradas; relatórios em **20 idiomas** como HTML, Markdown ou JSON (texto completo das regras em inglês e turco, UI de relatório localizada com descrições de regras em inglês para os outros 18).
- **Configuração do servidor MCP e do agente de codificação** — zero dependências além do Node.js, JSON-RPC 2.0 sobre stdio. 9 ferramentas, 3 recursos, 2 prompts. `scripts/setup-mcp.mjs` imprime ou grava configurações prontas para Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline e Zed.
- **Local e transparente** — sem back-end, anúncios, análises ou telemetria. As gravações ficam no IndexedDB local do navegador; os arquivos são exportados como arquivos ZIP locais.

## Instalação

### 1. Extensão do Chrome

O ZIP de lançamento contém apenas os 17 arquivos de extensão (`manifest.json` e scripts de extensão); o servidor MCP, CLI e testes permanecem no repositório.

1. [Baixe o ZIP mais recente](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (ou [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) diretamente) e verifique-o com `SHA256SUMS.txt`.
2. Extraia o ZIP. Ele contém uma pasta `BBTR-Web-Inspector-8.3.0/`.
3. Abra o `chrome://extensions` no Chrome e ative o **Modo de desenvolvedor** no canto superior direito.
4. Clique em **Carregar descompactado** e selecione a pasta extraída. Fixe o ícone da extensão na sua barra de ferramentas.

Se você clonou o repositório, poderá carregar a pasta `extension/` da mesma maneira. Não há distribuição da Chrome Web Store.

### 2. Servidor MCP e CLI

- Requer **Node.js 22 ou mais recente** (`node --version`). Não há outras dependências; `npm install` não é necessário.
- Clone o repositório ou baixe o ZIP de lançamento:

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Gere uma configuração para seu agente de codificação (adicione `--write` para criar/mesclar arquivos locais do projeto):

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Consulte [docs/CLIENTS.md](docs/CLIENTS.md) para cada cliente, [docs/MCP.md](docs/MCP.md) para a referência do servidor e [Idiomas](#idiomas) para o README em outros idiomas.

## Idiomas

Traduções README: [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). As traduções do site estão disponíveis em [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/pt/).

## Usando a extensão

1. Clique no ícone **BBTR Web Inspector** na barra de ferramentas.
2. **Endereço do projeto (opcional)** começa vazio. Deixe em branco para registrar todas as páginas HTTP(S) no navegador. Para limitar a captura a sites específicos, insira um endereço (por exemplo, `https://staging.example.com`); adicione mais origens, uma por linha, em **Endereços de projeto adicionais (opcional)** se necessário.
3. Escolha um **modo de captura** e revise as opções em **Escopo de captura**. O modo padrão é **Clone** e as 8 opções sensíveis estão ativadas por padrão.
4. **Abrir uma nova janela do Chrome quando a gravação começar** está marcado por padrão. Clicar em **Iniciar gravação** abre uma nova janela do Chrome; as páginas que você abre lá ou em guias HTTP(S) posteriores são registradas. Desmarque para continuar trabalhando nas guias existentes. Durante a gravação, você pode usar **Capturar uma captura de tela desta guia** para anexar uma captura de tela da guia atual.
5. Clique em **Parar gravação**. Na lista **Arquivo da sessão**, use **Baixar ZIP** para baixar o arquivo; **Excluir** remove a gravação local. As sessões de todas as páginas são listadas como **Todas as páginas**.

> Os rótulos pop-up acima estão localizados para facilitar a leitura; a interface pop-up ao vivo atualmente vem com rótulos turcos.

**Sessões grandes.** Quando uma sessão excede o limite de evento ou tamanho, a extensão abre sua página de download (`parts.html`). A partir daí você pode baixar um único ZIP, gravar partes e `index.json` em uma pasta em navegadores que suportam `showDirectoryPicker` ou baixar arquivos sequencialmente. Para mesclar partes da pasta em um arquivo ZIP64 que o servidor MCP/CLI possa ler:

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Aviso de dados confidenciais:** Com opções confidenciais ativadas (o padrão em todos os modos, incluindo Clone), o arquivo pode conter cookies de texto simples e valores de token, registros de armazenamento/IndexedDB, valores de formulário, estado da estrutura, HTML bruto e cabeçalhos e corpos HTTP/WebSocket/SSE. Desligue o que não precisa, use arquivos apenas para seus próprios projetos e não os compartilhe com pessoas em quem você não confia. As ferramentas MCP editam valores confidenciais por padrão durante a leitura; o arquivo bruto não tem essa proteção.

## Modos de captura

Os modos alteram apenas limites e tempos limite. Alternadores de recursos (21 opções booleanas) e as 8 opções sensíveis permanecem independentes em todos os modos.

| Modo | Melhor para | IndexadoDB | DOM HTML / nós | Estrutura | Tempo limite |
| --- | --- | --- | --- | --- | --- |
| Luz | Capturas rápidas e com poucos recursos | 15 bancos de dados · 60 linhas de depuração | 150KB/800 | 60 componentes · 12 ganchos · Próximos dados 30 KB | 3000ms |
| Equilibrado | Desenvolvimento e depuração diários | 40 bancos de dados · 120 linhas de depuração | 300KB/1200 | 120 componentes · 25 ganchos · Próximos dados 60 KB | 5000ms |
| Profundo | SPAs complexos e páginas com muitos dados | 50 bancos de dados · 160 linhas de depuração | 400KB/1600 | 180 componentes · 40 ganchos · Próximos dados 100 KB | 7000ms |
| Clonar **(padrão)** | Arquivo mais completo | 60 bancos de dados · 200 linhas de depuração | 500KB/2000 | 240 componentes · 50 ganchos · Próximos dados 160 KB | 10.000ms |

Orçamentos adicionais (linhas IndexedDB, armazenamento em cache, OPFS, intervalo de snapshot da estrutura) são definidos na tabela `CAPTURE_MODES` em `extension/core.js` e verificados por `tests/extension-v82.test.cjs`.

**21 opções de recursos::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 opções sensíveis (ativado por padrão):** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Formato de arquivo

O ZIP baixado pela extensão (ou sua pasta extraída) contém:

| Entrada | Conteúdo |
| --- | --- |
| `session.json` | ID da sessão, origem(ões), intervalo de tempo, modo de captura, opções, informações da estrutura, resumo da categoria |
| `summary.json` | Contagens de eventos, estatísticas de solicitação/erro, mediana e tempos p95 |
| `events.json` | Todos os eventos (categoria, tipo, carimbo de data/hora, guia, dados) |
| `report.html` | Visualizador BBTR interativo ou um relatório estático com escape sem script quando o visualizador não está disponível |
| `ANALYSIS.md` | Análise de sessão de redução (incluindo aviso de dados confidenciais) |
| `network.har` | HAR 1.2 (com entradas WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Eventos por categoria (usados ​​como substituto de carregamento) |
| `screenshots/<event-id>.png` | Capturas de tela (extraídas de URLs de dados em eventos) |

Sessões de todas as páginas iniciadas com campos de endereço em branco armazenam `origin: null` e `origins: []` em `session.json`; o carregador de arquivo MCP aceita esse formato. O carregador lê ZIP (armazenar + esvaziar, incluindo ZIP64) e arquivos de pasta, pode recorrer ao `categories/*.json`, valida CRC/tamanhos, rejeita nomes inseguros e entradas criptografadas e **nunca extrai** arquivos para o disco.

## Auditoria de segurança passiva (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Opção | Valores | Padrão |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Caminho do arquivo de relatório (pastas pai são criadas) | imprimir em saída padrão |
| `--fail-on` | Saia com o código `2` se alguma descoberta for igual ou superior a esta gravidade | desligado |
| `--help`, `-h` / `--version`, `-v` | Ajuda/versão | — |

**Códigos de saída:** `0` bem-sucedido, erro `1` (argumento inválido, arquivo ausente/corrompido), `2` Limite de `--fail-on` ultrapassado.

**Idiomas:** 20 códigos de idioma mais aliases de localidade, como `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. Inglês e turco incluem títulos de regras, descrições, recomendações e limitações totalmente traduzidos. Os outros 18 idiomas localizam títulos de relatórios, cabeçalhos de tabelas, rótulos de gravidade, rótulos de resumo e direção RTL (árabe, persa); as descrições e limitações das regras voltam ao inglês. Consulte [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Grupos das 37 regras:**

- **Segredos e LLM:** segredos em HTML, cabeçalhos/corpos de solicitação, corpos de resposta, URLs, valores/chaves de armazenamento e estado da estrutura; Chaves de API do provedor LLM usadas no navegador e no tráfego da API LLM do lado do navegador; JWTs `exp` ou `alg=none` ausentes e de longa duração.
- **Cabeçalhos e política do navegador:** CORS `*` + credenciais, origem CORS `null` + credenciais, respostas sensíveis/autenticadas armazenáveis ​​em cache sem `Cache-Control: no-store`, CSP fraco/ausente, cabeçalhos de segurança ausentes, SRI ausente, `target="_blank"` sem `noopener`, banners de servidor.
- **Segurança de transporte:** conteúdo misto (ativo/passivo/solicitação), destinos de formulário HTTP, campos de senha em páginas HTTP, campos de credenciais enviados com GET, formulários de senha postando origens cruzadas e origens inseguras.
- **Cookies:** ausência de Secure, HttpOnly, SameSite, `SameSite=None`, escopo de domínio pai excessivamente amplo e violações de prefixo `__Host-`/`__Secure-`.
- **Divulgação de informações:** mapas de origem pública e referências `sourceMappingURL`, erros de pilha/SQL/depuração em respostas, arquivos confidenciais ou solicitações de backup (`.env`, `.git`, configurações, dumps).

A lista completa de regras reside em `RULES` dentro de `mcp/lib/audit.mjs` e também é exposta como o recurso MCP `bbtr://audit-rules`. Todas as evidências são mascaradas; segredos brutos, cookies e tokens nunca são gravados em relatórios. Os relatórios HTML são livres de script, com escape, independentes e protegidos por um `Content-Security-Policy`.

**Limitações:** A auditoria é passiva e heurística. Ele vê apenas o que a extensão capturou; Os cabeçalhos de resposta HTTP do documento principal geralmente não são capturados (confirme as descobertas de cabeçalho ausente com `curl` ou DevTools). As verificações de HTML são baseadas em regex no instantâneo HTML capturado. As descobertas não comprovam a explorabilidade.

## Servidor MCP

`mcp/server.mjs` é um servidor MCP livre de dependência que fala JSON-RPC 2.0 delimitado por nova linha sobre stdio. Versões do protocolo: `2025-06-18` (padrão), `2025-03-26`, `2024-11-05`. Os caminhos de arquivo podem ser absolutos ou relativos ao `BBTR_ARCHIVE_DIR` (padrão: o diretório de trabalho do servidor).

Exemplo de configuração do cliente (estilo Claude Code / Cursor `.mcp.json`):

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

**9 ferramentas:**

| Ferramenta | O que faz | Notas |
| --- | --- | --- |
| `bbtr_open_archive` | Metadados de sessão, origem(ões), intervalo de tempo, modo, opções, sinalizadores de dados confidenciais, estruturas, categorias, arquivos | Comece aqui |
| `bbtr_query_events` | Eventos paginados filtrados por categoria/tipo/guia/hora/texto | Dados brutos de eventos (análise local) |
| `bbtr_search` | Pesquisa de texto completo em eventos | Partidas compactas |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Valores de cabeçalho sensíveis e parâmetros de URL são editados; corpos precisam de `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Os valores são editados, a menos que `includeValues: true` seja passado explicitamente |
| `bbtr_forms` | Campos de formulário e envios | Valores redigidos por padrão |
| `bbtr_framework` | Instantâneos React/Vue/Angular/Próximos | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Auditoria passiva de 37 regras (`json` / `md`, 20 idiomas) | Evidências sempre mascaradas |
| `bbtr_export_report` | Grava arquivos de relatório HTML + Markdown offline | Recusa-se a escrever dentro de uma pasta de arquivo extraída |

**Recursos:** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Indicações:** `security-review` e `session-debug` (ambos aceitam `archive` e `lang`; o idioma de resposta pode ser qualquer um dos 20 idiomas suportados).

Tabelas completas de parâmetros, configuração do cliente, exemplo de fluxo de trabalho do agente e solução de problemas: [docs/MCP.md](docs/MCP.md) · [configuração do agente de codificação](docs/CLIENTS.md).

## Layout do repositório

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

## Desenvolvimento e testes

Requisito: Node.js 22+ (desenvolvido no Node 26). Sem dependências de tempo de execução.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs`: comportamento de extensão em simulações de Node VM/DOM (não testes reais de Chromium ou de dispositivo).
- `tests/all-pages.test.cjs`: captura de todas as páginas com endereço em branco, nova janela do Chrome na inicialização, exportação de todas as páginas e compatibilidade com carregador/auditoria/relatório MCP.
- `tests/mcp.test.cjs`: carregador de arquivos, auditoria, relatórios, 20 idiomas, CLI, servidor MCP (stdio) e redação.
- `tests/pack.test.cjs`: verifica se o ZIP de lançamento contém apenas os 17 arquivos de extensão.
- `tests/site.test.cjs`: links de sites estáticos, meta tags, mapa do site e exemplos de relatórios.
- `tests/helpers/fixtures.cjs`: segredos sintéticos e um rico arquivo de testes de 28 eventos.

O script de empacotamento agrupa apenas os 17 arquivos listados como permitidos e falha em arquivos ausentes ou inesperados. CI constrói o ZIP, implanta GitHub Pages e anexa o ZIP e a soma de verificação às versões marcadas do GitHub.

## Privacidade e segurança

- **Sem telemetria, sem back-end.** A extensão não envia dados para lugar nenhum. As gravações permanecem no IndexedDB local do navegador.
- **Arquivos podem conter dados confidenciais.** Os padrões estão ativados; restrinja o escopo e revise o arquivo antes de compartilhar.
- **MCP/CLI não usam acesso à rede.** Eles leem apenas arquivos locais; os relatórios são gravados somente quando `--out` / `outPath` é fornecido explicitamente.
- **Uso responsável.** Somente seus próprios sites ou destinos que você está autorizado por escrito a testar. Consulte [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).

Para relatórios de vulnerabilidade, use **Segurança → Reportar uma vulnerabilidade** no repositório GitHub em vez de abrir um problema público.

## Licença

MIT – Copyright (c) 2026 ByBrawe. Consulte [LICENSE](LICENSE).

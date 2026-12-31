# Inspecteur Web BBTR

**Capturer. Inspecter. Durcir.**

[Toutes les langues](#langues) · [Site Web](https://bybrawe.github.io/BBTR-Web-Inspector/en/) · [Guide MCP](docs/MCP.md) · [Configuration de l'agent de codage](docs/CLIENTS.md) · [Versions](https://github.com/ByBrawe/BBTR-Web-Inspector/releases) · [Journal des modifications](CHANGELOG.md) · [Licence MIT](LICENSE)

BBTR Web Inspector est une extension Chrome Manifest V3 qui enregistre une session Web **localement** : trafic réseau, DOM, stockage, formulaires, captures d'écran et état du framework. Son **serveur MCP** sans dépendance et sa **CLI d'audit** permettent aux agents d'IA d'inspecter ces archives hors ligne et d'exécuter un **audit de sécurité passif à 37 règles**.

> **Portée :** Utilisez uniquement sur les sites que vous possédez ou que vous êtes explicitement autorisé à tester. L'outil est passif : il ne rejoue pas les requêtes, n'exploite rien, et ne récolte/transfère pas de cookies ou de jetons de comptes tiers. Les résultats de l'audit ne prouvent pas l'exploitabilité ; vérifiez-les manuellement.

## Contenu

- [Langues](#langues)
- [Faits saillants](#points-forts)
- [Installation](#installation)
- [Utilisation de l'extension](#utiliser-lextension)
- [Modes de capture](#modes-de-capture)
- [Format d'archive](#format-darchives)
- [Audit de sécurité passif (CLI)](#audit-de-sécurité-passif-cli)
- [Serveur MCP](#serveur-mcp)
- [Disposition du référentiel](#disposition-du-référentiel)
- [Développement et tests](#développement-et-tests)
- [Confidentialité et sécurité](#confidentialité-et-sécurité)
- [Licence](#licence)

## Points forts

- **4 modes de capture** : **Léger**, **Équilibré**, **Profond** et **Clone** par défaut. Les modes modifient uniquement les budgets de lignes, de taille et de temps ; 21 fonctionnalités et 8 options de données sensibles restent indépendantes.
- **Adresse du projet facultative** — les champs d'adresse contextuels commencent vides. Laissez-les vides pour enregistrer toutes les pages et onglets HTTP(S) ; saisissez des adresses pour limiter la capture à ces origines.
- **Démarrer dans une nouvelle fenêtre Chrome** : l'option activée par défaut ouvre une nouvelle fenêtre Chrome lorsque l'enregistrement démarre et les onglets HTTP(S) ouverts ici (ou ultérieurement) rejoignent automatiquement la session.
- **Capture complète de session** — Requêtes HTTP(S), corps et en-têtes de récupération/XHR, événements WebSocket/SSE, exportation HAR 1.2, instantané DOM/HTML, champs de formulaire et soumissions, localStorage/sessionStorage, indicateurs de cookies (avec valeurs facultatives), IndexedDB, stockage de cache, OPFS, Service Workers, Web Locks, performances, console et journaux d'erreurs, captures d'écran.
- **Visibilité du framework** — Arbres de composants React, Vue 2/3 et Angular ; `hookKinds` sépare état/réf/effet/rappel/mémo ; Extraction du routeur de pages Next.js `#__NEXT_DATA__`.
- **Audit de sécurité passif à 37 règles** — fuite de secrets vers le client, clés API LLM utilisées à partir du navigateur, contenu mixte, SRI/CSP manquants, cookies non sécurisés ou trop larges, mauvaises configurations CORS, réponses sensibles pouvant être mises en cache, formulaires de mot de passe, traces de pile exposées et divulgation d'informations. Toutes les preuves sont masquées ; rapports dans **20 langues** au format HTML, Markdown ou JSON (texte complet des règles en anglais et en turc, interface utilisateur de rapport localisée avec descriptions des règles en anglais pour les 18 autres).
- **Configuration du serveur MCP et de l'agent de codage** — aucune dépendance au-delà de Node.js, JSON-RPC 2.0 sur stdio. 9 outils, 3 ressources, 2 invites. `scripts/setup-mcp.mjs` imprime ou écrit des configurations prêtes pour Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini CLI, Windsurf, Cline et Zed.
- **Local et transparent** — pas de backend, de publicité, d'analyse ou de télémétrie. Enregistrements en direct dans IndexedDB local du navigateur ; les archives sont exportées sous forme de fichiers ZIP locaux.

## Installation

### 1. Extension Chrome

La version ZIP contient uniquement les 17 fichiers d'extension (`manifest.json` et scripts d'extension) ; le serveur MCP, la CLI et les tests restent dans le référentiel.

1. [Téléchargez le dernier ZIP](https://github.com/ByBrawe/BBTR-Web-Inspector/releases/latest) (ou [BBTR-Web-Inspector-8.3.0.zip](https://bybrawe.github.io/BBTR-Web-Inspector/download/BBTR-Web-Inspector-8.3.0.zip) directement) et vérifiez-le avec `SHA256SUMS.txt`.
2. Extrayez le ZIP. Il contient un dossier `BBTR-Web-Inspector-8.3.0/`.
3. Ouvrez `chrome://extensions` dans Chrome et activez le **Mode développeur** dans le coin supérieur droit.
4. Cliquez sur **Charger décompressé** et sélectionnez le dossier extrait. Épinglez l’icône d’extension à votre barre d’outils.

Si vous avez cloné le référentiel, vous pouvez charger le dossier `extension/` de la même manière. Il n'existe pas de distribution Chrome Web Store.

### 2. Serveur MCP et CLI

- Nécessite **Node.js 22 ou version ultérieure** (`node --version`). Il n'y a pas d'autres dépendances ; `npm install` n’est pas nécessaire.
- Clonez le référentiel ou téléchargez le ZIP de la version :

```bash
git clone https://github.com/ByBrawe/BBTR-Web-Inspector.git
cd BBTR-Web-Inspector
node mcp/audit.mjs --version
node scripts/setup-mcp.mjs --help
```

- Générez une configuration pour votre agent de codage (ajoutez `--write` pour créer/fusionner des fichiers locaux du projet) :

```bash
node scripts/setup-mcp.mjs --client claude,cursor,vscode --write
node scripts/setup-mcp.mjs --client all --archive-dir C:/tools/bbtr-archives
```

- Voir [docs/CLIENTS.md](docs/CLIENTS.md) pour chaque client, [docs/MCP.md](docs/MCP.md) pour la référence du serveur et [Langues](#langues) pour le fichier README dans d'autres langues.

## Langues

Traductions README : [English](README.md) · [Türkçe](README.tr.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Русский](README.ru.md) · [Українська](README.uk.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [Svenska](README.sv.md). Les traductions du site Web sont disponibles sur [bybrawe.github.io/BBTR-Web-Inspector](https://bybrawe.github.io/BBTR-Web-Inspector/fr/).

## Utiliser l'extension

1. Cliquez sur l'icône **BBTR Web Inspector** dans la barre d'outils.
2. **Adresse du projet (facultatif)** commence vide. Laissez-le vide pour enregistrer toutes les pages HTTP(S) dans le navigateur. Pour limiter la capture à des sites spécifiques, entrez une adresse (par exemple `https://staging.example.com`) ; ajoutez plus d'origines, une par ligne, sous **Adresses de projet supplémentaires (facultatif)** si nécessaire.
3. Choisissez un **mode de capture** et examinez les options sous **Portée de capture**. Le mode par défaut est **Clone** et les 8 options sensibles sont activées par défaut.
4. **Ouvrir une nouvelle fenêtre Chrome au démarrage de l'enregistrement** est coché par défaut. Cliquer sur **Démarrer l'enregistrement** ouvre une nouvelle fenêtre Chrome ; les pages que vous ouvrez ici ou dans les onglets HTTP(S) ultérieurs sont enregistrées. Décochez-la pour continuer à travailler dans vos onglets existants. Pendant l'enregistrement, vous pouvez utiliser **Capturer une capture d'écran de cet onglet** pour joindre une capture d'écran de l'onglet actuel.
5. Cliquez sur **Arrêter l'enregistrement**. Dans la liste **Archive de session**, utilisez **Télécharger ZIP** pour télécharger l'archive ; **Supprimer** supprime l'enregistrement local. Les sessions toutes pages sont répertoriées sous **Toutes les pages**.

> Les étiquettes contextuelles ci-dessus sont localisées pour plus de lisibilité ; l'interface utilisateur contextuelle en direct est actuellement livrée avec des étiquettes turques.

**Grandes sessions.** Lorsqu'une session dépasse le seuil d'événement ou de taille, l'extension ouvre sa page de téléchargement (`parts.html`). À partir de là, vous pouvez télécharger un seul ZIP, écrire des pièces et `index.json` dans un dossier dans les navigateurs prenant en charge `showDirectoryPicker` ou télécharger des fichiers de manière séquentielle. Pour fusionner des parties de dossier en une seule archive ZIP64 que le serveur MCP/CLI peut lire :

```bash
python integrations/merge-parts.py <parts-folder> merged.zip
node mcp/audit.mjs merged.zip --lang en --format html --out report.html
```

**Avertissement concernant les données sensibles :** Lorsque les options sensibles sont activées (valeur par défaut dans tous les modes, y compris Clone), l'archive peut contenir des valeurs de cookie et de jeton en texte brut, des enregistrements de stockage/IndexedDB, des valeurs de formulaire, l'état du framework, des en-têtes et corps HTML bruts et HTTP/WebSocket/SSE. Désactivez ce dont vous n'avez pas besoin, utilisez les archives uniquement pour vos propres projets et ne les partagez pas avec des personnes en qui vous n'avez pas confiance. Les outils MCP rédigent les valeurs sensibles par défaut lors de la lecture ; le fichier d'archive brut n'a pas cette protection.

## Modes de capture

Les modes modifient uniquement les limites et les délais d'attente. Les fonctionnalités basculent (21 options booléennes) et les 8 options sensibles restent indépendantes dans chaque mode.

| Mode | Idéal pour | Base de données indexée | DOM HTML / nœuds | Cadre | Délai d'attente |
| --- | --- | --- | --- | --- | --- |
| Lumière | Captures rapides et nécessitant peu de ressources | 15 bases de données · 60 lignes de débogage | 150 Ko / 800 | 60 composants · 12 crochets · Données suivantes 30 Ko | 3000 ms |
| Équilibré | Développement et débogage quotidiens | 40 bases de données · 120 lignes de débogage | 300 Ko / 1200 | 120 composants · 25 crochets · Données suivantes 60 KB | 5000 ms |
| Profond | SPA complexes et pages riches en données | 50 bases de données · 160 lignes de débogage | 400 Ko / 1600 | 180 composants · 40 crochets · Données suivantes 100 Ko | 7000 ms |
| Cloner **(par défaut)** | Archives les plus complètes | 60 bases de données · 200 lignes de débogage | 500 Ko / 2000 | 240 composants · 50 crochets · Données suivantes 160 Ko | 10 000 ms |

Des budgets supplémentaires (lignes IndexedDB, stockage en cache, OPFS, intervalle d'instantané du framework) sont définis dans la table `CAPTURE_MODES` dans `extension/core.js` et vérifiés par `tests/extension-v82.test.cjs`.

**21 options de fonctionnalités ::** `network`, `navigation`, `dom`, `scripts`, `performance`, `errors`, `storage`, `appState`, `console`, `styles`, `images`, `animations`, `screenshots`, `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

**8 options sensibles (activées par défaut) :** `storageValues`, `cookies`, `httpBodies`, `formValues`, `frameworkState`, `indexedDb`, `extendedStorage`, `htmlSnapshot`.

## Format d'archives

Le ZIP téléchargé par l'extension (ou son formulaire de dossier extrait) contient :

| Entrée | Contenu |
| --- | --- |
| `session.json` | ID de session, origine(s), plage horaire, mode de capture, options, informations sur le framework, résumé de la catégorie |
| `summary.json` | Nombre d'événements, statistiques de requêtes/erreurs, timings médians et p95 |
| `events.json` | Tous les événements (catégorie, genre, horodatage, onglet, données) |
| `report.html` | Visionneuse BBTR interactive ou rapport statique échappé sans script lorsque la visionneuse n'est pas disponible |
| `ANALYSIS.md` | Analyse de session Markdown (y compris avertissement concernant les données sensibles) |
| `network.har` | HAR 1.2 (avec entrées WebSocket/SSE `_bbtrRealtime`) |
| `categories/<category>.json` | Événements par catégorie (utilisés comme solution de secours de chargement) |
| `screenshots/<event-id>.png` | Captures d'écran (extraites des URL de données dans les événements) |

Les sessions toutes pages démarrées avec des champs d'adresse vides stockent `origin: null` et `origins: []` dans `session.json` ; le chargeur d'archives MCP accepte cette forme. Le chargeur lit les archives ZIP (store + deflate, y compris ZIP64) et les dossiers, peut revenir à `categories/*.json`, valide les CRC/tailles, rejette les noms dangereux et les entrées cryptées et **n'extrait jamais** les archives sur le disque.

## Audit de sécurité passif (CLI)

```bash
node mcp/audit.mjs <session.zip | archive-folder> [options]
# or after `npm link`:
bbtr-audit session.zip --lang en --format html --out report.html
node mcp/audit.mjs session.zip --format md --min-severity high
node mcp/audit.mjs session.zip --format json --fail-on high   # exit code 2 when high+ findings exist
```

| Options | Valeurs | Par défaut |
| --- | --- | --- |
| `--format` | `md` / `markdown`, `html`, `json` | `md` |
| `--lang` | `en`, `tr`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `pl`, `ru`, `uk`, `ar`, `fa`, `hi`, `zh`, `ja`, `ko`, `id`, `vi`, `sv` | `en` |
| `--min-severity` | `critical`, `high`, `medium`, `low`, `info` | `info` |
| `--out`, `-o` | Chemin du fichier de rapport (les dossiers parents sont créés) | imprimer sur la sortie standard |
| `--fail-on` | Quittez avec le code `2` si un résultat est égal ou supérieur à cette gravité | désactivé |
| `--help`, `-h` / `--version`, `-v` | Aide / version | — |

**Codes de sortie :** Succès `0`, erreur `1` (argument invalide, archive manquante/corrompue), seuil `2` `--fail-on` franchi.

**Langues :** 20 codes de langue plus des alias de paramètres régionaux tels que `en-US`, `tr-TR`, `pt-BR`, `zh-CN`, `de-DE`. L'anglais et le turc incluent des titres de règles, des descriptions, des recommandations et des limitations entièrement traduits. Les 18 autres langues localisent les titres des rapports, les en-têtes des tableaux, les étiquettes de gravité, les étiquettes récapitulatives et la direction RTL (arabe, persan) ; les descriptions et limitations des règles reviennent à l’anglais. Voir [docs/CLIENTS.md#languages](docs/CLIENTS.md#languages).

**Groupes des 37 règles :**

- **Secrets et LLM :** secrets en HTML, en-têtes/corps de requête, corps de réponse, URL, valeurs/clés de stockage et état du framework ; Clés API du fournisseur LLM utilisées à partir du navigateur et du trafic API LLM côté navigateur ; JWT `exp` ou `alg=none` manquants à longue durée de vie.
- **En-têtes et politique du navigateur :** CORS `*` + informations d'identification, origine CORS `null` + informations d'identification, réponses sensibles/authentifiées pouvant être mises en cache sans `Cache-Control: no-store`, CSP faible/manquant, en-têtes de sécurité manquants, SRI manquant, `target="_blank"` sans `noopener`, bannières de serveur.
- **Sécurité du transport :** contenu mixte (actif/passif/requête), cibles de formulaire HTTP, champs de mot de passe sur les pages HTTP, champs d'informations d'identification soumis avec GET, formulaires de mot de passe publiant des origines croisées, origines non sécurisées.
- **Cookies :** manquants Secure, HttpOnly, SameSite, `SameSite=None`, portée trop large du domaine parent et violations du préfixe `__Host-`/`__Secure-`.
- **Divulgation d'informations :** cartes de sources publiques et références `sourceMappingURL`, erreurs de pile/SQL/debug dans les réponses, demandes de fichiers ou de sauvegarde sensibles (`.env`, `.git`, configurations, dumps).

La liste complète des règles se trouve dans `RULES` à l'intérieur de `mcp/lib/audit.mjs` et est également exposée en tant que ressource MCP `bbtr://audit-rules`. Toutes les preuves sont masquées ; les secrets bruts, les cookies et les jetons ne sont jamais écrits dans les rapports. Les rapports HTML sont sans script, échappés, autonomes et protégés par un `Content-Security-Policy`.

**Limitations :** L'audit est passif et heuristique. Il ne voit que ce que l'extension a capturé ; les en-têtes de réponse HTTP du document principal ne sont généralement pas capturés (confirmez les résultats des en-têtes manquants avec `curl` ou DevTools). Les vérifications HTML sont basées sur les expressions régulières sur l'instantané HTML capturé. Les résultats ne prouvent pas l’exploitabilité.

## Serveur MCP

`mcp/server.mjs` est un serveur MCP sans dépendance parlant JSON-RPC 2.0 délimité par des nouvelles lignes sur stdio. Versions de protocole : `2025-06-18` (par défaut), `2025-03-26`, `2024-11-05`. Les chemins d'archives peuvent être absolus ou relatifs à `BBTR_ARCHIVE_DIR` (par défaut : le répertoire de travail du serveur).

Exemple de configuration client (style Claude Code / Curseur `.mcp.json`) :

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

**9 outils :**

| Outil | Ce qu'il fait | Remarques |
| --- | --- | --- |
| `bbtr_open_archive` | Métadonnées de session, origine(s), plage horaire, mode, options, indicateurs de données sensibles, frameworks, catégories, fichiers | Commencez ici |
| `bbtr_query_events` | Événements paginés filtrés par catégorie/genre/onglet/heure/texte | Données d'événement brutes (analyse locale) |
| `bbtr_search` | Recherche en texte intégral parmi les événements | Matches compacts |
| `bbtr_network` | `requests`, `exchanges`, `errors`, `slowest`, `domains`, `realtime` | Les valeurs d'en-tête sensibles et les paramètres d'URL sont expurgés ; les corps ont besoin de `includeBodies: true` |
| `bbtr_storage` | `all`, `cookies`, `local`, `session`, `indexeddb`, `cache`, `opfs`, `service-workers`, `web-locks`, `inventory` | Les valeurs sont expurgées sauf si `includeValues: true` est transmis explicitement |
| `bbtr_forms` | Champs de formulaire et soumissions | Valeurs supprimées par défaut |
| `bbtr_framework` | Instantanés React/Vue/Angular/Next | `includeData`, `framework`, `limit` |
| `bbtr_security_audit` | Audit passif à 37 règles (`json` / `md`, 20 langues) | Des preuves toujours masquées |
| `bbtr_export_report` | Écrit des fichiers de rapport HTML + Markdown hors ligne | Refuse d'écrire dans un dossier d'archive extrait |

**Ressources :** `bbtr://guide`, `bbtr://archive-format`, `bbtr://audit-rules`.
**Invites :** `security-review` et `session-debug` (les deux acceptent `archive` et `lang` ; la langue de réponse peut être l'une des 20 langues prises en charge).

Tableaux de paramètres complets, configuration du client, exemple de flux de travail d'agent et dépannage : [docs/MCP.md](docs/MCP.md) · [configuration de l'agent de codage](docs/CLIENTS.md).

## Disposition du référentiel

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

## Développement et tests

Exigence : Node.js 22+ (développé sur Node 26). Aucune dépendance d'exécution.

```bash
npm test                            # all tests (node --test --test-force-exit)
node scripts/pack-extension.mjs     # dist/BBTR-Web-Inspector-8.3.0.zip + dist/SHA256SUMS.txt
node scripts/pack-extension.mjs --help
node scripts/setup-mcp.mjs --help
node mcp/audit.mjs --help
```

- `tests/extension-v7.test.cjs`, `extension-v71.test.cjs`, `extension-v81.test.cjs`, `extension-v82.test.cjs`, `worker-v7.test.cjs` : comportement de l'extension sous les simulations Node VM/DOM (pas de vrais tests Chromium ou de périphérique).
- `tests/all-pages.test.cjs` : capture de toutes les pages avec adresse vierge, nouvelle fenêtre Chrome au démarrage, exportation de toutes les pages et compatibilité chargeur/audit/rapport MCP.
- `tests/mcp.test.cjs` : chargeur d'archives, audit, rapports, 20 langues, CLI, serveur MCP (stdio) et rédaction.
- `tests/pack.test.cjs` : vérifie que le ZIP de la version contient uniquement les 17 fichiers d'extension.
- `tests/site.test.cjs` : liens de sites statiques, balises méta, plan du site et exemples de rapports.
- `tests/helpers/fixtures.cjs` : secrets synthétiques et riches archives de tests de 28 événements.

Le script d'empaquetage regroupe uniquement les 17 fichiers autorisés et échoue en cas de fichiers manquants ou inattendus. CI crée le ZIP, déploie les pages GitHub et attache le ZIP et la somme de contrôle aux versions GitHub balisées.

## Confidentialité et sécurité

- **Pas de télémétrie, pas de backend.** L'extension n'envoie de données nulle part. Les enregistrements restent dans IndexedDB local du navigateur.
- **Les archives peuvent contenir des données sensibles.** Les valeurs par défaut sont activées ; réduisez la portée et examinez les archives avant de les partager.
- **MCP/CLI n'utilisent aucun accès au réseau.** Ils lisent uniquement les fichiers locaux ; les rapports ne sont rédigés que lorsque `--out` / `outPath` est fourni explicitement.
- **Utilisation responsable.** Uniquement vos propres sites ou cibles que vous êtes autorisé par écrit à tester. Voir [PRIVACY.md](PRIVACY.md) et [SECURITY.md](SECURITY.md).

Pour les rapports de vulnérabilité, veuillez utiliser **Sécurité → Signaler une vulnérabilité** sur le référentiel GitHub au lieu d'ouvrir un problème public.

## Licence

MIT — Copyright (c) 2026 ByBrawe. Voir [LICENSE](LICENSE).

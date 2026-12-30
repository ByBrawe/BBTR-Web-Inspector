# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 8.2.x | Yes |
| < 8.2 | No — please upgrade to the latest release |

## Reporting a vulnerability

Please report security issues privately through GitHub:

1. Open the repository's **Security** tab.
2. Click **Report a vulnerability** (GitHub private vulnerability reporting).
   Direct link: <https://github.com/ByBrawe/BBTR-Web-Inspector/security/advisories/new>

Do **not** open a public issue, discussion or pull request for an unfixed vulnerability. Do not attach real session archives, real cookies/tokens or third-party user data. Use synthetic or redacted test data.

Please include:

- Affected component (extension, MCP server, audit CLI, report renderer, archive loader, packaging script, site/workflows) and version.
- Browser/Node.js version and operating system.
- Clear reproduction steps or a minimal proof of concept with **synthetic** data.
- Impact assessment and any suggested fix, if you have one.

We aim to acknowledge reports within 7 days and to provide a remediation plan or fix timeline after triage. Please allow reasonable time for a fix and release before public disclosure (coordinated disclosure).

## In scope

- `extension/` — Chrome MV3 extension: XSS/injection in popup, viewer, report or parts pages; permission or scope bypass; unintended network exfiltration; data leakage beyond documented behaviour; unsafe archive/ZIP handling.
- `mcp/` — MCP server, archive loader, audit engine, report renderers and audit CLI: path traversal, zip-slip or unsafe extraction, denial of service via malformed archives, report/HTML injection (XSS), secret leakage in redacted output, bypass of the "do not write inside archive folder" rule, unexpected network access.
- `scripts/pack-extension.mjs` — packaging allow-list bypass or unexpected files in the release ZIP.
- GitHub Actions workflows and the static Pages site — credential leakage, script injection, unintended write permissions.

## Out of scope

- Vulnerabilities in the **websites or archives you analyze** with the tool. Those are findings of your own assessment, not vulnerabilities in BBTR Web Inspector. Report them to the site owner through their disclosure process.
- The accuracy or completeness of passive audit findings. The audit is heuristic, limited to captured client-side evidence, and does not prove exploitability. False positives and missed issues in the audit rules are welcome as regular bug reports (with synthetic samples) unless they cause a security impact such as secret leakage.
- Missing security headers on third-party sites or the absence of a Chrome Web Store listing.
- Google indexing/ranking of the documentation site.
- Issues requiring a compromised browser profile, malicious extensions, or a device the attacker already controls.
- Social engineering, physical access, or denial-of-service through huge genuine recordings beyond the documented limits.

## Security design summary

- **Local only:** the extension has no backend; MCP server and CLI make no network calls — they read local files only. Reports are written only on explicit `--out` / `outPath`.
- **Least exposure by default in agents:** `bbtr_network` redacts sensitive headers and secret URL params; `bbtr_storage` and `bbtr_forms` redact values unless `includeValues: true` is explicitly passed; all `bbtr_security_audit` evidence is always masked. `bbtr_query_events` / `bbtr_search` return raw event data for local analysis, so use trusted archives.
- **Report safety:** HTML reports are escaped, script-free, self-contained and include a restrictive `Content-Security-Policy`.
- **Archive safety:** archives are read in memory, never extracted to disk; unsafe entry names (`..`, absolute paths, backslashes, drive letters), encrypted entries, size and CRC32 are validated; ZIP64 is supported.
- **Sensitive capture warning:** the 8 sensitive data options default to on and the popup, exported reports and documentation warn that archives may contain plaintext cookies, tokens, form values, storage and state. Users should turn off what they do not need and never share untrusted archives.

## Safe harbour

We consider good-faith security research that follows this policy — testing only against your own installation and synthetic data, avoiding privacy violations and data destruction, and giving us reasonable time to fix issues before disclosure — to be authorized, and we will not pursue legal action against it.

## Contact

Use GitHub private vulnerability reporting as above. For everything else, open a regular issue at <https://github.com/ByBrawe/BBTR-Web-Inspector/issues>.

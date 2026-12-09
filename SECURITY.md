# Security Policy

## Supported Versions

Security fixes are provided for the latest supported release.

| Version | Supported |
| ------- | --------- |
| 0.5.x   | Yes       |
| < 0.5   | No        |

## Reporting a Vulnerability

Please report suspected vulnerabilities through the repository's
**Security → Report a vulnerability** option. Do not report security issues
in public GitHub issues.

Include the affected version, steps to reproduce, and potential impact.
Please remove API keys, tokens, private project files, and other sensitive
information from reports and logs.

We aim to acknowledge reports within 7 days and provide an update within
30 days. Please allow time for investigation and a fix before sharing
details publicly.

## How VibeStudio protects your machine

VibeStudio runs entirely on your computer. These are the protections a report
can test against; a way around any of them is a vulnerability.

- **Loopback only.** The studio server listens on `127.0.0.1` and nowhere else.
  It refuses requests whose `Host` or `Origin` is not its own address, which
  blocks cross-site requests and DNS rebinding.
- **Local MCP transport.** `vibestudio mcp` talks to your agent over stdio. It
  opens no network port of its own.
- **Encrypted keys.** API keys you enter are stored per provider in
  `~/.vibestudio/vault.json`, encrypted with AES-256-GCM. The data key is a
  separate file (`~/.vibestudio/.vault-key`), and both are readable only by
  your user account. The browser can save a key but only ever reads back a
  masked `••••last4`.
- **No backend.** There is no VibeStudio server or account. Styles, prompts and
  ratings stay in `~/.vibestudio/store/`. AI requests go only to the provider
  you choose.
- **Site copy safeguards.** Copying a page refuses private, loopback and
  cloud-metadata addresses, and strips scripts from the copy.
- **Secret checks.** `npm run secrets:check` scans tracked files for keys and
  tokens, and runs in CI and in the pre-commit and pre-push hooks.

## Out of scope

- Problems that need an attacker who can already run code as your user or
  read your home folder.
- Content of third-party sites you choose to open or copy in the studio.
- Vulnerabilities in a dependency with no path to exploitation through
  VibeStudio (please report those upstream).

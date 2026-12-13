# Changelog

All notable changes to VibeStudio. Versions follow [Semantic Versioning](https://semver.org); each one is also on the [Releases](https://github.com/Abdulbosit1215/VibeStudio/releases) page.

## Unreleased

### Changed
- Clearer MCP tool descriptions: `vibestudio_record_pick` now says it is for the picker view only, points agents to `vibestudio_get_picks`, and describes each parameter. `vibestudio_status` and `vibestudio_open` say more about what they return and when to call them, and `vibestudio_open` says that leaving out `devUrl` clears the previous dev server.

### Added
- Dependabot checks for npm packages, GitHub Actions and the Docker base image, weekly.
- A CodeQL workflow that scans the JavaScript and TypeScript code on every push and pull request to main, and weekly.

### Fixed
- After a screen-size switch, **Show my agent** sent the selected element's styles from the previous size (for example a Desktop font size with a Phone screenshot), and the Customize drawer kept showing them. The page now reports the element's styles again whenever the preview is resized, and a capture reads them once more, so the screenshot and the style summary describe the same breakpoint (#6, thanks @stan270).

## 0.5.5 (2026-12-13)

### Added
- The npm package now lists its author, Abdulbosit1215, with a link to the GitHub profile.
- The README's License section says VibeStudio may be used in personal and commercial work, and asks for a credit or a link back if it helps your product (appreciated, not required). The licence itself is still MIT and unchanged.

## 0.5.4 (2026-12-13)

### Added
- An agent status pill in the top bar: it shows which VibeStudio tool your coding agent is using right now, then fixes to review or notes still waiting. Click it to open the Inbox.
- A thinking orb: a small glass sphere whose motion shows what the agent is doing (a light band sweeps while it reads, the sphere reshapes while it edits, a ring ripples while it points). It replaces the dot in the status pill and the spinner in AI Studio's chat, and holds still when reduced motion is on. Original work, inspired by animated AI-state orbs; no third-party code.
- Before/after review in the Agent Inbox. A note now saves a clean shot of the page next to the marked one. When your agent marks it fixed, **Review fix** reloads your page at the same screen size and takes an after shot. Compare the two with a slider (drag it, or use the arrow keys) or side by side, then approve the fix or reopen it with what is still wrong. The reason goes into the note and the agent brief, and the note returns to Open. A new "To review" filter lists fixes waiting for you.
- An activity log in the Agent Inbox: every VibeStudio tool your agent called in this project, newest first and grouped by day, with the note or element it was about. Repeated calls fold into one line ("×3"), and **Open note** jumps to the note. Saved in `.vibestudio/agent-log.json` (last 200 entries) and can be cleared.
- A "Listed on mcpservers.org" badge in the README.
- A 68-second narrated demo video, linked from the top of the README.
- The mcprush security grade card (grade A) in the README's Security and privacy section, and the small mcprush badge in the badge row at the top.

### Fixed
- Page captures were transparent wherever the site paints no background of its own, so they looked black on dark screens. They now use the page's real background colour.
- The "Agent finished" toast fired again on any later change to a resolved note. It now fires only when a note becomes resolved.
- Deleting a note now also deletes its screenshots from `.vibestudio/captures`.
- `vibestudio_open` without a dev URL now clears the previous project's live URL, so the studio shows the new static folder instead of the old site, and new feedback matches it (#4, thanks @stan270).

## 0.5.3 (2026-12-09)

### Added
- A `Dockerfile` that runs the MCP server, so directories such as Glama can start it and list its tools.
- `scripts/mcp-smoke.mjs`: starts the server, lists its tools and checks the name, version and tool count. It runs in `npm test`, and CI runs it inside the Docker image.

### Changed
- The dev server you preview must run on this computer (`localhost` or `127.0.0.1`), on a different port than VibeStudio.
- If a provider you picked by name fails, chat and image generation show the error instead of switching to Pollinations Free. Auto still falls back.

### Fixed
- The MCP server reported version `0.1.0`; it now reports the package version.

### Security
- Site copy: every address is checked when the connection is made (including IPv4 hidden in IPv6), so a page or redirect cannot reach your local network. Scripts, event handlers, `srcdoc` and `javascript:` links are removed from the copy.
- The 404 and 502 pages are plain text, so a crafted URL cannot run as HTML.
- The FFmpeg export command quotes file names and checks that sizes and frame rates are numbers, so a file name cannot run shell commands.
- `vibestudio_get_feedback_detail` only reads screenshots inside `.vibestudio/captures`.
- The studio and the previewed page only accept messages from each other.
- Code sync inserts values literally, skips CSS that could break a stylesheet, and escapes text written into HTML, JSX, Vue and Svelte.
- The folder picker passes the start folder in an environment variable, not inside the PowerShell script.
- Trailing slashes are trimmed in linear time (no slow-regex ReDoS on long URLs).

## 0.5.2 (2026-12-09)

### Added
- `server.json` for the [Official MCP Registry](https://registry.modelcontextprotocol.io), and `mcpName` in `package.json` so the registry can verify the npm package.
- Each GitHub release now also publishes the server to the MCP Registry.
- `glama.json` naming the maintainer for the Glama directory.
- A Glama score badge in the README.
- npm keywords and a Node.js 18+ `engines` field.
- Manual MCP config for Claude Code, Codex, Cursor and VS Code in the README.
- This changelog.

### Changed
- Re-running the release workflow no longer fails when a version is already on GitHub Packages.

## 0.5.1 (2026-12-09)

### Fixed
- The npm package now includes the `skills/` folder. In 0.5.0, `vibestudio setup` connected agents but could not install the `vibestudio`, `design`, `design-quality` and `design-reasoning` skills.

## 0.5.0 (2026-12-08)

### Added
- The `/design` command with plain-word options, saved defaults and optional modules.
- The inline component picker (MCP Apps), with three live variants per component drawn in your project's colors.
- Accessible dialogs: focus trap, Escape to close, focus returns to the button that opened them.
- Release workflow publishing to npm and GitHub Packages.

### Changed
- Calmer interface: one neutral button style, with the accent kept for the single main action on a screen.
- Redesigned agent inbox, connect dialog, project picker, feedback dialog and AI panel.
- Video editor cleanup: shorter labels, one-row media filter, neutral track headers, a white playhead.
- The icon browser starts empty until you search.
- Relay and Ledger CRM templates redesigned as monochrome dashboards that work offline.
- The Store catalog opens with a "Start here" list and license notes.

### Security
- zod 4 (fixes GHSA-mrhx-c7xc-m3w5).

## 0.4.0 and 0.4.1

- Copy a site from its link into `vibestudio-clones/`, with scripts removed and its palette, fonts and outline extracted.
- Two single-file CRM apps (Relay and Ledger) you can try before copying into a project.
- Open-source catalog: 169 libraries, APIs and skills in 10 categories, with licenses as reported.
- Image generation shows the free-tier wait instead of retrying, and takes an optional Pollinations key.
- Reference-only links to footer.design, navbar.gallery, godly.design and refero.design, plus six original blueprints for the patterns they catalog.

## 0.3.0

- Encrypted per-provider key vault; an old plaintext key is migrated on first run.
- Editable catalog with ratings, collections, export and import, and GitHub sources (repos, awesome-lists, skills repos).
- Built-in brand styles, color schemes, backgrounds, CRM templates, blueprints and motion prompts, all original or credited.
- Shared motion tokens; only `transform` and `opacity` animate, and reduced motion is respected.

## 0.2.0

- The server answers only its own page (CSRF and DNS-rebinding protection).
- The dev-server proxy works with Vite and Next.js, including hot reload.
- Undo and redo in the website and video editors; light theme; faster start.

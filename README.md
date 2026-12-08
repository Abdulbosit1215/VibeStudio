<h1 align="center">
  <img src=".github/assets/vibestudio-logo.svg" alt="VibeStudio" width="560">
</h1>

**VibeStudio** is a local visual studio, creative upgrade store, free AI co-pilot, and universal MCP feedback bridge built for **anyone vibecoding websites, web apps, interactive experiences, or videos** — even without knowing how to code.

It runs side-by-side in parallel with **any coding agent** (Antigravity, Claude, Claude Code, Codex, OpenCode, Cursor, Gemini CLI, VS Code) so you can see your whole live project, customize it visually, browse ready-made styles and interactive demos, generate free AI visuals, and show your coding agent exactly what to fix in one click.

---

## What VibeStudio Does

### 1. Full-Screen Website & App Editor (No-Code Friendly, Figma + Chrome DevTools Style)
- **See Your Whole Website Live**: Opens any local web project folder (`/preview/`) or attaches any running local dev server like `http://localhost:5173` or `http://localhost:3000` (`/proxy/`) via a same-origin proxy (zero CORS issues). Renders edge-to-edge full-screen by default, with auto-fitting **Desktop / Tablet / Phone** previews.
- **Point & Hover Spotlight + Live Code Peek (`</>`)**: Point at any element on your website to see friendly human labels (`Button`, `Main Headline`, `Card`, `Navigation`), subtle visual padding/margin spacing guides, and an optional floating Chrome DevTools-style live **HTML / Styles** code card.
- **Floating Quick-Edit Bar & Rich Color Picker Menus**: Click any element to pop up an inline Quick Bar (`Fill`, `Text`, `A- / A+`, `Bold`, `Code`, `More`, `Fix with AI`). Clicking any color opens a full **Color Studio Popover** with:
  - **Colors on this page** (auto-extracted from your site)
  - **Curated Studio Palette** (light-to-dark shade strips + transparent reset)
  - **One-Click Gradients** (12 modern gradients)
  - **Custom Color Wheel, Transparency slider, Screen Eyedropper, and Hex input**
- **Plain-English Customize Drawer**: Double-click text on the page to edit inline, pick previewable **Font Style Cards**, adjust **Text Size**, **Corners** (`Sharp` / `Soft` / `Round` / `Pill`), **Shadow & Elevation**, **Border Color**, **Inner Space**, and **Opacity**.
- **Hybrid Direct Code Sync**: Click **Save** to safely patch `:root` CSS variables, write `vibestudio.overrides.css` (auto-linked in `index.html`), apply unambiguous text edits with timestamped backups in `.vibestudio/backups/`, and save structured diffs in `.vibestudio/edits.json` for your coding agent.

### 2. Multi-Track Video & Audio NLE Studio (Premiere Pro Style)
- **Auto-Imports Video Projects**: Reads HyperFrames / `edl.json` projects (scenes, video clips, stills, voiceover cues, BGM, cut markers) or any folder's videos, images, and audio files, plus lets you upload new media straight into the **Media Bin**.
- **Multi-Track Timeline**: Edit across Video (`V1`), Overlays (`V2`), Titles/Compositions (`T1`), and Audio (`A1 Voice`, `A2 Music/BGM`, `A3 SFX`) — plus add unlimited tracks. Supports magnetic snap dragging, left/right trim handles, **Razor Split (`C`)**, playback speed (`rate`), transform/opacity/blend modes, text overlays, and live multi-layer canvas playback.
- **Multi-Channel Audio Mixer**: Real-time Web Audio playback with decoded clip waveforms, per-track **Mute (`M`)**, **Solo (`S`)**, dB gain faders (`-48` to `+12 dB`), Stereo Pan, channel routing (`Stereo` / `Mono` / `Left` / `Right`), clip Fade In/Out, and a live Master VU Meter.
- **Project Sync & FFmpeg Export**: Syncs timeline edits back into `edl.json`, HyperFrames `index.html`, and `.vibestudio/timeline.json` (with backups), and generates ready-to-run **FFmpeg** multi-track render scripts.

### 3. Store & Styles — Ready-Made Web Upgrade Marketplace
A gallery-grade discovery storefront powered by real open-source registries and live APIs:
- **Brand Design Systems (`84` real systems)**: `Apple`, `Linear`, `Stripe`, `Figma`, `Framer`, `Notion`, `Vercel`, `Raycast`, `Spotify`, `Airbnb`, etc. (from `awesome-design-md`) — **Try Live** on your website immediately or click **Upgrade** to send the full `DESIGN.md` spec to your coding agent.
- **Interactive Parts with Live Working Demos**: Real hoverable/clickable mini-sandboxes for **Specialists** (`Sonner` stacked toasts, `Vaul` swipe drawers, `cmdk` command menus, `NumberFlow` rolling digits), **Standout Motion** (`React Bits`, `Magic UI`, `Beautiful UI`, `RareUI`, `Aceternity UI`, `21st.dev`), and **Foundations** (`shadcn/ui`, `Base UI`, `Radix`).
- **Master Prompts Store (`27` prompts)**: High-craft prompts for full-site makeovers, art-directed heroes, 5-stage `DESIGN.md` architecture, banning generic AI slop, GSAP/Three.js motion, and launch films — **Run in Free AI**, **Send to Coding Agent**, or **Copy** in 1 click.
- **Agent Design Skills (`11` open-source skills)**: `pick-ui-library`, `frontend-design`, `Taste Skill` (Minimalist & Brutalist), `Algorithmic Art`, `Meng To 3D/GSAP`, `DESIGN.md Planner`, `UI UX Pro Max`, `shadcn`, `Dashboard`, `GSAP`, and mobile UI skills.
- **Fonts Store (`2,193` live Fontsource.org fonts)**: Live typography preview with custom headline text, 1-click **Try on My Site**, or **Install with AI**.
- **Color Schemes (`42` live Tweakcn Light & Dark themes)**, **Icons (`200,000+` live Iconify SVGs with tinting)**, **Section Blueprints (`10`)**, **Backgrounds & Shaders (`8`)**, **Live CSS Effects (`8`)**, **Playable Web Audio UI Micro-SFX (`8`)**, and a curated **Web Ecosystem Directory**.

### 4. Built-in Free AI Studio & Free Image Generator (`Ctrl+J`)
- **Zero-Cost AI Co-Pilot**: Works out of the box at `$0` via **Pollinations Free**, and auto-detects local **OmniRoute** (`http://127.0.0.1:20128/v1` with 1-click **Start OmniRoute** for `free-pool`, `free-coding`, `free-reasoning`, `free-fast`), local **Ollama**, or **OpenRouter** free models. Returns actionable **1-Click Apply Live** and **Send to Coding Agent** cards.
- **Free AI Image Generator**: Generate visuals with free open-source models across style presets (*Apple Product Studio*, *3D Frosted Glass*, *Editorial Photo*, *Abstract Mesh*, *Minimal Vector*) and aspect ratios (`16:9`, `1:1`, `9:16`, `4:3`). Images save automatically to `<project>/assets/ai-generated/` and appear immediately in your Video Media Bin.

### 5. One-Click "Show My Agent" Feedback Bridge & Universal MCP Server
- Draw red **Pins, Boxes, or Arrows** directly on any webpage or paused video frame and click **Show My Agent**.
- Captures an annotated PNG screenshot (with your red markings burned in), bundles exact CSS selectors, computed styles, source hints, and live diffs (or video timecode, frame number, active layers, and timeline diffs), saves to the live MCP queue, and copies a structured brief to your clipboard.
- **9 Built-in MCP Tools (`vibestudio mcp`)**: `vibestudio_status`, `vibestudio_open`, `vibestudio_get_feedback`, `vibestudio_get_feedback_detail` (returns the annotated PNG image directly to multimodal agents), `vibestudio_resolve_feedback`, `vibestudio_get_visual_edits`, `vibestudio_get_timeline`, `vibestudio_update_timeline_clip`, and `vibestudio_highlight_in_studio`.
- **Two-Way Parallel Live Sync**: Keep VibeStudio open beside Antigravity, Claude Code, Codex, or OpenCode — when your agent resolves feedback or highlights an element/timestamp via MCP, your open browser tab updates live over WebSocket (`/ws`).

### 6. Visual Project Switcher (`Ctrl+K`)
- Interactive folder explorer with breadcrumbs, Quick Places, auto-detected `Website` / `Video` / `Web + Video` folder badges, native Windows folder picker dialog, recent projects history, and automatic scanning of running `localhost` dev servers.

---

## Quick Start

```powershell
# Launch VibeStudio on any website or video project folder
vibestudio open "C:\path\to\your\project"

# Or attach directly to a running local dev server (Vite / Next.js / React)
vibestudio open "C:\path\to\your\project" --url http://localhost:5173

# Connect VibeStudio MCP + Skill to all detected coding agents
vibestudio setup --all-detected

# Check connected agents and active session
vibestudio doctor
```

Open **http://127.0.0.1:4177** in your browser.

---

## Agent skills and instructions

`vibestudio setup` installs four skills into each agent's skills folder. Each skill has one job:

| Skill | Job | When the agent opens it |
| --- | --- | --- |
| `design` | Start a design task: plan in 8 lines, build, check once, report, within a token budget. Commands: `/design [build|fix|review|options] [modules] [task]`, words in any order. `also: …` adds a wish, `review hero, pricing` takes several targets, and `/design keep emil also: …` saves modules and wishes for every later run (`.vibestudio/design.txt`). Modules `impeccable` `taste` `emil` `reanimate` `getlayers` are described in `design/modules.md` and read only when named | When you type `/design <task>`, or the request is UI work |
| `design-reasoning` | The 8-line plan: job, the idea taken from the subject, the rejected option, tokens | At step 1 of `design` |
| `design-quality` | Seven countable rules, the avoid list, and a single pass with two screenshots before finishing | At step 3 of `design` |
| `vibestudio` | Which of the 11 MCP tools to call, the feedback loop, and the costly mistakes. The per-tool guide is in `reference/tools.md` | When you say "check my feedback", or a VibeStudio tool is needed |

How they cost tokens:
- **Always loaded:** the name and description of each skill, plus the MCP tool descriptions (about 3,000 characters in total).
- **Loaded when matched:** a skill's `SKILL.md` body.
- **Loaded on demand:** `reference/tools.md`, which the agent opens only when a tool call fails.

**Component picker.** Right after its plan, `/design` calls `vibestudio_pick_components` with the components the task builds (button, input, card, nav, hero, features, pricing, faq) and the plan tokens. The chat shows three live variants of one component at a time, drawn in the project's colours and font. The user clicks one, the next component comes up, and the agent keeps building the whole time. Each pick is saved to `.vibestudio/picks.json` and sent to the agent's context as one line. Before styling a component, the agent calls `vibestudio_get_picks`, which returns the exact CSS of the picked variants and nothing for the rest, so there are no extra rounds and no unused CSS in context. The picker appears inline in chats that render MCP Apps: Antigravity App 2.34 or later, Claude and VS Code. Elsewhere (Antigravity IDE and CLI, for example) the tool returns the options as text, and the agent records the user's reply with `vibestudio_get_picks`. The previews load Google Fonts and fall back to system fonts offline.

Setup never overwrites a skill folder with the same name that VibeStudio did not install.

`agent-instructions/AGENTS.md` holds the always-on rules (about 15 lines). Copy it to the root of the workspace your agent works in. Antigravity reads `AGENTS.md` or `GEMINI.md` from the workspace, and global rules from `~/.gemini/GEMINI.md`.

## What's New in v0.5 — Calmer interface

- **One button style.** Buttons are neutral with a hairline border; the violet fill is kept for the single main action on a screen. No red, green or amber buttons, and no sparkle icons on routine actions.
- **Video editor cleanup.** Shorter labels (Media, Preview, Clip, Mixer), one-row media filter, round play button, plain timecode, neutral track headers without rainbow dots, a white playhead, and "Save to project" as the only highlighted timeline action.
- **Icons start empty.** The icon browser shows nothing until you search.
- **Redesigned CRM templates.** Relay and Ledger now use a monochrome dashboard layout: sidebar with icons, KPI cards with change indicators, an area chart with hover readout, grey grouped bars and a segmented status card. Both still work fully offline with sample data.
- **Catalog notes.** Store → Catalog opens with a ranked "Start here" list and "Before you ship" license and free-tier notes from the condensed research.

## What's New in v0.4.1 — Fixes and the open-source catalog

- **Free image studio opens again.** Clicking its tab used to snap straight back to the co-pilot (a drawer effect re-applied the starting tab whenever chat state changed).
- **Image generation is honest about the free limit.** Without a key, Pollinations allows one image every 45 seconds per IP. The app no longer burns that on automatic retries. It shows the wait as a countdown on the button and explains how to remove it. You can add an optional **Pollinations key** in AI Studio settings → API keys. It is stored in the same encrypted, write-only vault as your other keys.
- **One accent again.** The amber from v0.4 is gone. The app, the logo and the favicons use the original studio violet (`#7C6CFF`), and filter pills use sentence case instead of Title Case.
- **Open-source catalog** (Store → Catalog). 169 libraries, APIs, assets and agent skills from the Gemini deep-research report, in 10 categories. Each entry has a link, a short English summary, its license as reported, and an install command or API URL. You can filter by license kind (open, free with conditions, free tier/paid, reference) or by the report's 45 top picks, save any entry to My Library, or send it to your agent as a brief. Licenses were not re-verified, so check each one before you ship. The data lives in `src/server/data/research-catalog.json`.

## What's New in v0.4 — Identity, site copy, CRM apps

- **New logo and favicon.** A "V" whose right stroke is amber with a small selection handle, set on a dark tile. Source files are in `brand/` (SVG mark, glyph, light and dark lockups, PNGs from 16 to 1024 px). The favicon set (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-512.png`) is in `src/web/public/`. The same mark is drawn inline by `BrandMark.tsx` in the header and the AI panel.
- **Less generic UI.** The violet accent is replaced by amber (`#FFB020`), with dark text on amber buttons and a darker amber for links and text, so both themes pass contrast. Removed: the marketing hero with fake stats, staggered fade-in on every card, hover lift on every card, gradient washes and sparkle icons. Headings and buttons now use plain sentence case ("Send to agent" instead of "Upgrade with AI").
- **Copy a site from its link** (Store → Discover). Saves a static copy of a public page to `vibestudio-clones/<host>-<time>/index.html` in your project, with stylesheets inlined, scripts and event handlers removed, and URLs made absolute. It also pulls out the palette, fonts, corner radius, CSS variables and a page outline. You can preview that style on your own site, save it as a Brand Style, or send a rebuild brief to your agent. Safeguards: private, loopback, link-local and cloud-metadata addresses are refused (every redirect is checked again), with size and time limits and a permission note in `SOURCE.md`. Only copy sites you own or have permission to reuse.
- **Two complete CRM apps** (Store → CRM). Each is a single HTML file with sample data and no dependencies, and you can try it in place before copying it into your project (it never overwrites an existing folder).
  - *Relay CRM*: deal pipeline with drag and keyboard moves, contacts with CSV import and export, dashboard with weighted forecast, tasks, shared inbox.
  - *Ledger*: client desk for freelancers with clients, project board with hour budgets, a timer, time-to-invoice, and printable invoices.
- **Inspiration galleries.** footer.design, navbar.gallery, godly.design and refero.design are listed on Discover as reference-only links. The designs they show belong to the sites they were captured from, so nothing from them is copied into the store. Instead, six new blueprints cover the patterns those galleries catalog most often: mega menu, full-screen menu, announcement bar, sidebar navigation, wordmark footer and minimal footer.

## What's New in v0.3 — Store platform & BYOK

**Phased plan (all phases shipped in this release)**

1. **Inspect & reuse.** The existing Express + React 19/Vite stack, the live-preview bridge (`vs:apply-site-theme`) and the agent hand-off are reused. Store tabs keep their existing live feeds (Tweakcn, Fontsource, Iconify, DESIGN.md brands), and the new galleries sit on top of them.
2. **Strict BYOK.** Each provider key (OpenRouter, OpenAI-compatible, Anthropic, custom, OmniRoute, GitHub) goes into an AES-256-GCM vault in your user folder. The browser can only write keys or ask for a masked status (`••••last4`). Errors are redacted. An old plaintext `ai-settings.json` key is migrated into the vault on first run.
3. **Editable catalog.** A user catalog with create/edit/delete, 1–5 ratings, collections and export/import bundles. GitHub sources: plain repos, awesome-lists (one item per link, grouped by section) and skills repos (`SKILL.md`, re-syncable).
4. **Built-in library (original or credited content):**
   - 24 brand styles
   - 21 color schemes, 9 of them open-source palettes credited with their licenses
   - 24 CSS backgrounds (gradient, mesh, pattern, grain, layered, aurora)
   - 8 CRM templates and 5 CRM components
   - 10 section blueprints and 8 interactive components, all with live demos
   - 12 structured motion prompts with looping demos
   - 35 GitHub-verified open-source resources
5. **Store UI:**
   - Brand style studio and scheme editor, with a full sample page and WCAG contrast checks
   - Background builder
   - CRM tab and prompt library: attach your own https image or video to a prompt
   - AI Skills tab with one-click GitHub sync, stars, licenses and your ratings
   - My Library: sources, collections, import/export, verified-sources list
6. **Motion.** Shared tokens `--ease-out`, `--ease-in-out`, `--ease-spring` and `--dur-1…4`. Only `transform` and `opacity` animate. Drawers, modals, toasts, cards and tabs ease in and out. Under `prefers-reduced-motion`, movement and looping demos stop, but short fades remain.
7. **Verification.** `tests/store-secrets.mjs` covers:
   - Vault encryption, masking and migration
   - Cross-origin blocking
   - Store CRUD, ratings, collections, export/import
   - URL and prototype-pollution sanitizing
   - The awesome-list parser

   It runs against a throwaway `VIBESTUDIO_HOME`. A browser audit checks every store tab at 1440, 1024 and 390 px for overflow.

**Storage trade-offs (local-first by design)**

| Data | Where | Why |
| --- | --- | --- |
| API keys / tokens | `~/.vibestudio/vault.json` (encrypted). The data key is in `~/.vibestudio/.vault-key`; both are owner-only (chmod 600 / Windows ACL). | Never inside a project or repository, so keys can't be committed. On a shared OS account, anyone with that account can read the files. Use a separate OS user per person. |
| Your styles, prompts, sources, collections, ratings | `~/.vibestudio/store/catalog.json` | Works offline and needs no account. You share work through **Export → Import** bundles. There is no backend, so ratings are personal; community signals come from GitHub stars and licenses. |
| Built-in catalog | Shipped in the package (`src/server/catalog-builtins.ts`, `src/server/data/verified-sources.json`) | Read-only. Editing a built-in saves your own copy, which keeps the credit. |

A backend (accounts, shared ratings, synced libraries) would need user auth and server-side secret storage. It is deliberately left out: VibeStudio is a local, single-user tool.

**Secret hygiene**

- `.gitignore` blocks `.env*`, key files, vault files and `ai-settings.json`.
- `npm run secrets:check` scans tracked files for key patterns.
- The `.githooks/pre-commit` and `pre-push` hooks run that scan automatically. `npm install` enables them via `prepare`.
- To test against a scratch folder instead of your real one, set `VIBESTUDIO_HOME`.

**Licenses & inspiration**

- Every imported or linked resource shows its license and source repository, and sources without a license are marked reference-only.
- Projects whose license limits reuse (e.g. Commons Clause, AGPL) are linked rather than bundled.
- The prompt library borrows only the *structure* of prompt-gallery sites such as motionsite.ai: preview card, copy button, a details view listing best-for, tags and compatible agents. All prompts and demos here are original, and no third-party media is included.

## What's New in v0.2

- **Security:** the local server now only answers VibeStudio's own page. Other websites open in your browser can no longer call its API (CSRF), and DNS-rebinding requests are refused.
- **Live dev-server proxy works with Vite / Next.js:** root-absolute module imports (`/@vite/client`, `/src/main.tsx`, `/_next/...`), POST bodies, cookies and redirects are forwarded, and hot-reload websockets are tunneled to your dev server. Static previews also resolve `/style.css`-style paths.
- **Undo / Redo** (`Ctrl+Z`, `Ctrl+Shift+Z` / `Ctrl+Y`, plus toolbar buttons) in the Website Editor and the Video timeline — including while the preview page has focus. Slider drags collapse into one step.
- **Redesign:** one token system across the studio, Store and AI panel; new **light theme** (toggle in the top bar: System → Light → Dark); calmer top bar that fits narrow windows; proper empty states for the Inbox and a blank timeline.
- **Faster start:** Store and Video load on first visit (main bundle 575 KB → ~400 KB).
- `npm test` now builds and runs the end-to-end suite (security, proxy and HMR checks included). In the Video editor, `Ctrl+C`/`Ctrl+V` no longer switch tools.

## Development & Scripts

```powershell
cd vibestudio
npm install
npm run typecheck    # TypeScript check for server, MCP, CLI, and React web UI
npm run build        # Builds dist/ (server + CLI + MCP) and dist/web/ (Vite UI)
npm test             # Build + end-to-end verification (security, proxy/HMR, bridge, code sync, EDL sync, PNG feedback, MCP, BYOK vault, store)
npm run secrets:check  # Scan tracked files for API keys / tokens (also runs in the git hooks)
```

## Key Project Files

- `src/cli.ts` — Global `vibestudio` CLI entrypoint (`open`, `mcp`, `setup`, `doctor`, `feedback`)
- `src/mcp/server.ts` — Universal stdio MCP server (11 tools, including the component picker MCP App, plus one tool only the picker view can call)
- `src/mcp-app/` — Component picker view, built into one file (`dist/mcp-app/components.html`) by `vite.mcp-app.config.ts`
- `src/shared/components.ts` — Component variant library: the CSS each preview draws is the CSS the agent receives
- `src/server/index.ts` — Express + WebSocket studio server, same-origin proxy, and API routes
- `src/server/bridge-script.ts` — Injected live DOM inspector, hover spotlight, and live theme/font bridge
- `src/server/code-sync.ts` — Hybrid direct code sync with automatic `.vibestudio/backups/`
- `src/server/timeline-io.ts` — HyperFrames / `edl.json` timeline I/O & FFmpeg export generator
- `src/server/marketplace.ts` & `src/server/store-extras.ts` — Live Fontsource, Iconify, Tweakcn, React Bits, shadcn, Brand `DESIGN.md`, Prompts, Skills, Blueprints, Shaders, and Micro-SFX stores
- `src/server/secret-vault.ts` — Encrypted per-provider BYOK key vault (write-only API, masked status, redaction)
- `src/server/user-catalog.ts` & `src/server/catalog-builtins.ts` — Editable store catalog, GitHub/awesome-list/skills import, built-in styles, schemes, backgrounds, specs and prompts
- `src/web/components/store/` — Store studio views (`StoreViews.tsx`) and live previews/demos (`Previews.tsx`)
- `src/server/ai-service.ts` — Built-in free AI router (OmniRoute, Pollinations Free, Ollama, OpenRouter) & free image generator
- `src/server/fs-browser.ts` — Visual folder browser, native Windows picker, and localhost dev-server scanner
- `src/server/agent-setup.ts` — Auto-installer for Antigravity, Claude Code, Codex, OpenCode, Cursor, Gemini CLI, and VS Code
- `src/web/` — React 19 + Vite studio UI (`App.tsx`, `WebStudio.tsx`, `VideoStudio.tsx`, `MarketplaceView.tsx`, `InteractiveDemoPreview.tsx`, `AiAssistantPanel.tsx`, `ColorPickerPopover.tsx`, `ProjectBrowserModal.tsx`, `FeedbackHub.tsx`)
- `skills/` — Agent skills installed by `vibestudio setup`: `design` (start command, with `modules.md` for optional modules), `design-reasoning`, `design-quality` and `vibestudio` (tool guide)
- `agent-instructions/AGENTS.md` — Always-on agent rules to copy into a workspace

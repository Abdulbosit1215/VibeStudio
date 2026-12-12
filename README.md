<p align="center">
  <img src=".github/assets/vibestudio-logo.svg" width="520" alt="VibeStudio">
</p>

<p align="center"><b>A visual studio that runs beside your AI coding agent. See your site or video live, change it by pointing, and show the agent exactly what to fix. Free and open source, runs on your machine, no account.</b></p>

<p align="center">
<a href="#license"><img src="https://img.shields.io/badge/license-MIT-141217?style=flat&colorA=141217&colorB=2563EB" alt="MIT license"></a>
<a href="https://www.npmjs.com/package/vibestudio-mcp"><img src="https://img.shields.io/npm/v/vibestudio-mcp?style=flat&colorA=141217&colorB=2563EB&label=npm" alt="vibestudio-mcp on npm"></a>
<a href="https://glama.ai/mcp/servers/Abdulbosit1215/VibeStudio"><img src="https://glama.ai/mcp/servers/Abdulbosit1215/VibeStudio/badges/score.svg" alt="VibeStudio MCP server on Glama" height="20"></a>
<a href="https://mcpservers.org/servers/abdulbosit1215/vibestudio"><img src="https://mcpservers.org/badge.svg" alt="Listed on mcpservers.org" height="20"></a>
<a href="https://mcprush.com/abdulbosit1215/vibestudio-mcp"><img src="https://mcprush.com/badge/vibestudio-mcp/score.svg" alt="VibeStudio MCP on mcprush: security grade A, high access, no sign-in" height="20"></a>
<img src="https://img.shields.io/badge/node-18%2B-141217?style=flat&colorA=141217&colorB=2563EB" alt="Node 18 or later">
<a href="#mcp-tools"><img src="https://img.shields.io/badge/MCP-11%20tools-141217?style=flat&colorA=141217&colorB=2563EB" alt="11 MCP tools"></a>
<a href="#security-and-privacy"><img src="https://img.shields.io/badge/API%20keys-your%20own-141217?style=flat&colorA=141217&colorB=2563EB" alt="Bring your own API keys"></a>
</p>

> VibeStudio does not replace your coding agent. It opens your project next to it, lets you inspect, edit and mark up what you see, and hands that to the agent over MCP as exact selectors, computed styles, diffs and an annotated screenshot. Works with Antigravity, Claude Code, Codex, OpenCode, Cursor, Gemini CLI and VS Code.

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/Abdulbosit1215/VibeStudio@a2a7388262b209b8386deb4eecfa02d9e8786b2a/.github/assets/vibestudio-demo.mp4"><img src=".github/assets/vibestudio-demo-poster.png" width="880" alt="Watch the 68-second VibeStudio demo: point at an element, pin feedback, your agent fixes the source over MCP, and the same flow for a video timeline."></a>
  <br><sub>Watch the demo (1:08, with narration). Voiceover made with ElevenLabs.</sub>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/how-it-works-dark.svg">
    <img src=".github/assets/how-it-works-light.svg" width="880" alt="Open your project, point at an element, pin what's wrong, your agent fixes it over MCP, check the live preview, then resolve. If it is not right yet, pin again.">
  </picture>
</p>

**Contents:** [Why](#why) · [Install](#install) · [Try it](#try-it) · [How it works](#how-it-works) · [/design and agent skills](#design-and-agent-skills) · [MCP tools](#mcp-tools) · [Security and privacy](#security-and-privacy) · [Development](#development) · [Changelog](#changelog) · [License](#license)

## Why

Telling an agent "make the second button less loud" in words is slow and vague. It guesses which button, guesses the fix, and you go round again.

- **Point instead of describe.** Click the element, pin the problem, and the agent gets its selector, styles, source hints and a screenshot with your marks burned in.
- **Works with the agent you already use.** One MCP server and one skill set, installed into every agent it finds.
- **Websites and video in one place.** A Figma-style live editor for pages and a multi-track editor for video and audio.
- **Your keys stay yours.** Free AI works without a key. Keys you add are encrypted outside every project and never sent back to the browser.

## Install

Needs [Node.js](https://nodejs.org) 18 or later.

```powershell
npm install --global vibestudio-mcp
```

This installs the `vibestudio` command. Don't run `npm install -g vibestudio`: that name on npm belongs to a different package.

Each release is also on [GitHub Packages](https://github.com/Abdulbosit1215/VibeStudio/packages) as `@abdulbosit1215/vibestudio-mcp`, but installing from there needs a GitHub token, so use npm unless you need that copy. See [Releases](https://github.com/Abdulbosit1215/VibeStudio/releases) for what changed in each version.

<details>
<summary>Install from source instead</summary>

Needs git as well.

```powershell
git clone https://github.com/Abdulbosit1215/VibeStudio.git
cd VibeStudio
npm install
npm run build
npm link
```

`npm link` adds the `vibestudio` command from your copy.

</details>

Then connect your coding agents (MCP server and skills, with automatic config backups):

```powershell
vibestudio setup --all-detected
```

<details>
<summary>Add the MCP server by hand instead</summary>

`setup` also installs the agent skills; adding the server by hand gives you the 11 tools only. Every config runs `vibestudio mcp`.

**Claude Code**

```powershell
claude mcp add vibestudio -- vibestudio mcp
```

**Codex**

```powershell
codex mcp add vibestudio -- vibestudio mcp
```

**Cursor** (`~/.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "vibestudio": { "command": "vibestudio", "args": ["mcp"] }
  }
}
```

**VS Code** (`mcp.json` in your user settings, or `.vscode/mcp.json` in a project)

```json
{
  "servers": {
    "vibestudio": { "type": "stdio", "command": "vibestudio", "args": ["mcp"] }
  }
}
```

On Windows, if an agent can't start `vibestudio`, use `"command": "node"` with `"args": ["<npm global folder>/node_modules/vibestudio-mcp/dist/cli.js", "mcp"]`. `npm root -g` prints that folder. This is what `setup` writes.

</details>

## Try it

```powershell
# Open a website or video project folder
vibestudio open "C:\path\to\your\project"

# Or attach to a running dev server (Vite, Next.js, React)
vibestudio open "C:\path\to\your\project" --url http://localhost:5173

# See which agents are connected
vibestudio doctor
```

Open **http://127.0.0.1:4177**. Then, in your agent's chat, type `/design` with a task, or say "check my feedback" after you pin something.

## How it works

### Website editor

<p align="center"><img src=".github/assets/screenshots/website-editor.png" width="880" alt="The website editor with the Relay headline selected: the quick-edit bar above it, the code peek card and the Customize drawer on the right"></p>

- **Your whole site, live.** Opens a project folder or proxies a running dev server on the same origin, with hot reload, cookies and POST requests passed through. Desktop, tablet and phone previews.
- **Point and inspect.** Hover any element for a plain label (`Button`, `Card`, `Navigation`), spacing guides and an optional HTML and styles card.
- **Edit in place.** A quick bar for fill, text, size and weight; a colour studio with page colours, palettes, gradients and an eyedropper; a drawer for fonts, corners, shadows, borders, spacing and opacity. Undo and redo with `Ctrl+Z` and `Ctrl+Shift+Z`.
- **Save to code.** Patches `:root` variables, writes `vibestudio.overrides.css`, applies unambiguous text edits with backups in `.vibestudio/backups/`, and records the diffs for your agent.

### Video and audio editor

<p align="center"><img src=".github/assets/screenshots/video-editor.png" width="880" alt="The video editor playing the VibeStudio logo animation, with the media bin, clip settings and a multi-track timeline"></p>

- **Imports** HyperFrames and `edl.json` projects, or any folder of video, images and audio.
- **Multi-track timeline** with video, overlay, title and three audio tracks, snapping, trim, razor split (`C`), speed, transforms and text overlays.
- **Mixer** with waveforms, mute, solo, gain, pan, fades and a master meter.
- **Saves back** to `edl.json`, HyperFrames `index.html` and `.vibestudio/timeline.json`, and writes FFmpeg render scripts.

### Show My Agent

<p align="center"><img src=".github/assets/screenshots/show-my-agent.png" width="880" alt="A red box drawn around the Start free button with the Box tool, ready to send with Show My Agent"></p>

- Draw pins, boxes or arrows on a page or a paused video frame, then click **Show My Agent**.
- VibeStudio saves an annotated PNG with selectors, computed styles, source hints and diffs (or timecode, frame and active layers for video) to the MCP queue, and copies a brief to your clipboard.
- When the agent resolves the feedback or highlights an element, the open studio updates live.
- A status pill in the top bar shows what your agent is doing as it works ("Claude Code is reading a note"), then how many fixes wait for your review or how many notes still wait for the agent. Click it to open the Inbox.
- When your agent marks a note fixed, press **Review fix** in the Inbox. VibeStudio reloads your page at the same screen size, takes an after shot, and shows it next to the before (slider or side by side). Approve it, or reopen it with what is still wrong and your agent picks it up again.
- The Inbox's **Activity** tab lists every VibeStudio tool your agent called in this project, with times and what each call was about.

### Store and free AI

<p align="center"><img src=".github/assets/screenshots/store.png" width="880" alt="The Brand style studio in the Store: style presets you can try live on your site or send to your agent"></p>

- **Store:** 84 brand design systems, interactive component demos, master prompts, agent skills, 2,193 Fontsource fonts, Tweakcn colour schemes, Iconify icons, section blueprints, backgrounds and CSS effects. Try one on your site, or send it to your agent. Every item shows its licence and source.
- **Free AI co-pilot and image generator** (`Ctrl+J`): works without a key through Pollinations, and detects a local OmniRoute or Ollama, or OpenRouter free models. Generated images land in `<project>/assets/ai-generated/`.
- **Project switcher** (`Ctrl+K`): folder browser, recent projects and running localhost servers.

## /design and agent skills

`vibestudio setup` installs four skills into each agent:

| Skill | Job |
| --- | --- |
| `design` | The `/design` command: plan in 8 lines, build, check once, report |
| `design-reasoning` | The 8-line plan: job, idea from the subject, the rejected option, tokens |
| `design-quality` | Seven countable rules, the avoid list, one check with two screenshots |
| `vibestudio` | Which MCP tool to call, the feedback loop and the costly mistakes |

```text
/design pricing page for Relay
/design fix the nav spacing
/design review hero, pricing, faq
/design emil review the pricing section
/design keep emil also: dark mode only
/design options
```

- **Verbs:** `build` (default), `fix`, `review` (findings only, ranked P0 to P3) and `options`. Words go in any order.
- **`also: …`** adds a wish. **`keep`** saves modules and wishes for every later run in `.vibestudio/design.txt`.
- **Optional modules:** `impeccable`, `taste`, `emil`, `reanimate` and `getlayers` are separate open-source skills you install yourself. `skills/design/modules.md` says which step each one takes over, what it needs and what to watch for. The agent reads it only when you name a module.
- **Component picker:** right after its plan, `/design` shows three live variants of each component (button, input, card, nav, hero, features, pricing, faq) inline in the chat, drawn in your project's colours. You pick while the agent keeps building; it reads your picks before styling. Inline pickers need a host that renders MCP Apps, such as the Antigravity App 2.34+, Claude or VS Code. Elsewhere the options come as text.

`agent-instructions/AGENTS.md` holds about 15 lines of always-on rules to copy into your workspace.

## MCP tools

`vibestudio mcp` runs a local stdio MCP server with 11 tools:

| Tool | What it does |
| --- | --- |
| `vibestudio_status` | Session, project and studio state |
| `vibestudio_open` | Open the studio on a project or dev server |
| `vibestudio_get_feedback` | List open feedback |
| `vibestudio_get_feedback_detail` | One item with its annotated screenshot |
| `vibestudio_resolve_feedback` | Close an item with a summary |
| `vibestudio_get_visual_edits` | Edits made in the studio, as diffs |
| `vibestudio_get_timeline` | The video timeline |
| `vibestudio_update_timeline_clip` | Change a clip |
| `vibestudio_highlight_in_studio` | Point the user at an element or timestamp |
| `vibestudio_pick_components` | Open the inline component picker |
| `vibestudio_get_picks` | The CSS of the picked components |

A twelfth tool, `vibestudio_record_pick`, is hidden from the model and only the picker view can call it.

## Security and privacy

- **Local only.** The server listens on `127.0.0.1` and refuses requests from other websites and other host names (CSRF and DNS rebinding).
- **Your own keys.** One key per provider (OpenRouter, OpenAI-compatible, Anthropic, custom, OmniRoute, GitHub, Pollinations), encrypted with AES-256-GCM in `~/.vibestudio/vault.json`. The data key is a separate file, and both are readable only by your user. The browser can only write a key or see `••••last4`.
- **Nothing to commit by accident.** `.gitignore` blocks env, key and vault files, and `npm run secrets:check` runs in the pre-commit and pre-push hooks.
- **Site copy safeguards.** Copying a page refuses private, loopback and cloud-metadata addresses, strips scripts and records a permission note. Only copy sites you own or may reuse.
- **No backend.** Styles, prompts and ratings live in `~/.vibestudio/store/`. Share them with export and import bundles.

An independent review on mcprush grades VibeStudio's security A:

<a href="https://mcprush.com/abdulbosit1215/vibestudio-mcp"><img width="380" height="200" src="https://mcprush.com/badge/vibestudio-mcp/card.svg" alt="VibeStudio MCP on mcprush: security grade A, no sign-in" loading="lazy"></a>

## Development

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, and pull request guidance, [SECURITY.md](SECURITY.md) to report a vulnerability privately, and the [Code of Conduct](CODE_OF_CONDUCT.md).

```powershell
npm run typecheck      # server, MCP, CLI and web UI
npm run build          # dist/ and dist/web/
npm test               # build + end-to-end checks (security, proxy, MCP, vault, store)
npm run secrets:check  # scan tracked files for keys and tokens
```

Set `VIBESTUDIO_HOME` to test against a scratch data folder.

The `Dockerfile` runs only the MCP server, for directories that start it to list its tools: `docker build -t vibestudio-mcp .` then `docker run -i --rm vibestudio-mcp`. For normal use, install from npm, since the studio needs your project folders and a browser.

<details>
<summary>Key files</summary>

- `src/cli.ts`: the `vibestudio` command (`open`, `mcp`, `setup`, `doctor`, `feedback`)
- `src/mcp/server.ts`: the stdio MCP server
- `src/mcp-app/`: the component picker view, built into `dist/mcp-app/components.html`
- `src/shared/components.ts`: component variants; the CSS a preview draws is the CSS the agent gets
- `src/server/index.ts`: Express and WebSocket server, same-origin proxy and API routes
- `src/server/bridge-script.ts`: the live inspector injected into the preview
- `src/server/code-sync.ts`: saving edits to code with backups
- `src/server/timeline-io.ts`: timeline import, export and FFmpeg scripts
- `src/server/secret-vault.ts`: the encrypted key vault
- `src/server/marketplace.ts`, `store-extras.ts`, `user-catalog.ts`, `catalog-builtins.ts`: the store
- `src/server/ai-service.ts`: the free AI router and image generator
- `src/server/agent-setup.ts`: installer for each coding agent
- `src/web/`: the React 19 and Vite studio UI
- `skills/`: the agent skills; `agent-instructions/AGENTS.md`: always-on rules

</details>

## Changelog

**Latest (0.5.1):** the npm package ships the agent skills again, so `vibestudio setup` installs them. 0.5.0 brought the `/design` command, the inline component picker and a calmer interface.

Every version is in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Resources listed in the store, and the optional `/design` modules, keep their own licences; each one shows its licence and links to its source.

You are free to use VibeStudio in personal and commercial work. If it helps your product, a credit or a link back to this repository is appreciated, though not required.

# /design modules

Optional. Read only the section for the module the user named. Each module is a separate skill or MCP that
the user installs. This file names it and does not copy it. When a module is not installed, say so in one
line and use the VibeStudio default for that step.

## Who owns each step (one owner per step)

| Step | VibeStudio default | Hand it to a module when | Don't also run |
|---|---|---|---|
| Plan and tokens | `design-reasoning` 8-line plan | **taste**: a company or marketing site, and its dealt palette, fonts and hero are fine. **getlayers**: building from its library. **impeccable** `shape`: the UX flow is unclear before visuals. The module's output fills the plan's Tokens line. | a second planner |
| Component shapes | `vibestudio_pick_components` | **getlayers** compositions, for library builds. **emil** `prototype`, when one piece needs several live versions. | impeccable `live` or `generate` (same job as the picker) |
| Motion | the quiet motion rules in `design-quality` | **emil** `animate` or `choreograph` for new motion. **reanimate** to match a reference you may use. | impeccable `animate`, taste moments, getlayers reveal: keep one motion source |
| Check and review | the `design-quality` pass | **impeccable** `critique` (UX) and `audit` (technical). **emil** `review-animations` for motion, `break-ui` for worst-case data. **taste** checker only on pages taste built. | the taste checker and impeccable `detect` on the same page |
| 3D and WebGL | none | **getlayers** (paid library), or **reanimate** `--gl` to match a reference | taste effects on top |

## impeccable
- **Repo:** github.com/pbakaus/impeccable, Apache-2.0.
- **Use for:** checking and steering an existing page: `critique`, `audit`, `polish`, `harden`, `clarify`,
  `bolder`, `quieter`, `typeset`, `layout`. Name one command and one narrow target, for example
  `/impeccable critique the pricing table`. If the host has no slash commands, ask for it by name.
- **Replaces here:** step 3, the check. With `shape`, also step 1.
- **Needs:** `npx impeccable install`. Antigravity is a listed target; its global folder is
  `~/.gemini/config/skills/`. The engine binary downloads once to `~/.impeccable/bin/`, and Windows
  uses `scripts/impeccable.cmd`.
- **Note:** it writes `PRODUCT.md`, `DESIGN.md` and `.impeccable/`. Its automatic design hook is not
  listed for Antigravity. `live` runs a `package.json` script when it applies copy edits, so read that
  script first.

## taste
- **Repo:** github.com/Leonxlnx/taste-skill, skill `design-taste-frontend`, MIT.
- **Use for:** a whole company, product, shop or place website from one brief. It classifies the
  business, deals a palette, fonts and hero layout, then checks the page in headless Chrome.
- **Replaces here:** step 1 tokens and layout, and step 3 for pages it built.
- **Needs:** `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"`,
  Node 22+, and Chrome, Edge or Chromium. ffmpeg is optional.
- **Note:** it copies its `assets/` into the project and enforces its own system: one section per screen,
  equal edges, effects only on software, tech and gaming pages. That system may clash with an existing
  project's conventions. Its SKILL.md is about 31 KB, the largest module here, so use it for full sites,
  not small fixes.

## emil
- **Repo:** github.com/emilkowalski/skills, MIT. About 20 separate skills.
- **Use for:** motion and interaction polish. `animate` builds new motion, `choreograph` coordinates
  groups, `review-animations` is a strict motion review, `break-ui` tests worst-case data,
  `fix-layout-shift` finds layout shifts, and `emil-design-eng` covers component polish. Unsure which
  one? Use `ask-emil`, its router.
- **Replaces here:** motion in step 2. With `review-animations` or `break-ui`, part of step 3.
- **Needs:** `npx skills@latest add emilkowalski/skills`. In Claude Code they are namespaced
  (`/emil:animate`).
- **Note:** install only the skills you use. Every installed skill adds its description to each session.
  `animate-expo` and `write-swift` target React Native and Swift.

## reanimate
- **Repo:** github.com/NiazMorshed2007/reanimate, MIT.
- **Use for:** matching motion from a reference: a URL, a screen recording, an mp4, a gif or a Lottie
  file. It records the reference, rebuilds the motion, records the copy and compares the two.
- **Replaces here:** motion in step 2, for that one element.
- **Needs:** `npx skills add NiazMorshed2007/reanimate -g`, and Bun 1.1+. The first run downloads about
  250 MB (ffmpeg and Playwright Chromium).
- **Note:** it is tested only on macOS and Linux with Claude Code; Windows is untested. Use its default
  "moves the same" level and keep this project's own look. Clone only what the user may use, since
  another site's fonts, images and code stay its owner's. Add `.reanimate/` to `.gitignore`.

## getlayers
- **Repo:** github.com/textura-agency/getlayers-plugin. The repo has no licence file; the library is a
  hosted service.
- **Use for:** sites, 3D scenes, video backgrounds and motion built from the GetLayers library.
- **Replaces here:** steps 1 and 2 (Style, templates, compositions) and the picker.
- **Needs:** a paid GetLayers plan and its remote MCP at `https://mcp.getlayers.ai/mcp` with a login. It
  is packaged as a Claude Code plugin. Whether Antigravity accepts this remote MCP and its login is not
  verified.
- **Note:** call `getlayers_start` first and follow its flow. In an existing project, adapt its output
  to the project's stack instead of switching to its Next.js starter. It downloads media into the
  project and writes `getlayers.json`.

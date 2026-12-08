# VibeStudio tool reference

Open this only when a call fails or you are unsure about a tool's arguments. The choosing rule and the feedback loop are in `../SKILL.md`.

## `vibestudio_status`
- **Does:** returns `rootDir`, `projectName`, `projectType`, `studioUrl` (null when no studio is running),
  `openFeedbackCount`, `totalFeedbackCount`, `stagedVisualEdits`, and the timeline's clip, track and duration totals.
- **Use when:** you start a session, or you need to know whether the studio is running before highlighting.
- **Not when:** you need the feedback itself. It gives counts only.
- **Call:** `{}` or `{ "projectDir": "C:/work/relay-launch" }`.
- **Example:** `openFeedbackCount: 2, stagedVisualEdits: 0, studioUrl: null` means: read the feedback,
  skip visual edits, and call `vibestudio_open` before any highlight.
- **Mistakes:** expecting `get_feedback` to return the same number. The count includes `in_progress`
  items and the list defaults to `open`, so use `status: "all"` if they differ. Without `projectDir` it
  uses the active studio session, then the MCP server's working folder, which may not be your workspace.

## `vibestudio_open`
- **Does:** points the studio at a project folder. If a studio already runs on the port, it switches
  project. Otherwise it starts one inside the MCP server process. Returns the URL for the user.
- **Use when:** the user asks to open or see the project, or `studioUrl` is null and you need the studio.
- **Not when:** status already shows the studio on this project. Do not call it after every edit.
- **Call:** `{ "projectDir": "C:/work/relay-launch" }`. Optional: `"devUrl": "http://localhost:5173"`
  for a running dev server, `"port": 4177` (the default).
- **Mistakes:** a relative `projectDir` resolves against the MCP server's folder, not your workspace, so
  always pass an absolute path. A studio started by this tool stops when your agent session ends. If the
  user wants it to stay open, ask them to run `vibestudio open <dir>` in a terminal.

## `vibestudio_get_feedback`
- **Does:** lists feedback items with `id`, `status`, `workspace` (web or video), `category`, `severity`,
  `title`, `note`, `selector`, `timecode`, `screenshotPath`, `editsCount` and `createdAt`.
- **Use when:** the user says "check feedback", or status shows open feedback.
- **Not when:** you are about to fix something. The list has no styles, source hint or image.
- **Call:** `{}` for open items, or `{ "status": "all" }`. Values: `open`, `in_progress`, `resolved`, `all`.
- **Mistakes:** fixing from the title alone. Forgetting that resolved items are hidden by default.

## `vibestudio_get_feedback_detail`
- **Does:** returns the full packet for one id: a ready-to-act brief (what is wrong, selector, source file
  hint, computed styles, before and after edits, viewport, video timecode and tracks), the raw JSON, and
  the annotated screenshot as an image when there is one.
- **Use when:** before changing code for any item. Every item, every time.
- **Not when:** you want the list of items. Use `vibestudio_get_feedback`.
- **Call:** `{ "id": "fb_..." }` using an id from the list.
- **Example:** the note says "headline too long" and the screenshot shows a box around the third line at
  390 px. Fix the line length at every width, not only at 390 px.
- **Mistakes:** skipping the screenshot. Editing a generated override instead of the file named in the
  source hint. Fixing only the viewport in the packet and breaking other widths.

## `vibestudio_resolve_feedback`
- **Does:** marks one item resolved with your summary and changed files. The studio updates live.
- **Use when:** the fix for that item is saved in source and you have looked at the result.
- **Not when:** the fix does not exist yet, or you could not fix it. Leave it open and tell the user why.
  Do not resolve a batch of items with one generic note.
- **Call:** `{ "id": "fb_...", "summary": "Headline capped at 17ch with text-wrap: balance, no orphan from 360 to 1600 px", "filesChanged": ["styles.css"], "resolvedBy": "Antigravity" }`
- **Mistakes:** a vague summary such as "fixed". Absolute paths in `filesChanged` (use project-relative paths).

## `vibestudio_get_visual_edits`
- **Does:** returns every tweak the user made by hand in the Web Studio: `selector`, `elementLabel`,
  `mode` (`style`, `text` or `css-var`), `property`, `before`, `after`, `synced` and `sourceFile`.
- **Use when:** the user says they tweaked something in the studio, or `stagedVisualEdits` is above 0.
- **Not when:** you want the edits attached to one feedback item. They come with that item's detail.
- **Call:** `{}`
- **Example:** `{ mode: "css-var", property: "--accent", after: "#6b5af2" }` means: change the token
  where it is declared in source, not on one element.
- **Mistakes:**
  - Pasting edits in as `!important` rules. The studio's own sync can write `vibestudio.overrides.css`
    with `!important` and link it in `index.html`. Fold each value into the real rule or token, then
    delete the matching override. When the file is empty, delete it and its `<link>`.
  - Applying an older edit. When several edits share a selector and property, the last one wins.
  - Expecting the list to empty itself. No MCP tool clears edits, so say in your report which edits you folded.

## `vibestudio_get_timeline`
- **Does:** returns the whole timeline as JSON: `fps`, size, `duration`, `tracks` (`id`, `name`, `kind`),
  `clips` (`id`, `trackId`, `kind`, `start`, `duration`, `mediaStart`, `rate`, `volume`, `text`) and `markers`.
- **Use when:** before any timeline change, to get real clip and track ids.
- **Not when:** you already read it this turn. The result is large, so read it once and note the ids.
- **Call:** `{}`
- **Mistakes:** guessing ids. New projects get the tracks `track-v2` (overlays), `track-v1` (video),
  `track-t1` (titles), `track-a1` (voice), `track-a2` (music) and `track-a3` (effects), but a project can
  differ, so use what the read returns.

## `vibestudio_update_timeline_clip`
- **Does:** if `clipId` exists, changes only the fields you pass. If it does not exist, inserts a new clip.
  Saves `.vibestudio/timeline.json` and refreshes the studio. It does not write `edl.json` or HyperFrames
  files. The user syncs those from the studio.
- **Use when:** you set the timing, text, speed, volume or source of one clip.
- **Not when:** you have not read the timeline yet, or the work is web or CSS work.
- **Call (new title card):** `{ "clipId": "title-2", "trackId": "track-t1", "kind": "text", "text": "Drag a deal. It's live.", "start": 4, "duration": 4 }`
- **Mistakes:** a typo in `clipId` adds a new clip instead of updating one, so check that the reply says
  "Updated" and not "Added". New clips default to `track-v1` (`track-a1` for audio), kind `text`, start 0
  and 5 seconds, so always pass `trackId`, `kind`, `start` and `duration` when adding. An unknown
  `trackId` is rejected. `volume` runs from 0 to 2, and `rate` 1 is normal speed.

## `vibestudio_highlight_in_studio`
- **Does:** tells the open studio to select and scroll to a CSS selector, or to move the video playhead to
  a time, with an optional toast message.
- **Use when:** a first version or a fix is ready and you want to show the user where to look.
- **Not when:** no studio is running (call `vibestudio_open` first), or you want to verify a fix. It only points.
- **Call:** `{ "selector": "#hero-title", "message": "New headline, ready for review" }` or `{ "timecodeSec": 4 }`.
- **Mistakes:** a selector that matches nothing or many elements. Use an id, or the selector from the
  feedback packet. If the reply says the studio could not be reached, call `vibestudio_open` and try again.

## `vibestudio_pick_components`
- **Does:** shows live previews of 3 variants for each component you list, drawn with your plan tokens,
  inline in the chat. The user picks one per component while you keep working. Each pick is saved to
  `.vibestudio/picks.json` at once. Earlier picks are kept, so a later call only asks for the new components.
  Components: `button`, `input`, `card`, `nav`, `hero`, `features`, `pricing`, `faq`.
- **Use when:** a new page, screen or restyle that builds any of those components, right after your plan.
- **Not when:** a small fix, a feedback round, or a brief that already says how those components look.
- **Call:** `{ "components": ["nav", "hero", "pricing", "faq"], "target": "Relay pricing page", "theme": { "bg": "#fbfaf7", "surface": "#f1efe8", "ink": "#1d1f1c", "muted": "#62675f", "accent": "#2f5d50", "font": "Instrument Sans", "radius": 6, "brand": "Relay" } }`.
- **Reply:** in chats that show MCP Apps (Antigravity App 2.34+, Claude, VS Code): one line telling you to
  keep building. In other chats it returns the options as text. Ask the user to reply with their picks,
  then record the reply with `vibestudio_get_picks` and `set`.
- **Mistakes:**
  - Waiting for the picks. Build structure and content first.
  - Listing components the task doesn't build. Each one costs the user a decision.
  - Leaving out `theme`. The previews then use neutral defaults, and the user judges shapes in the wrong colours.

## `vibestudio_get_picks`
- **Does:** returns the theme variables once, then the layout note and exact CSS for each picked
  component, and lists the ones not picked yet. Unpicked components cost no tokens.
- **Use when:** right before you style a picked component, and once before you finish.
- **Not when:** at the start of the task, because the user has not picked yet.
- **Call:** `{}`. To record picks from a chat reply: `{ "set": { "button": "outline", "hero": "split" } }`.
- **Example:** `Hero: Text and visual. Two columns when the container is at least about 600px wide…` followed
  by `.hero{…}`. Use the class names as given, or map them to the project's own components.
- **Mistakes:**
  - Pasting the variables as a second token set. Map `--accent`, `--ink` and the rest to the project's
    existing tokens.
  - Ignoring a pick that arrived after you styled that component. The last call before you finish
    shows it, so restyle that component.

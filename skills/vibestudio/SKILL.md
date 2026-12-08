---
name: vibestudio
description: Tool guide for the 11 VibeStudio MCP tools (live web inspector, video timeline, in-chat component picker, and the user's visual feedback inbox). Use when the user says "check my feedback" or "fix what I marked", asks to open a project in VibeStudio, wants style or text tweaks from the studio applied to source, or wants the video timeline read or edited.
metadata:
  version: "4"
  source: vibestudio
---

# VibeStudio tools

The user marks problems and tweaks styles or clips in a local studio. You read them with these tools and
make the real change in source files. State lives in the project's `.vibestudio/` folder, so every tool
except `vibestudio_highlight_in_studio` works even when the studio page is closed.

## The rule
**Read before you write, narrowest read first. Write only after the source change is saved.**

| You need | Call | Not |
| --- | --- | --- |
| Project, studio URL, counts | `vibestudio_status` | `get_feedback` for counts |
| What the user marked | `vibestudio_get_feedback` | Fixing from this list |
| One item in full, with its screenshot | `vibestudio_get_feedback_detail` | Guessed ids |
| Tweaks the user made by hand | `vibestudio_get_visual_edits` | It, for one item's edits (they come in the detail) |
| The studio on a folder | `vibestudio_open` | It, when status already shows a `studioUrl` |
| Show the user where to look | `vibestudio_highlight_in_studio` | It, as proof that a fix works |
| Clip and track ids | `vibestudio_get_timeline` | It, for web work |
| Change or add one clip | `vibestudio_update_timeline_clip` | It, before reading the timeline |
| Close a fixed item | `vibestudio_resolve_feedback` | It, before the fix exists |
| The user picking how a button, card or section looks | `vibestudio_pick_components` | Waiting for the picks |
| The CSS of what the user picked | `vibestudio_get_picks` | Styling a listed component without it |

## Feedback loop ("check my feedback", "fix what I marked")
1. `vibestudio_status`.
2. `vibestudio_get_feedback` (default `open`).
3. For each item, `vibestudio_get_feedback_detail`. Read the note, selector, source hint and viewport,
   and look at the screenshot.
4. Only if the user made live tweaks: `vibestudio_get_visual_edits` or `vibestudio_get_timeline`.
5. Change the real source (CSS, Tailwind, React, HTML, `edl.json`, HyperFrames). No hacks and no
   `!important` overrides.
6. Look at the result once. For layout changes, check 390 and 1440 px wide.
7. `vibestudio_resolve_feedback` with the id, one specific line and `filesChanged` (relative paths).
8. Optionally `vibestudio_highlight_in_studio`.

Report the items you resolved and the items left open, with the reason.

## The mistakes that cost the most
- Fixing from the list or the title alone. Always read the detail and its screenshot first.
- A relative `projectDir`. It resolves against the MCP server's folder, so pass an absolute path.
- A wrong `clipId` adds a new clip. Check that the reply says "Updated". When adding a clip, pass
  `trackId`, `kind`, `start` and `duration`.
- Styling a component listed in `vibestudio_pick_components` without calling `vibestudio_get_picks`
  first, or never calling it again before you finish. Picks keep arriving while you work.
- Pasting visual edits in as overrides. Fold each value into the real rule or token. Delete the matching
  lines in `vibestudio.overrides.css`, and when that file is empty, delete it and its `<link>`.

## Saving tokens
- Call only the tools the task needs, and don't repeat a read you made this turn.
- Open the screenshot only for items you are about to fix.
- The full per-tool guide is in `reference/tools.md` next to this file. Open it only when a call fails or
  you are unsure about a tool's arguments.

To open the studio for the user, call `vibestudio_open` with the project's absolute path (plus `devUrl`
if it runs on a dev server), or have them run `vibestudio open <project-dir>`. Give them the
`http://127.0.0.1:<port>` link.

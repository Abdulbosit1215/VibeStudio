---
name: design
description: Start a design task and finish it in few steps and few tokens: build, fix or review a page, screen, component or video edit, or a VibeStudio feedback round. Use when the user types /design or asks for UI work. Runs plan, build, one check, report; optional modules load only when named.
metadata:
  version: "3"
  source: vibestudio
---

# /design: start acting

The user's message is the brief, so start now. Don't restate it, and don't ask for confirmation unless a
wrong guess would waste the whole build.

## Commands
`/design [verb] [modules] [task]`. Words in any order, `+` optional, case ignored. Never wait for
missing options; with none given or saved, load no module.
- **Verbs:** `build` (the default), `fix` (a small change: one-line plan, no picker), `review` (review
  only: run step 3, list findings P0 broken to P3 polish with file and fix, edit nothing until the user
  picks) and `options` (list these commands and the saved defaults, then stop).
- **Modules:** `impeccable` `taste` `emil` `reanimate` `getlayers`. Read only that module's section and
  the owner table in `modules.md` (next to this file). One owner per step; never stack two. Not
  installed: say so in one line and go on without it.
- **`also: …`** (to the end of the line): an extra wish for the Pinned line. It beats modules and
  defaults, never the brief's facts or the `design-quality` floor.
- **Several targets:** `review hero, pricing` runs one pass per target, one report.
- **Keep:** `/design keep emil also: dark mode only` saves modules and `also:` (not verbs) as one line
  in `.vibestudio/design.txt`. Every `/design` reads that file first if it exists, then adds what the
  message says. `no emil` drops one for this run; `/design keep none` deletes the file.

## Steps
1. **Plan.** Write the 8-line plan block from `design-reasoning`, or one line for a small fix. When the
   brief pins the look, skip the Idea and Rejected lines. For a new page or app with no modules on, end
   with one line: `Modules: impeccable, taste, emil, reanimate, getlayers (save with /design keep)`.
   - **Picker:** right after the plan, call `vibestudio_pick_components` once with the components this
     task builds and your plan tokens, and don't wait. Skip it for small fixes, feedback rounds, briefs
     that already fix those components, when a module owns component shapes, or without VibeStudio.
2. **Build the whole first version in one pass:** structure, real content, tokens and styles; motion and
   polish last. With the picker open, call `vibestudio_get_picks` right before styling a listed
   component and map its CSS to your tokens. An unpicked component gets its first variant for now.
3. **Check once.** Call `vibestudio_get_picks` again if you used the picker. Run the "Before you finish"
   pass from `design-quality`, or the checking module if one was picked. With VibeStudio, call
   `vibestudio_open` once, then `vibestudio_highlight_in_studio` on the signature element.
4. **Report** in at most 8 lines: files changed, the Idea and Signature with one reason each, modules
   used, any rule that still fails and why, and anything you could not check.

For a feedback round ("check feedback"), follow the feedback loop in the `vibestudio` skill instead of
steps 1 and 2.

## Token budget
- **Plan:** at most 8 lines before the first edit.
- **Reading and editing:** only the files and parts you change; never re-read what you just wrote;
  edit in place.
- **Tools:** one short line before each call. `vibestudio_get_picks` right before styling, not at the
  start.
- **Checking:** one pass, two screenshots. A second pass only for rules that still fail.
- **Skills:** `design-reasoning` at step 1, `design-quality` at step 3, one `modules.md` section per
  picked module, and the `vibestudio` tool reference only when a call fails.

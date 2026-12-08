---
name: design-reasoning
description: How to decide a design before building it, in at most 8 lines - purpose, the idea taken from the subject, one rejected alternative with the reason, and the tokens. Use before writing UI code for a page, screen, component, restyle or video edit, and whenever the look, structure or copy is left open.
metadata:
  version: "3"
  source: vibestudio
---

# Design reasoning: decide in 8 lines, then build

Decide before you build, then start building. The plan is at most 8 lines. It is a decision, not an essay.

## The plan block
```
Job        who it is for, and the one thing it must get them to do
Have       the real content: product facts, data, copy (missing → "Assumption: …")
Pinned     values the brief fixes: colours, fonts, copy, sections. Use them exactly.
Idea       the concept, taken from this subject (see below)
Signature  the one bold element; everything else stays quiet
Rejected   the other direction you considered, and why it fits the job worse
Tokens     bg / surface / ink / muted / accent hex | family + 4 sizes | radius S / L | spacing step
Risk       the most likely way this turns generic, which you will check first
```

For a small fix (one feedback pin, a spacing tweak), write one line instead: what changes and why.

## Where the idea comes from
Originality comes from the subject, not from a style.
- Start with the real thing: the product's own interface, data, numbers, materials and vocabulary.
- Shape the page around what is most characteristic of it, for example a live app, a real number or a
  real workflow.
- **Weak:** "a dark, modern SaaS page". It fits any product, so it says nothing.
- **Strong:** "the page is the pipeline: the hero is the live board, and each section answers a
  question the board raises". Only this product could have it.

## Rules for deciding
- **Explore without writing it all down.** Weigh two or three directions in your head and write down only
  the one you rejected and why, in one line.
- **Leave component shapes to the user when VibeStudio is connected.** Your plan decides the idea and the
  tokens. Which button, card or section layout to use, the user picks with `vibestudio_pick_components`
  while you build (see `/design`).
- **Every reason points at the job, the audience or a constraint.** "It looks clean" is not a reason.
- **Run a generic check.** If you would write the same plan for a similar product, change the Idea or
  the Signature before you build.
- **Ask, or assume.** Ask only when a wrong guess would waste the whole build, such as which product it
  is or who it is for. Otherwise label the assumption and keep going.

## During the work
- When feedback or a new constraint changes the plan, edit the plan line it affects. Don't patch on top.
- When the user's feedback conflicts with the plan, follow the user and name the trade-off in one line.
- Before you finish, run the `design-quality` checks.

---
name: design-quality
description: Checkable rules that keep UI, copy and video work from looking AI-generated, plus the check to run before finishing. Use while building a page, screen or component, and always before saying it is done or resolving VibeStudio feedback.
metadata:
  version: "2"
  source: vibestudio
---

# Design quality

The brief's explicit values win over everything here. These rules are countable, so check them on the
rendered page, not from memory.

## Hard rules
1. **Real only.** Every feature, plan perk, number, name and claim must exist in the product or the brief.
   No invented integrations, logos, testimonials, user counts or "trusted by" lines.
2. **Word budget.** Unless the brief says otherwise:
   - The headline is at most 10 words and the lede at most 25.
   - A feature gets at most 2 short sentences.
   - A landing page has about 500 words in total.
   - Say each fact once. Don't restate it in a second paragraph ("In the app, …").
3. **Headings state a fact.** Use a number, a verb or a name from this product. Category labels are not
   headings: "Simple pricing", "Features", "How it works", "Everything you need", "Questions teams ask".
   - **Weak:** "Simple per-seat pricing".
   - **Strong:** "$12 a person. Free for three."
4. **Vary the sections.** Two neighbouring sections never share a skeleton, such as a heading with a grey
   intro paragraph and then rows or cards. At most one section gets an intro paragraph.
5. **One bold element.** Everything else stays quiet. Cut any decoration that has no job.
6. **Hierarchy you can see.** At least three clearly different text sizes, with real contrast between
   primary and secondary text. Not every line small and grey.
7. **The floor.**
   - The page is fluid from 360 to 1600 px with no horizontal scroll, and no style edit targets only one
     screen size.
   - Text meets WCAG AA contrast (4.5:1 for body text, 3:1 for large text).
   - Keyboard focus is visible, reduced motion is respected, and the console shows no errors.

## Avoid
These are defaults, not choices. Avoid them unless the brief asks for one; then use it on purpose. Don't
swap one for its nearest cousin. Fix the cause by tying the choice to the brief.
- **Decoration:** gradient washes and gradient text, glows, glass blur panels, sparkles, and emoji used as
  bullets.
- **Layout:** identical rounded cards with one radius and one soft shadow; three equal pricing cards with
  a highlighted middle card; every section centred or every section built the same way; a big number,
  a small label and a gradient accent as the hero.
- **Stock looks:** cream background, serif and terracotta; near-black with a single acid accent.
- **Chrome:** ALL-CAPS eyebrow labels, one word of a headline coloured, "A · B · C" strings, "→" in
  buttons, and "Learn more" or "Submit" when the action is known.
- **Copy:** revolutionize, seamless, unlock, supercharge, elevate, effortless, all-in-one, next-generation.
- **Motion:** a fade-up on every section, a hover lift on every card, and parallax for its own sake.

## Before you finish (one pass, two screenshots)
1. Take screenshots at 390 and 1440 px.
2. Go through hard rules 1 to 7 and mark each one pass or fail. Fix every fail.
3. **Swap test:** put a competitor's logo on the page. If it would still fit, change the Idea or the
   Signature element.
4. **Remove one thing:** the weakest section, decoration or sentence.
5. In the report, give each main choice one reason, and list any check you could not run.

Stop after this pass when every rule passes. Do a second pass only if something still fails.

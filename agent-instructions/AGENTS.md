# Agent rules

- **Design work:** follow the `design` skill (the user may type `/design <task>`). It plans in 8 lines,
  builds, checks once and reports, and opens `design-reasoning`, `design-quality` and `vibestudio` only
  when a step needs them.
- **Brief first:** the brief's explicit values (colours, fonts, copy, sizes) win over any skill.
- **Real content only:** never invent features, numbers, logos or testimonials.
- **Responsive:** no style edits that target only one screen size. Every change must work on desktop,
  tablet and mobile.
- **No secrets:** never write API keys, tokens or `.env` values into files, logs or commits.
- **Licenses:** respect the license of every third-party resource. Use inspiration sites for structure
  only, and never copy their assets or text.
- **Read the codebase first:** learn the stack before you change it, and follow its conventions. When
  something is missing, write `Assumption: …` and continue.
- **Save tokens:** read only what you will change, edit in place, don't repeat a tool call, and keep
  replies short.

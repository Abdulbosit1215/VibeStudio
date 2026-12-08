# Accessibility

VibeStudio is a tool for people who build websites and videos with a coding agent. Everyone who makes things should be able to use it, whether they use a keyboard, a mouse, a touch screen, a screen reader, zoom, or high contrast, and whether they come to fix a bug or to add a feature. This page says what we aim for, what we have and have not checked, what we ask of contributors, and how to tell us when something gets in your way.

If you came here because something stopped you from finishing a task, go straight to [Reporting accessibility issues](#reporting-accessibility-issues).

## Priorities

We aim for WCAG 2.2 level AA. This is a goal, not a claim: nobody has formally evaluated VibeStudio against it.

What we work on first:

- **Keyboard.** Every button, tab, menu and dialog should work without a mouse, with a focus ring you can see.
- **Screen readers.** Controls have names, toggles say whether they are on, and tabs say which one is selected. Icon-only buttons carry a label.
- **Readable colour.** Text should keep a contrast of at least 4.5:1 in both the dark and light themes, and colour is never the only way something is shown.
- **Less motion.** If your system asks for reduced motion, VibeStudio turns off its animations and transitions.
- **Every screen size.** Layouts adapt to desktop, tablet and phone widths instead of hiding features on small screens.

The interface is in English only for now.

## Contributor expectations

For any change people will see or use:

- Use real buttons, links and form fields instead of clickable `div`s. Give icon-only buttons an `aria-label`.
- Make sure it works with the keyboard alone (Tab, Shift+Tab, Enter, Space, Escape, the arrow keys in tab lists and menus) and that focus is visible.
- Check text contrast in both themes. Use the colour tokens in `src/web/styles/studio.css` instead of new hard-coded colours.
- Keep it working with reduced motion turned on, and at 200% browser zoom.
- Don't write styles for one screen size only. Check desktop, tablet and phone widths.

In your pull request, say how you checked: which keyboard paths you tried, which browser and screen reader you used if any, and screenshots of both themes. `npm test` runs the build and end-to-end checks. It does not test accessibility yet, so the manual check matters.

## Reporting accessibility issues

[Open an issue on GitHub](https://github.com/Abdulbosit1215/VibeStudio/issues/new) and put "Accessibility" in the title. If you'd rather not post in public, say so in a short issue and we'll find another way to talk.

It helps to tell us:

- what you were trying to do (for example "select a heading on my page" or "trim a clip")
- which screen you were on (the editor, video studio, store, agent inbox)
- what happened, and what you expected
- your browser, operating system, and any assistive technology you use, such as a screen reader, voice control, or a magnifier

Screenshots or recordings are welcome but not needed. You never need to tell us about a disability.

### Severity

You don't need to pick one. We set it when we look at the report.

- **Blocker:** you can't finish a core task at all. For example, you can't open a project, select an element, or send a note to your agent with the keyboard or a screen reader.
- **Major:** you can finish, but only with a lot of effort or a workaround. For example, focus disappears in a dialog, or a button has no name.
- **Minor:** it's annoying but doesn't stop you. For example, low contrast on a secondary label, or an unclear focus order.

### How we respond

VibeStudio is maintained by one person, so these are best-effort targets, not guarantees:

- We reply to every accessibility report within 7 days.
- Where there's a workaround, we tell you in the issue.
- We fix blockers before other work and post updates in the issue.
- When a fix is ready we ask you to try it, if you'd like to, before we close the issue.

## Ownership and maintenance

The maintainer, [Abdulbosit1215](https://github.com/Abdulbosit1215), is responsible for accessibility. That means sorting reports, reviewing pull requests against the expectations above, and keeping this page true. We review this page with every minor release (0.6, 0.7 and so on). If someone else takes over the project, this section will name them.

## Supported environments

What we have actually used and checked:

- **Browsers:** current Chrome , Brave and Microsoft Edge on Windows 11.
- **Screen sizes:** desktop and laptop widths. We checked tablet and phone widths (down to 375 px) with browser device emulation, not on real phones or tablets.
- **Input:** mouse and keyboard.
- **Themes:** dark and light.

Not tested yet: Firefox, Safari, macOS, Linux, real touch devices, and any screen reader (NVDA, JAWS, VoiceOver, TalkBack). They may work, but we can't say they do.

## Known limitations

- **Video timeline.** Clips on the timeline are drawn on a canvas. A screen reader can't read them, and moving or trimming clips needs a mouse or touch.
- **Picking elements on your page.** Choosing an element to inspect in the live preview is done by pointing and clicking. There's no keyboard way to move through the page's elements yet.
- **No captions in video projects.** The video editor has no caption or subtitle track, so you can't add captions to videos you make with it.
- **Store previews.** The animated demos in the store respect reduced motion, but some describe their content only visually.
- **Screen readers in general.** We haven't tested with a screen reader, so expect gaps beyond the ones listed here.

If one of these blocks you, please report it. Knowing that someone needs a fix moves it up the list.

## Feedback and improvements

To suggest a change to this page or to how we handle accessibility, open an issue or a pull request that edits `ACCESSIBILITY.md`. If something is stopping you from using VibeStudio right now, use [Reporting accessibility issues](#reporting-accessibility-issues) instead so it gets triaged.

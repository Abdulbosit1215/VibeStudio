/**
 * Curated Upgrade Store catalog extensions for VibeStudio:
 * - Master Prompts Store (27 high-craft prompts distilled from studio design workflows)
 * - Agent Design Skills Store (11 real open-source agent design skills)
 * - 3-Tier Specialist UI Libraries Store (Foundations, Specialists, Design Standouts)
 * - Ready-Made Section Blueprints (10 architectural section specs with live preview types)
 * - Backgrounds, Textures & Shaders Store (8 live try-on surfaces & textures)
 * - UI Micro-Audio & Film SFX Store (8 playable zero-dependency Web Audio synth recipes)
 */

// ---------------------------------------------------------------------------
// 1. Prompts Store
// ---------------------------------------------------------------------------

export type StorePromptCategory =
  | 'full-makeover'
  | 'hero-art-direction'
  | 'design-system'
  | 'motion-3d'
  | 'ban-ai-slop'
  | 'video-film'
  | 'conversion-ux';

export type StorePromptBadge = 'Quick Win' | 'Studio Upgrade' | 'Agency Level';

export interface StorePromptItem {
  id: string;
  title: string;
  category: StorePromptCategory;
  badge: StorePromptBadge;
  summary: string;
  prompt: string;
  bestFor: string;
  tags: string[];
}

const STORE_PROMPTS: StorePromptItem[] = [
  {
    id: 'apple-museum-gallery-redesign',
    title: 'Apple Museum Gallery Redesign',
    category: 'full-makeover',
    badge: 'Agency Level',
    summary:
      'Transform the page into a calm Cupertino product gallery with edge-to-edge tiles, crisp SF-style display tracking, a single Action Blue pill CTA, and zero decorative gradients.',
    bestFor: 'Product launches, consumer apps, hardware showcases, and flagship landing pages',
    tags: ['apple', 'minimal', 'gallery', 'typography', 'high-craft'],
    prompt: `Redesign this site using an Apple Museum Gallery aesthetic:
1. Canvas & Surfaces: Alternate full-bleed #000000 dark showcase bands with crisp #f5f5f7 soft pearl bands and pure #ffffff product tiles separated by generous 80-120px vertical breathing room.
2. Typography: Pair clean neo-grotesque display type with tight negative tracking (-0.035em on H1/H2, line-height 1.04) and calm 17-19px body copy capped at 60ch measure.
3. Color Restraint: Strip all decorative rainbow gradients, neon borders, and glowing card shadows. Reserve a single Action Blue (#0071e3, hover #0077ed) exclusively for the primary pill CTA (border-radius: 999px) and inline text links.
4. Layout Rhythm: Lead with one unmistakable full-bleed hero centerpiece (headline, 1-line subhead, 1 primary pill + 1 subtle text link, dramatic product frame), followed by a 2-column edge-to-edge bento gallery.
5. Guardrails: Zero ALL-CAPS eyebrow pills, zero emoji icons, zero uniform 3-column generic icon cards. Verify mobile stacking and WCAG AA contrast across every band.`,
  },
  {
    id: 'art-directed-hero-moodboard',
    title: '3-Step Art-Directed Hero (Take vs Skip Moodboard)',
    category: 'hero-art-direction',
    badge: 'Studio Upgrade',
    summary:
      'Build one unforgettable hero section at a time using an explicit Take vs Skip art-direction brief, real visual focal points, and disciplined above-the-fold hierarchy.',
    bestFor: 'Fixing flat, forgettable hero sections before touching the rest of the page',
    tags: ['hero', 'art-direction', 'moodboard', 'focal-point', 'editorial'],
    prompt: `Rebuild ONLY the hero section right now using a disciplined 3-step art-direction workflow:
Step 1 — Write a concise "Take vs Skip" Art Direction Brief at the top of your plan:
- TAKE: Specific lighting mood, exact typography pairing, 1 primary focal visual (real product UI frame, editorial photo, or bespoke generated image), and a 2-color neutral + 1-accent palette.
- SKIP: Generic stock illustrations, floating abstract purple blobs, cluttered badge clusters, carousel sliders, and walls of paragraph text.
Step 2 — Compose the Above-the-Fold Stage (1440x900 & 390x844):
- One bold, outcome-driven H1 (max 8 words) with tight display tracking.
- One clear subheadline (max 22 words) explaining who it is for and what changes.
- One primary CTA + one quiet secondary action, with zero competing buttons.
- One high-contrast visual anchor (product canvas, interactive preview, or framed photography) with subtle ambient depth.
Step 3 — Polish & Verify: Tune vertical rhythm, check that the primary CTA and visual focal point both appear above the fold, and keep all other page sections untouched until approved.`,
  },
  {
    id: 'five-stage-design-md-architecture',
    title: '5-Stage DESIGN.md Architecture',
    category: 'design-system',
    badge: 'Agency Level',
    summary:
      'Lock visual tokens, typography, and anti-slop rules inside a project DESIGN.md first, then wireframe, refine surfaces on canvas, add subtle motion, and verify responsiveness.',
    bestFor: 'New apps or major redesigns where visual consistency must hold across every screen',
    tags: ['design-md', 'tokens', 'architecture', 'workflow', 'responsive'],
    prompt: `Execute a disciplined 5-stage visual architecture pass on this project:
Stage 1 — Author DESIGN.md: Create or update DESIGN.md in the project root defining exact semantic tokens (--bg-canvas, --bg-surface, --bg-elevated, --border-subtle, --text-primary, --text-secondary, --accent-primary), font pairings + fluid clamp() scale, 8px spacing scale, radius scale, elevation rules, and a strict "Never Do" anti-slop list.
Stage 2 — Structural Wireframe Audit: Verify information hierarchy, section pacing, and content density before styling decorative details. Remove redundant sections.
Stage 3 — Canvas Surface Refinement: Map every component to the DESIGN.md tokens—crisp 1px hairline borders, subtle multi-layer shadows, clear active/hover/focus states, and balanced dark/light contrast.
Stage 4 — Restrained Motion Pass: Add smooth 200-400ms ease-out micro-interactions and subtle scroll reveals (transform + opacity only) honoring prefers-reduced-motion.
Stage 5 — Responsive & QA Signoff: Inspect 1440px desktop, 768px tablet, and 390px mobile viewports; eliminate horizontal overflow, clipped text, and cramped tap targets.`,
  },
  {
    id: 'one-standout-rule-audit',
    title: 'The One-Standout Rule Audit',
    category: 'ban-ai-slop',
    badge: 'Studio Upgrade',
    summary:
      'Escape the generic default shadcn/Tailwind template look: keep 90% of the UI calm, disciplined foundation and introduce ONE memorable signature interaction.',
    bestFor: 'Apps that look like every other AI-generated SaaS template and need memorable identity',
    tags: ['one-standout', 'shadcn', 'restraint', 'craft', 'identity'],
    prompt: `Audit this interface using the 90/10 "One-Standout Rule":
1. Calm the 90% Foundation: Strip competing gimmicks, noisy hover animations, redundant shadows, and default template clichés. Standardize controls onto clean accessible primitives (consistent heights, crisp borders, neutral zinc/slate surfaces, calm typography).
2. Design ONE Signature Centerpiece: Propose and build ONE unforgettable, genuinely useful standout interaction tailored to this product—for example:
   - A live interactive mini-canvas or before/after slider in the hero, OR
   - A tactile mouse-lit spotlight bento showcase, OR
   - A silky spring-animated NumberFlow pricing comparator, OR
   - A fast keyboard-first Cmd+K command bar (cmdk) paired with stacked Sonner toasts.
3. Discipline Check: Ensure nothing else on the page fights the centerpiece for attention. Every other element exists to support clarity and conversion.`,
  },
  {
    id: 'agency-three-skill-stack',
    title: 'Agency 3-Skill Stack (Taste + Generative Art + 3D Scroll)',
    category: 'motion-3d',
    badge: 'Agency Level',
    summary:
      'Combine opinionated editorial layout taste, a subtle seeded canvas flow-field backdrop, and silky 60fps GSAP scroll choreography for an award-caliber showcase site.',
    bestFor: 'Creative studios, AI product launches, portfolios, and flagship marketing sites',
    tags: ['taste', 'generative-art', 'gsap', '3d', 'scroll', 'agency'],
    prompt: `Upgrade this site using the 3-Layer Agency Craft Stack:
Layer 1 — Editorial Layout Taste: Replace generic centered-column templates with intentional asymmetric composition, dramatic headline-to-body scale contrast, generous negative space, and crisp architectural dividers.
Layer 2 — Subtle Generative Backdrop: Add a lightweight, deterministic HTML5 Canvas or WebGL flow-field / ambient shader behind the hero ONLY (low contrast, gentle drift, paused when off-screen, capped DPR <= 2, zero readability loss behind text).
Layer 3 — 60fps Scroll Choreography: Wire smooth GSAP ScrollTrigger (or CSS scroll-driven) staggered reveals and subtle parallax depth on showcase visuals—strictly GPU-composited properties (transform, opacity), with a clean static fallback under prefers-reduced-motion.
Deliver clean modular files, maintain 60fps smoothness, and keep bundle size lean.`,
  },
  {
    id: 'ban-ai-slop-complete-audit',
    title: 'Ban the AI Slop Complete Audit',
    category: 'ban-ai-slop',
    badge: 'Quick Win',
    summary:
      'Ruthlessly eliminate the telltale signs of generic AI-generated websites: ALL-CAPS eyebrow pills, rainbow gradient text, identical 3-column icon cards, and cliché buzzwords.',
    bestFor: 'Fast 5-minute cleanup of any prototype or AI-drafted landing page',
    tags: ['anti-slop', 'cleanup', 'audit', 'polish', 'quick-win'],
    prompt: `Run a ruthless "Ban the AI Slop" audit across every page and component, fixing every violation you find:
1. Delete ALL-CAPS tracked-out pill eyebrows ("INTRODUCING...", "NEXT-GEN PLATFORM") above headlines. Let the headline stand on its own.
2. Remove rainbow/purple-cyan gradient text (background-clip: text) and neon glow borders. Use crisp solid ink with clear typographic weight contrast.
3. Replace identical 3-column "icon in a colored circle + title + 2 lines" feature cards with varied, concrete layouts (asymmetric bento, real UI snippet cards, or clean typographic list rows).
4. Remove one-sided colored left border stripes (border-left: 3px solid ...) on rounded cards.
5. Replace emojis used as UI icons with consistent stroke-weight vector icons (Lucide / Phosphor / Solar).
6. Replace generic Inter-on-dark-blue-purple defaults with an intentional neutral palette and distinctive font pairing.
7. Rewrite filler buzzwords ("Supercharge", "Revolutionize", "Unleash", "Seamless AI-powered") into plain, specific human claims.`,
  },
  {
    id: 'generic-card-grid-destroyer',
    title: 'Generic Card Grid Destroyer',
    category: 'ban-ai-slop',
    badge: 'Studio Upgrade',
    summary:
      'Break up monotonous rows of identical boxed cards into varied editorial sections with real UI previews, open typography, and breathing room.',
    bestFor: 'Pages suffering from "card-itis" where everything sits inside the same rounded rectangle',
    tags: ['cards', 'layout', 'editorial', 'anti-slop', 'hierarchy'],
    prompt: `Audit this page for monotonous card grids ("card-itis") and refactor the layout rhythm:
1. Identify every repeating grid of uniform bordered boxes that only hold an icon, a heading, and two sentences.
2. Convert at least two of those sections into higher-craft patterns:
   - Pattern A: Open typographic split section (sticky left narrative column + numbered editorial rows separated by crisp 1px hairlines—no boxes!).
   - Pattern B: Asymmetric 2-row visual showcase where each feature displays an actual miniature UI preview, metric readout, or interactive toggle instead of an abstract icon.
3. Preserve clear scannability and mobile stacking while cutting visual clutter by at least 40%.`,
  },
  {
    id: 'linear-obsidian-dashboard',
    title: 'Linear Obsidian Command Dashboard',
    category: 'full-makeover',
    badge: 'Agency Level',
    summary:
      'Craft an ultra-refined dark command workspace with #0b0d12 obsidian depth, subtle specular hairlines, tabular numbers, and keyboard-first clarity.',
    bestFor: 'Developer tools, SaaS workspaces, analytics apps, and productivity software',
    tags: ['linear', 'dark-mode', 'dashboard', 'workspace', 'keyboard'],
    prompt: `Redesign this application workspace with Linear-grade obsidian precision:
1. Surface Hierarchy: Use layered dark neutrals (#090a0f canvas, #10121a primary panel, #171a24 elevated controls) separated by crisp 1px hairline borders (rgba(255,255,255,0.08)) and subtle top inset specular highlights (inset 0 1px 0 rgba(255,255,255,0.06)).
2. Data Typography: Apply tabular-nums (font-variant-numeric: tabular-nums) to all metrics, timestamps, and table columns; pair clean geometric sans with JetBrains Mono for IDs, shortcuts, and badges.
3. Density Without Clutter: Use compact 32-36px control heights, single-line aligned status rows, quiet muted labels, and one focused indigo/cobalt accent reserved for active selection and primary submit actions.
4. Keyboard Ergonomics: Display understated keycap hints (Cmd+K, Esc, G then I) and crisp keyboard focus rings across interactive controls.`,
  },
  {
    id: 'stripe-editorial-pricing',
    title: 'Stripe Editorial Pricing Architecture',
    category: 'conversion-ux',
    badge: 'Studio Upgrade',
    summary:
      'Build a trustworthy 3-tier pricing section with smooth Monthly/Annual switching, rolling price numbers, clear tier anchoring, and objection-busting FAQ.',
    bestFor: 'SaaS pricing pages, subscription upgrades, and checkout conversion lifts',
    tags: ['pricing', 'stripe', 'conversion', 'saas', 'number-flow'],
    prompt: `Design and build a high-converting Stripe-inspired pricing section:
1. Header & Billing Toggle: Clear value headline paired with an accessible Monthly / Annual segmented switch showing the exact savings percentage cleanly.
2. 3-Tier Matrix (Starter / Pro Recommended / Enterprise):
   - Anchor the recommended middle tier with subtle elevated contrast, crisp border emphasis, and a calm "Most popular" badge—no garish pulsing neon glows.
   - Animate price changes smoothly when toggling billing periods (rolling digits / NumberFlow style) with tabular numerals so numbers never jitter horizontally.
   - Group feature lists by real outcomes (max 6-7 crisp bullets per tier with subtle check icons).
3. Decision Confidence: Add a compact comparison highlight bar, transparent guarantees ("Cancel anytime", "No credit card for trial"), and a clean 5-question billing FAQ accordion directly underneath.`,
  },
  {
    id: 'mobile-thumb-zone-polish',
    title: 'Mobile Thumb-Zone & Native Feel Polish',
    category: 'conversion-ux',
    badge: 'Quick Win',
    summary:
      'Upgrade the 390px mobile experience with effortless thumb-zone navigation, swipeable bottom sheets, 44px touch targets, and crisp vertical pacing.',
    bestFor: 'Sites built desktop-first that feel cramped, awkward, or tiny on phones',
    tags: ['mobile', 'responsive', 'thumb-zone', 'vaul', 'touch'],
    prompt: `Perform a mobile-first ergonomic polish pass targeting 375px-430px screens:
1. Touch Targets: Ensure every button, nav item, tab, and close icon meets a minimum 44x44px hit area with clean spacing between adjacent tap controls.
2. Thumb-Zone Actions: Move primary modal/filter triggers and sticky purchase/booking actions toward the lower viewport where thumbs naturally rest; convert cramped centered dialogs into smooth bottom-sheet drawers (Vaul pattern) on mobile.
3. Fluid Typography & Spacing: Scale hero headlines cleanly with clamp(), eliminate all horizontal scroll overflow, tighten section padding to 48-64px, and stack multi-column grids gracefully.
4. Input Polish: Ensure form inputs use >= 16px font-size so iOS Safari never auto-zooms unexpectedly on focus.`,
  },
  {
    id: 'bento-feature-grid',
    title: 'Apple/Linear Asymmetric Bento Feature Grid',
    category: 'hero-art-direction',
    badge: 'Studio Upgrade',
    summary:
      'Replace flat feature lists with a museum-grade asymmetric 4-to-5 tile bento grid showcasing live mini-interfaces, key metrics, and visual depth.',
    bestFor: 'Product feature overviews, capability highlights, and platform landing pages',
    tags: ['bento', 'grid', 'apple', 'linear', 'features'],
    prompt: `Build an asymmetric Apple/Linear-grade Bento Feature Grid:
1. Grid Composition: Use a responsive 12-column CSS grid (1 col mobile, 6 col tablet, 12 col desktop) with intentional varied tile spans:
   - Tile 1 (col-span-7): Flagship feature with a real miniature interactive UI preview stage.
   - Tile 2 (col-span-5): Single standout metric / speed proof with crisp typography and subtle chart line.
   - Tile 3 (col-span-5): Workflow or integrations visual (clean connected node diagram).
   - Tile 4 (col-span-7): Real-time collaboration or workflow preview tile.
2. Surface Craft: Consistent 16-20px radius, refined 1px border, subtle inner top highlight, smooth 180ms hover border brightening (no bouncy scale-up distortion).
3. Copy Discipline: Every tile gets a 3-5 word title and a 1-2 line concrete explanation—no marketing fluff.`,
  },
  {
    id: 'hyperframes-beat-synced-launch-film',
    title: 'HyperFrames Beat-Synced Launch Film Blueprint',
    category: 'video-film',
    badge: 'Agency Level',
    summary:
      'Plan and script a 30-second SaaS/product launch film with BPM-locked cut points, kinetic type hooks, zoomed UI reveals, and micro-SFX cues.',
    bestFor: 'Product Hunt launches, hero background reels, and HyperFrames / Remotion video timelines',
    tags: ['video', 'launch-film', 'hyperframes', 'motion', 'storyboard'],
    prompt: `Create a complete 30-second beat-synced product launch film storyboard & timeline spec (120 BPM, 0.5s per beat, 1920x1080 @ 60fps):
- 00:00–00:04 (Hook, Beats 1-8): High-contrast kinetic headline framing the exact user pain in 6 words, punctuated by a subtle sub-drop on Beat 1.
- 00:04–00:10 (Reveal, Beats 9-20): Crisp wipe/whoosh into the product interface; smooth ease-out camera push into the hero centerpiece.
- 00:10–00:22 (3 Hero Capabilities, Beats 21-44): Three snappy 4-second UI spotlight shots with animated cursor choreography, crisp callout tags, and soft tactile click SFX synced to UI interactions.
- 00:22–00:26 (Proof Montage, Beats 45-52): Rapid beat-synced showcase of real outputs/results.
- 00:26–00:30 (Brand Sting, Beats 53-60): Clean lockup, memorable 4-word tagline, URL, and warm resolving chime.
Output both a human-readable shot list AND a structured scene/cue timing table ready for VibeStudio Video Timeline or HyperFrames.`,
  },
  {
    id: 'product-demo-voiceover-script',
    title: 'Product Demo Voiceover & Pacing Script',
    category: 'video-film',
    badge: 'Quick Win',
    summary:
      'Write a sharp, natural-sounding 45-second voiceover script (~115 words) paired with visual cues, breathing pauses, and subtitle phrasing.',
    bestFor: 'Founder demos, walkthrough recordings, onboarding videos, and launch clips',
    tags: ['voiceover', 'script', 'video', 'demo', 'storytelling'],
    prompt: `Write a crisp, natural 45-second product demo voiceover script (110-125 words max, paced at ~155 WPM):
1. Voice Tone: Confident, conversational founder tone—zero hype adjectives, zero "In today's fast-paced world" clichés.
2. Structure:
   - [0:00-0:06] Concrete frustration everyone recognizes.
   - [0:06-0:14] Introduce the product in one clear plain-English sentence.
   - [0:14-0:34] Walk through 3 visible moments on screen ("Click here... watch it update live... export in one click").
   - [0:34-0:45] Clear closing outcome and simple next step.
3. Production Table: Format as a 4-column table: Timestamp | Spoken Line (with [pause] markers) | On-Screen Visual Action | Micro-SFX / Caption Highlight.`,
  },
  {
    id: 'cmdk-sonner-specialist-upgrade',
    title: 'Interactive Command Palette (cmdk) + Stacked Toasts (Sonner)',
    category: 'motion-3d',
    badge: 'Studio Upgrade',
    summary:
      'Replace clunky alert boxes and buried menus with an instant Cmd+K command palette (cmdk) and spring-stacked non-intrusive notifications (Sonner).',
    bestFor: 'Web apps, SaaS dashboards, creative tools, and docs sites needing pro feel',
    tags: ['cmdk', 'sonner', 'specialists', 'keyboard', 'toasts'],
    prompt: `Upgrade this app's interaction layer using battle-tested specialist primitives instead of hand-rolled hacks:
1. Command Palette (cmdk): Install or integrate cmdk with a global Cmd/Ctrl+K trigger and subtle header trigger button. Include grouped instant search across real navigation routes, quick actions, and theme switches, with full arrow-key navigation and Escape close.
2. Stacked Notifications (Sonner): Replace window.alert(), brittle custom banners, and static feedback bars with Sonner (<Toaster position="bottom-right" richColors />). Wire clean success, error, and promise-loading toasts with optional "Undo" actions.
3. Polish: Style both to inherit the exact app semantic tokens (surface, hairline border, backdrop blur, radius) so they feel 100% native to the design system.`,
  },
  {
    id: 'micro-copy-humanizer',
    title: 'Micro-Copy & CTA Humanizer',
    category: 'conversion-ux',
    badge: 'Quick Win',
    summary:
      'Rewrite robotic headlines, generic "Submit" buttons, cold error strings, and blank empty states into warm, clear, confidence-building copy.',
    bestFor: 'Lifting signups, reducing user hesitation, and making technical products approachable',
    tags: ['copywriting', 'ux-copy', 'cta', 'conversion', 'empty-states'],
    prompt: `Audit and rewrite all user-facing UI copy across this page to sound clear, direct, and genuinely human:
1. Headlines & Subheads: Replace vague abstract claims with specific outcomes a visitor understands in 3 seconds.
2. Action Buttons: Replace generic "Submit", "Learn More", or "Get Started" labels with verb + exact outcome ("Start free workspace", "Preview on my site", "Download PDF report").
3. Friction Reducers: Add quiet 1-line reassurance directly beneath primary forms/CTAs (e.g., "Free forever for local projects · No account required").
4. Empty States & Errors: Turn dead-end messages ("No data found", "Error 500") into helpful next steps explaining what happened and giving a 1-click recovery button.`,
  },
  {
    id: 'dark-light-accessible-palette-harmonizer',
    title: 'Dark/Light Accessible Palette Harmonizer',
    category: 'design-system',
    badge: 'Studio Upgrade',
    summary:
      'Engineer a perceptually uniform dual-mode semantic color system with verified WCAG 2.1 AA contrast across surfaces, borders, text, and controls.',
    bestFor: 'Fixing washed-out dark mode, muddy grays, or unreadable contrast on buttons and badges',
    tags: ['color', 'dark-mode', 'light-mode', 'wcag', 'accessibility'],
    prompt: `Harmonize this project's Light and Dark color palettes into a clean, accessible semantic token system:
1. Define 3 distinct surface steps per mode (canvas, surface, elevated control) plus subtle and strong hairline borders so depth reads cleanly without heavy drop shadows.
2. Enforce strict WCAG 2.1 AA contrast ratios: >= 4.5:1 for all body text and muted labels, >= 3:1 for large display text, icons, and interactive borders/focus rings.
3. Tune the brand accent separately for Light and Dark modes (slightly deeper saturation on light backgrounds, slightly brighter luminance on dark backgrounds) so buttons always stay crisp and readable.
4. Expose all values as semantic CSS variables under :root and [data-theme="dark"] / [data-theme="light"], and replace hardcoded hex overrides.`,
  },
  {
    id: 'tactile-texture-depth-pass',
    title: 'Tactile Texture & Surface Depth Pass',
    category: 'hero-art-direction',
    badge: 'Quick Win',
    summary:
      'AI-built sites often feel flat and plastic—add whisper-subtle film grain, architectural blueprint grids, layered radial light, and realistic elevation.',
    bestFor: 'Giving flat Tailwind/CSS pages tangible, curated studio material depth',
    tags: ['texture', 'grain', 'lighting', 'depth', 'atmosphere'],
    prompt: `Add subtle, studio-grade tactile material depth so this site stops feeling flat and sterile:
1. Atmospheric Backdrop: Introduce a gentle overhead radial spotlight or soft ambient vignette behind the hero section so the eye naturally lands on the primary focal point.
2. Whisper Film Grain / Paper Texture: Layer a lightweight inline SVG feTurbulence noise overlay (pointer-events: none, 2.5-4% opacity, overlay blend) or crisp subtle dot-matrix texture with soft radial edge masking.
3. Specular Surface Craft: Add refined 1px inner top highlights (inset 0 1px 0 rgba(255,255,255,0.08) on dark, or crisp layered ambient+contact shadows on light) to elevated cards and primary interactive surfaces.
4. Restraint Check: Keep all textures whisper-quiet—they should be felt rather than distracting from text readability.`,
  },
  {
    id: 'swiss-editorial-typography-overhaul',
    title: 'Swiss Editorial Typography Overhaul',
    category: 'design-system',
    badge: 'Studio Upgrade',
    summary:
      'Upgrade default system fonts to an intentional display + body + mono pairing with fluid clamp() scales, optical tracking, and crisp reading measure.',
    bestFor: 'Transforming amateur spacing and typography into sharp editorial hierarchy',
    tags: ['typography', 'swiss', 'fonts', 'editorial', 'hierarchy'],
    prompt: `Execute a Swiss Editorial Typography overhaul across this site:
1. Intentional Font Pairing: Replace generic defaults with a characterful pairing loaded cleanly via Fontsource or Google Fonts (e.g., Instrument Serif or Plus Jakarta Sans / Geist for display, clean geometric sans for UI/body, JetBrains Mono for metrics & code).
2. Fluid Type Scale: Set explicit clamp() sizes with optical letter-spacing and line-height:
   - Display H1: clamp(2.5rem, 5.5vw, 4.75rem), line-height 1.03, letter-spacing -0.035em.
   - Section H2: clamp(1.75rem, 3vw, 2.75rem), line-height 1.12, letter-spacing -0.025em.
   - Body: 1rem–1.125rem, line-height 1.6, max-width 62ch for comfortable scanning.
3. Micro-Typography Details: Enable font-smoothing, text-wrap: balance on headings, text-wrap: pretty on paragraphs, and tabular-nums on numeric stats.`,
  },
  {
    id: 'interactive-before-after-showcase',
    title: 'Interactive Before/After Proof Showcase',
    category: 'conversion-ux',
    badge: 'Studio Upgrade',
    summary:
      'Build a smooth draggable split comparison module so visitors experience your product transformation directly in three seconds.',
    bestFor: 'Design tools, AI enhancers, photo/video apps, and workflow redesign proof',
    tags: ['before-after', 'interactive', 'comparison', 'proof', 'conversion'],
    prompt: `Build a tactile, accessible Interactive Before/After Comparison Showcase:
1. Interactive Handle: Smooth pointer/touch draggable vertical divider with a crisp circular grip handle, subtle center hairline, and full keyboard support (Left/Right arrow keys with role="slider" and aria-valuenow).
2. Clear Visual Framing: Clean floating "Before" and "After" pills pinned in top corners that fade gently when the divider crosses them; realistic content on both sides illustrating concrete improvement.
3. Outcome Strip: Place 2-3 compact proof metrics beneath the comparison frame so visitors connect the visual transformation to measurable value.`,
  },
  {
    id: 'webgl-3d-hero-sculpture',
    title: 'Three.js / WebGL Hero Focal Sculpture + GSAP Scroll',
    category: 'motion-3d',
    badge: 'Agency Level',
    summary:
      'Create a lightweight GPU-friendly 3D focal centerpiece (refractive orb or shader ribbon) with subtle cursor parallax and smooth scroll transitions.',
    bestFor: 'Flagship AI, fintech, and creative-tech hero sections seeking signature visual memorability',
    tags: ['threejs', 'webgl', '3d', 'gsap', 'shader', 'hero'],
    prompt: `Build a high-craft, performance-budgeted 3D Hero Focal Sculpture:
1. Visual Centerpiece: Render a refined Three.js / WebGL focal object (e.g., iridescent glass orb, sculpted noise-displaced torus, or luminous wireframe ribbon) tuned to the page palette—positioned cleanly as the visual hero anchor.
2. Responsive Interaction: Apply silky damped cursor parallax (lerp factor ~0.06) and optional GSAP ScrollTrigger camera drift as the visitor scrolls past the hero.
3. Production Performance Guardrails: Cap pixelRatio at Math.min(window.devicePixelRatio, 2), pause the animation loop via IntersectionObserver when scrolled out of view, dispose geometries/materials cleanly on unmount, and render an instant CSS/SVG fallback when prefers-reduced-motion is set or WebGL is unavailable.`,
  },
  {
    id: 'social-proof-trust-architecture',
    title: 'High-Trust Proof & Case Study Strip',
    category: 'conversion-ux',
    badge: 'Quick Win',
    summary:
      'Replace generic 5-star badges with a restrained monochrome logo marquee, concrete rolling KPIs, and specific outcome-focused customer quotes.',
    bestFor: 'Increasing buyer trust right below the hero or directly above pricing',
    tags: ['social-proof', 'marquee', 'testimonials', 'trust', 'conversion'],
    prompt: `Upgrade the social proof sections on this page to feel credible and understated:
1. Monochrome Proof Ribbon: Build a smoothly looping infinite logo marquee with soft horizontal edge fade masks (mask-image: linear-gradient), muted monochrome wordmarks that gently brighten on hover, and pause-on-hover + reduced-motion support.
2. Concrete Outcome Metrics: Pair 3 crisp KPI figures (e.g., latency, time saved, teams shipped) using tabular numerals and subtle spring count-up on first viewport entry.
3. Grounded Customer Quotes: Show 2-3 real-feeling customer cards featuring a specific before/after result, real role + company metadata, and clean alignment—no cheesy floating star clip-art.`,
  },
  {
    id: 'minimal-onboarding-empty-states',
    title: 'Zero-Friction Onboarding & First-Run Flow',
    category: 'conversion-ux',
    badge: 'Quick Win',
    summary:
      'Turn intimidating blank dashboards into a calm 3-step launchpad with realistic starter templates and instant visible wins.',
    bestFor: 'Web apps where new users stall on empty screens after signing up',
    tags: ['onboarding', 'empty-state', 'ux', 'activation', 'saas'],
    prompt: `Redesign the first-run and empty-state screens in this application for effortless activation:
1. Calm Guided Launchpad: Present a compact 3-step checklist card showing clear progress (e.g., 1 of 3 complete) with a direct 1-click action button on the active step.
2. Instant Starter Sample: Offer a 1-click "Try with sample project" button so non-technical users can explore live features before configuring anything from scratch.
3. Focused Empty States: Every empty table, bin, or panel should show a crisp minimal vector icon, one sentence explaining what belongs here, and one unmistakable primary button to create the first item.`,
  },
  {
    id: 'scroll-storytelling-scrollytelling',
    title: 'Pinned Scroll Choreography & Feature Reveal',
    category: 'motion-3d',
    badge: 'Agency Level',
    summary:
      'Create a sticky split-pane walkthrough where scrolling cleanly updates the visual canvas on the right as concise workflow steps highlight on the left.',
    bestFor: 'Explaining multi-step workflows, creative tools, and AI pipelines visually',
    tags: ['scrollytelling', 'sticky', 'gsap', 'workflow', 'motion'],
    prompt: `Build a smooth Pinned Split-Pane Feature Walkthrough:
1. Desktop Layout: Left column holds 3-4 concise numbered workflow steps; right column stays sticky (position: sticky; top: 96px) displaying a framed live UI stage that cross-fades cleanly between states as each step enters the active viewport zone.
2. Tactile Polish: Allow visitors to click any step directly to jump/preview it immediately without being forced to scroll. Never hijack native scroll physics.
3. Mobile Graceful Degradation: Below 900px, convert smoothly into stacked step-plus-visual cards with crisp spacing so mobile scrolling stays effortless.`,
  },
  {
    id: 'industrial-brutalist-editorial',
    title: 'Industrial Brutalist Studio Redesign',
    category: 'full-makeover',
    badge: 'Agency Level',
    summary:
      'Bold Swiss-industrial direction with exposed 1px structural grids, stark monochrome contrast, signal-orange accents, and technical monospace precision.',
    bestFor: 'Design agencies, developer infrastructure, architecture studios, and bold indie tools',
    tags: ['brutalist', 'industrial', 'taste-skill', 'swiss', 'bold'],
    prompt: `Redesign this site in a sharp Industrial Brutalist Studio aesthetic (inspired by taste-skill Industrial Brutalist mode):
1. Structural Grid: Expose crisp 1px structural grid dividers framing sections edge-to-edge on an off-black (#0c0c0c) or raw architectural bone (#efede8) canvas with razor-sharp 0px-2px corner radii.
2. High-Impact Type: Oversized condensed or geometric grotesque display headlines paired with uppercase-free technical monospace labels (index numbers 01 / 02 / 03, coordinates, specs).
3. Signal Accent: Keep 95% monochrome ink + paper/concrete, injecting a single high-voltage signal accent (#ff4d00 or #2563eb) strictly for primary triggers and live status indicators.
4. Tactile Micro-Feedback: Snappy 120ms inverted hover states (solid fill flip) with zero blurry glow effects.`,
  },
  {
    id: 'warm-notion-editorial-craft',
    title: 'Warm Editorial Paper & Craft Redesign',
    category: 'full-makeover',
    badge: 'Studio Upgrade',
    summary:
      'Swap sterile stark white or dark clichés for warm alabaster paper (#faf8f5), deep charcoal ink, subtle serif headline elegance, and generous calm whitespace.',
    bestFor: 'Writing tools, knowledge bases, boutique consumer brands, and thoughtful SaaS products',
    tags: ['warm', 'editorial', 'paper', 'serif', 'notion', 'light-mode'],
    prompt: `Redesign this site with a Warm Editorial Paper aesthetic:
1. Warm Material Palette: Use warm alabaster paper (#faf8f5) for the canvas, soft linen (#f3efe8) for secondary panels, crisp #ffffff for elevated interactive cards, deep espresso-charcoal (#1c1917) for primary ink, and muted stone (#57534e) for secondary copy.
2. Editorial Type Pairing: Pair an expressive serif (Instrument Serif, Fraunces, or Newsreader) for H1/H2 display moments with a super-legible humanist sans (Plus Jakarta Sans / DM Sans) for UI and body text.
3. Calm Craft: Hairline warm borders (rgba(28,25,23,0.10)), subtle organic shadows, thoughtful illustrations or crisp UI frames, and generous section spacing that feels like a finely printed monograph.`,
  },
  {
    id: 'short-form-reels-promo-kit',
    title: '9:16 Vertical Product Reel & Kinetic Captions',
    category: 'video-film',
    badge: 'Studio Upgrade',
    summary:
      'Adapt your hero message and best UI moments into a punchy 18-second vertical 9:16 Reel/Shorts blueprint with safe zones and kinetic captions.',
    bestFor: 'TikTok, Instagram Reels, YouTube Shorts, and X/LinkedIn mobile promos',
    tags: ['reels', 'vertical', '9:16', 'captions', 'video', 'social'],
    prompt: `Design an 18-second vertical 9:16 (1080x1920) product launch reel plan ready for VibeStudio Video Timeline or HyperFrames:
1. Safe-Zone Discipline: Keep all critical typography, UI callouts, and captions inside the central safe zone (top 14% and bottom 20% clear of platform UI overlays).
2. Rapid Pacing:
   - 0–2.5s: Pattern-interrupt visual transformation + 4-word kinetic hook.
   - 2.5–12s: Three crisp 3-second UI close-ups cropped cleanly for vertical framing (zoomed on the exact interaction so text stays huge and readable on phones).
   - 12–18s: Payoff result + bold closing brand frame.
3. Caption & Audio Layer: Specify word-highlighted kinetic captions (high-contrast pill backdrop), crisp transition whooshes, and subtle UI click SFX cues.`,
  },
  {
    id: 'token-refactor-clean-css',
    title: 'Hardcoded CSS to Semantic Design Tokens Refactor',
    category: 'design-system',
    badge: 'Quick Win',
    summary:
      'Eliminate scattered magic hex colors, inconsistent radii, and arbitrary spacing by unifying styles into clean CSS custom properties.',
    bestFor: 'Cleaning up messy stylesheets so future theme and brand switches take seconds',
    tags: ['css', 'tokens', 'refactor', 'variables', 'cleanup'],
    prompt: `Audit the stylesheets and inline styles in this project and refactor them into clean semantic CSS custom properties:
1. Inventory all repeated raw hex/rgb colors, border radii, font stacks, and box shadows.
2. Consolidate them into a well-organized :root token block (--bg-canvas, --bg-surface, --bg-control, --border-subtle, --border-strong, --text-primary, --text-secondary, --text-muted, --accent-primary, --radius-sm/md/lg, --font-sans, --font-mono).
3. Replace hardcoded values across components with the semantic tokens while keeping the visual appearance intact (or subtly cleaner where inconsistencies existed).
4. Summarize the token map so future brand/theme changes only require editing one block.`,
  },
];

export function getStorePrompts(query?: string, category?: string): StorePromptItem[] {
  let list = STORE_PROMPTS;

  if (category && category.trim() && category.trim().toLowerCase() !== 'all') {
    const cat = category.trim().toLowerCase();
    list = list.filter((p) => p.category.toLowerCase() === cat);
  }

  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        p.bestFor.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }

  return list;
}

// ---------------------------------------------------------------------------
// 2. Agent Design Skills Catalog (open-source skills from the 5 design videos)
// ---------------------------------------------------------------------------

export interface DesignSkillItem {
  id: string;
  name: string;
  author: string;
  category: string;
  summary: string;
  repoUrl: string;
  installHint: string;
  agentPlaybook: string;
  tags: string[];
}

const DESIGN_SKILLS_CATALOG: DesignSkillItem[] = [
  {
    id: 'pick-ui-library',
    name: 'pick-ui-library',
    author: 'Emil Kowalski',
    category: 'UI Architecture & Primitives',
    summary:
      'Stops coding agents from hand-rolling brittle toasts, drawers, command palettes, and modals; routes them straight to battle-tested specialists (Sonner, Vaul, cmdk, Radix, Base UI).',
    repoUrl: 'https://github.com/emilkowalski/skills',
    installHint: 'npx skills add emilkowalski/skills',
    agentPlaybook:
      'Before building any interactive UI widget from scratch, apply the pick-ui-library rule: use Radix Primitives or Base UI for accessible dialogs/popovers/selects, Sonner for stacked toast notifications, Vaul for mobile-grade swipeable bottom drawers, cmdk for Cmd+K command menus, and NumberFlow for animated numbers. Never reinvent keyboard focus trapping, portal stacking, or swipe physics manually.',
    tags: ['emil-kowalski', 'sonner', 'vaul', 'cmdk', 'primitives', 'specialists'],
  },
  {
    id: 'frontend-design',
    name: 'frontend-design',
    author: 'Anthropic',
    category: 'Editorial & Art Direction',
    summary:
      'Opinionated studio-grade frontend direction that pushes agents away from safe generic SaaS templates toward intentional typography, cohesive color systems, and memorable composition.',
    repoUrl:
      'https://github.com/anthropics/claude-code/blob/main/plugins/frontend-design/skills/frontend-design/SKILL.md',
    installHint: 'Available built-in or via anthropics/claude-code frontend-design plugin',
    agentPlaybook:
      'Adopt Anthropic frontend-design standards: commit to a distinct visual direction before writing code, select characterful typography (never defaulting lazily to plain Inter/Roboto), establish clear dominant-vs-accent color hierarchy, add subtle atmospheric depth/textures, and compose varied editorial layouts with deliberate negative space.',
    tags: ['anthropic', 'editorial', 'art-direction', 'anti-slop', 'typography'],
  },
  {
    id: 'taste-skill',
    name: 'taste-skill (Minimalist, Industrial Brutalist & Redesign)',
    author: 'Leonxlnx',
    category: 'Art Direction & Redesign',
    summary:
      'High-taste visual modes—Minimalist UI, Industrial Brutalist UI, and Redesign Mode—that replace bland AI defaults with crisp studio geometry and confident spatial rhythm.',
    repoUrl: 'https://github.com/Leonxlnx/taste-skill',
    installHint: 'npx skills add Leonxlnx/taste-skill',
    agentPlaybook:
      'Apply taste-skill art direction: pick an intentional mode (Minimalist UI for refined clarity, Industrial Brutalist UI for exposed structural grids and sharp contrast, or Redesign Mode to audit an existing page). Enforce strict typographic scale contrast, eliminate generic card clutter and gradient clichés, and refine every hairline border and spacing token.',
    tags: ['taste', 'minimalist', 'brutalist', 'redesign', 'agency-stack'],
  },
  {
    id: 'algorithmic-art',
    name: 'algorithmic-art',
    author: 'Anthropic',
    category: 'Generative Visuals & Canvas',
    summary:
      'Creates deterministic, seeded p5.js and HTML5 Canvas flow fields, subtle Perlin-noise ribbons, and interactive generative backdrops that elevate hero surfaces.',
    repoUrl: 'https://github.com/anthropics/skills/tree/main/skills',
    installHint: 'npx skills add anthropics/skills --skill algorithmic-art',
    agentPlaybook:
      'Apply Anthropic algorithmic-art craft: build a seeded, reproducible HTML5 Canvas or p5.js flow field / ambient particle backdrop tuned to the site palette. Keep motion slow and atmospheric, maintain high foreground text contrast, cap devicePixelRatio at 2, and pause rendering off-screen or under prefers-reduced-motion.',
    tags: ['generative', 'canvas', 'p5js', 'flow-field', 'backgrounds', 'anthropic'],
  },
  {
    id: 'mengto-3d-gsap',
    name: 'Meng To 3D & GSAP Skills',
    author: 'Meng To (Design+Code)',
    category: '3D WebGL & Scroll Motion',
    summary:
      'Production patterns for refractive Three.js 3D hero orbs, lightweight WebGL shaders, Apple-grade glass surfaces, and silky GSAP ScrollTrigger transitions.',
    repoUrl: 'https://github.com/mengto/skills',
    installHint: 'npx skills add mengto/skills',
    agentPlaybook:
      'Apply Meng To 3D + GSAP craft: build a lightweight interactive Three.js centerpiece or custom WebGL gradient shader with gentle cursor parallax, pair it with crisp translucent surfaces and disciplined GSAP ScrollTrigger timelines, and clean up WebGL resources + GSAP contexts on unmount.',
    tags: ['mengto', 'threejs', 'webgl', 'gsap', '3d', 'shaders'],
  },
  {
    id: 'design-md-planner',
    name: 'design-md-planner',
    author: 'AI Labs',
    category: 'Design Systems & Planning',
    summary:
      'Generates a Google-standard DESIGN.md specification (color tokens, typography scale, spacing rules, component anatomy, anti-slop guardrails) before any UI code is written.',
    repoUrl: 'https://github.com/ailabs-393/design-md-planner',
    installHint: 'npx skills add ailabs-393/design-md-planner',
    agentPlaybook:
      'Run the design-md-planner workflow before editing layouts: author a complete DESIGN.md in the repo root specifying exact semantic color tokens, font stack, scale hierarchy, border/elevation grammar, responsive breakpoints, and explicit forbidden anti-patterns—then implement every UI change strictly against DESIGN.md.',
    tags: ['design-md', 'planning', 'tokens', 'spec-first', 'architecture'],
  },
  {
    id: 'ui-ux-pro-max',
    name: 'ui-ux-pro-max',
    author: 'NextLevelBuilder',
    category: 'Comprehensive UI/UX Intelligence',
    summary:
      'Curated design intelligence knowledge base spanning 194 color palettes, 80 visual styles, 74 font pairings, and 141 practical UX/usability guidelines across web and mobile.',
    repoUrl: 'https://github.com/nextlevelbuilder/ui-ux-pro-max-skill',
    installHint: 'npx skills add nextlevelbuilder/ui-ux-pro-max-skill',
    agentPlaybook:
      'Apply ui-ux-pro-max guidelines: select an industry-appropriate style, harmonious verified palette, and complementary font pairing first; enforce clear visual hierarchy, accessible contrast, crisp form validation, responsive breakpoints, and friction-free conversion patterns throughout.',
    tags: ['ux', 'palettes', 'font-pairings', 'guidelines', 'comprehensive'],
  },
  {
    id: 'shadcn-ui-skill',
    name: 'shadcn/ui Official Skill',
    author: 'shadcn',
    category: 'Core UI Components',
    summary:
      'Guides agents to install and compose official shadcn/ui primitives via CLI with proper semantic CSS tokens, accessible patterns, and clean Tailwind v4 composition.',
    repoUrl: 'https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md',
    installHint: 'npx skills add shadcn-ui/ui',
    agentPlaybook:
      'Follow the official shadcn/ui skill: inspect components.json first, install needed components cleanly via `npx shadcn@latest add <component>`, compose with semantic CSS variable tokens (--background, --foreground, --muted, --border, --primary), and customize aesthetics intentionally so the app never looks like stock default templates.',
    tags: ['shadcn', 'radix', 'tailwind', 'components', 'accessibility'],
  },
  {
    id: 'dashboard-design',
    name: 'dashboard-design',
    author: 'Bergside (awesome-design-skills)',
    category: 'Data & Analytics UI',
    summary:
      'Specialized layout and information-architecture skill for data-dense analytics dashboards: KPI strips, scannable tables, tabular numbers, and calm visual hierarchy.',
    repoUrl: 'https://github.com/bergside/awesome-design-skills/tree/main/skills/dashboard',
    installHint: 'npx skills add bergside/awesome-design-skills',
    agentPlaybook:
      'Apply dashboard-design principles: organize telemetry top-to-bottom (compact KPI summary strip -> primary trend visualization -> actionable filterable detail table/feed), enforce tabular-nums on all numeric readouts, reduce chart ink clutter (subtle gridlines, direct labels), and keep chrome quiet so data stands out immediately.',
    tags: ['dashboard', 'analytics', 'kpi', 'tables', 'data-viz'],
  },
  {
    id: 'gsap-skills',
    name: 'GSAP Official Skills',
    author: 'GreenSock',
    category: 'Motion & Scroll Choreography',
    summary:
      'Official GreenSock best practices for silky 60fps GSAP timelines, ScrollTrigger choreography, Flip layout animations, SplitText reveals, and clean React useGSAP() cleanup.',
    repoUrl: 'https://github.com/greensock/gsap-skills',
    installHint: 'npx skills add greensock/gsap-skills',
    agentPlaybook:
      'Follow official GSAP guidelines: animate only GPU-friendly transform and opacity properties, use useGSAP() or gsap.context() for automatic cleanup in React, keep scroll-triggered entrances subtle (16-24px travel, power3.out easing, short stagger), and wrap motion in gsap.matchMedia() to honor prefers-reduced-motion.',
    tags: ['gsap', 'scrolltrigger', 'motion', 'timelines', '60fps'],
  },
  {
    id: 'mobile-ui-bundle',
    name: 'Mobile UI Bundle (Material 3 + SwiftUI + Expo)',
    author: 'Community Curated',
    category: 'Mobile & Native Ergonomics',
    summary:
      'Native mobile craft covering Material 3 dynamic surfaces, Apple SwiftUI HIG navigation & haptics, and Expo/React Native gesture-driven ergonomics.',
    repoUrl: 'https://github.com/expo/skills',
    installHint: 'npx skills add expo/skills',
    agentPlaybook:
      'Apply native mobile UI craft (Material 3 + SwiftUI HIG + Expo): respect safe-area insets and thumb-zone ergonomics, enforce >= 44-48px tap targets, prefer swipeable bottom sheets and native tab bars over desktop hamburger menus, keep typography fluid, and ensure smooth 60fps scroll & gesture responsiveness.',
    tags: ['mobile', 'material-3', 'swiftui', 'expo', 'native', 'ios', 'android'],
  },
];

export function getDesignSkillsCatalog(query?: string): DesignSkillItem[] {
  if (!query || !query.trim()) return DESIGN_SKILLS_CATALOG;
  const q = query.trim().toLowerCase();
  return DESIGN_SKILLS_CATALOG.filter(
    (s) =>
      s.id.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.author.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.agentPlaybook.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)),
  );
}

// ---------------------------------------------------------------------------
// 3. 3-Tier Specialist UI Libraries Store (Foundations / Specialists / Standouts)
// ---------------------------------------------------------------------------

export type SpecialistLibraryTier = 'Foundation' | 'Specialist' | 'Design Standout';

export interface SpecialistLibraryItem {
  id: string;
  name: string;
  tier: SpecialistLibraryTier;
  demoType: string;
  tagline: string;
  description: string;
  installCommand: string;
  url: string;
}

const SPECIALIST_LIBRARIES: SpecialistLibraryItem[] = [
  // Tier 1: Foundations (the calm 90% base layer)
  {
    id: 'shadcn-ui',
    name: 'shadcn/ui',
    tier: 'Foundation',
    demoType: 'tabs',
    tagline: 'Own-the-code accessible UI foundation',
    description:
      'Open-code React + Tailwind component foundation built on accessible primitives. Keep 90% of your interface calm here, then customize tokens so it never looks stock.',
    installCommand: 'npx shadcn@latest init',
    url: 'https://ui.shadcn.com',
  },
  {
    id: 'base-ui',
    name: 'Base UI',
    tier: 'Foundation',
    demoType: 'switch',
    tagline: 'Unstyled headless React primitives built for precision',
    description:
      'Next-generation unstyled, WAI-ARIA compliant React components crafted by the creators of Radix, Floating UI, and Material UI—ideal for bespoke design systems.',
    installCommand: 'npm install @base-ui-components/react',
    url: 'https://base-ui.com',
  },
  {
    id: 'radix-primitives',
    name: 'Radix Primitives',
    tier: 'Foundation',
    demoType: 'dialog',
    tagline: 'Battle-tested headless dialogs, popovers & menus',
    description:
      'Low-level accessible UI primitives handling keyboard navigation, focus trapping, portals, and screen-reader semantics cleanly out of the box.',
    installCommand: 'npm install radix-ui',
    url: 'https://www.radix-ui.com/primitives',
  },

  // Tier 2: Specialists (single-purpose micro-libraries that beat hand-rolled code)
  {
    id: 'sonner',
    name: 'Sonner',
    tier: 'Specialist',
    demoType: 'sonner-toast',
    tagline: 'Opinionated spring-stacked toast notifications',
    description:
      'By Emil Kowalski. Silky stacked toasts with swipe-to-dismiss, promise loading states, and crisp action buttons—replaces brittle custom alerts in 2 lines.',
    installCommand: 'npm install sonner',
    url: 'https://sonner.emilkowal.ski',
  },
  {
    id: 'vaul',
    name: 'Vaul',
    tier: 'Specialist',
    demoType: 'vaul-drawer',
    tagline: 'iOS-grade swipeable bottom drawers for web & mobile',
    description:
      'By Emil Kowalski. Smooth velocity-aware drag-to-dismiss bottom sheets with background scale-back—makes mobile web apps feel genuinely native.',
    installCommand: 'npm install vaul',
    url: 'https://vaul.emilkowal.ski',
  },
  {
    id: 'cmdk',
    name: 'cmdk',
    tier: 'Specialist',
    demoType: 'cmdk-menu',
    tagline: 'Instant, composable Cmd+K command menu primitive',
    description:
      'By Paco Coursey. Zero-lag keyboard-first command palette with automatic fuzzy filtering, grouped shortcuts, and full accessibility for pro apps.',
    installCommand: 'npm install cmdk',
    url: 'https://cmdk.paco.me',
  },
  {
    id: 'number-flow',
    name: 'NumberFlow',
    tier: 'Specialist',
    demoType: 'number-flow',
    tagline: 'Silky spring-animated rolling digits for prices & KPIs',
    description:
      'By Maxwell Barvian. Smooth slot-machine digit transitions for currency toggles, live analytics counters, and pricing switches with Intl formatting.',
    installCommand: 'npm install @number-flow/react',
    url: 'https://number-flow.barvian.me',
  },

  // Tier 3: Design Standouts (pick ONE memorable centerpiece per page!)
  {
    id: 'beautiful-ui',
    name: 'Beautiful UI',
    tier: 'Design Standout',
    demoType: 'spotlight-card',
    tagline: 'Tactile spotlight surfaces & refined micro-interactions',
    description:
      'Curated, taste-driven React interaction pieces—cursor-illuminated cards, subtle glass panels, and polished controls built to elevate calm interfaces.',
    installCommand: 'npx shadcn@latest add https://beautifului.dev/r/spotlight-card.json',
    url: 'https://beautifului.dev',
  },
  {
    id: 'rare-ui',
    name: 'RareUI',
    tier: 'Design Standout',
    demoType: 'tilted-card',
    tagline: 'Distinctive 3D tilt cards & kinetic craft components',
    description:
      'Standout interactive showcase blocks—3D perspective hover surfaces, tactile buttons, and distinctive hero components that break template sameness.',
    installCommand: 'npx shadcn@latest add https://rareui.in/r/tilted-card.json',
    url: 'https://rareui.in',
  },
  {
    id: 'magic-ui',
    name: 'Magic UI',
    tier: 'Design Standout',
    demoType: 'border-beam',
    tagline: 'Luminous border beams, bento grids, docks & marquees',
    description:
      'Design-engineer landing-page signature effects powered by Motion and Tailwind—ideal for adding one memorable visual focal moment.',
    installCommand: 'npx shadcn@latest add "https://magicui.design/r/border-beam"',
    url: 'https://magicui.design',
  },
  {
    id: 'aceternity-ui',
    name: 'Aceternity UI',
    tier: 'Design Standout',
    demoType: 'aurora',
    tagline: 'Dramatic aurora backdrops, spotlights & 3D parallax stages',
    description:
      'Copy-paste animated hero backdrops, 3D hover cards, and high-drama showcase primitives built with Tailwind CSS and Framer Motion.',
    installCommand: 'npx shadcn@latest add https://ui.aceternity.com/registry/aurora-background.json',
    url: 'https://ui.aceternity.com',
  },
  {
    id: '21st-dev',
    name: '21st.dev',
    tier: 'Design Standout',
    demoType: 'shimmer-button',
    tagline: 'Open marketplace of curated React & Tailwind UI standouts',
    description:
      'Community-curated registry of production hero sections, shimmer buttons, pricing matrices, and interactive blocks installable straight via shadcn CLI.',
    installCommand: 'npx shadcn@latest add https://21st.dev/r/shimmer-button',
    url: 'https://21st.dev',
  },
  {
    id: 'react-bits',
    name: 'React Bits',
    tier: 'Design Standout',
    demoType: 'split-text',
    tagline: '130+ open-source animated text effects, shaders & cursors',
    description:
      'Massive open-source collection of creative React animations—kinetic split text, WebGL aurora/silk backgrounds, magnetic docks, and interactive cards.',
    installCommand: 'npx shadcn@latest add "https://reactbits.dev/r/SplitText-TS-TW.json"',
    url: 'https://reactbits.dev',
  },
];

export function getSpecialistLibraries(): SpecialistLibraryItem[] {
  return SPECIALIST_LIBRARIES;
}

// ---------------------------------------------------------------------------
// 4. Ready-Made Page Section Blueprints (10 high-craft sections)
// ---------------------------------------------------------------------------

export interface SectionBlueprintItem {
  id: string;
  name: string;
  category: string;
  demoType: string;
  description: string;
  promptSpec: string;
  tags: string[];
}

const SECTION_BLUEPRINTS: SectionBlueprintItem[] = [
  {
    id: 'apple-product-hero',
    name: 'Apple Editorial Product Hero',
    category: 'Hero Sections',
    demoType: 'apple-product-hero',
    description:
      'Edge-to-edge museum hero with crisp tight-tracked display headline, single Action Blue pill CTA, quiet secondary link, and framed product stage.',
    tags: ['hero', 'apple', 'editorial', 'product', 'above-the-fold'],
    promptSpec: `Build an Apple Editorial Product Hero section:
- Full-bleed high-contrast stage (either #000000 dark obsidian or #f5f5f7 soft pearl) with generous 96px top / 72px bottom padding.
- Centered display stack: bold headline (clamp(2.6rem, 5.4vw, 4.75rem), letter-spacing -0.035em, line-height 1.04), calm 1-sentence subheadline (max-w 560px), and clean CTA pair (one solid #0071e3 rounded-full pill button + one crisp inline link with subtle chevron).
- Directly beneath: a wide, clean 16:10 product showcase frame with refined 1px specular border and soft grounded elevation shadow—no floating decorative stickers, no ALL-CAPS eyebrow pills, no gradient text.`,
  },
  {
    id: 'bento-feature-showcase',
    name: 'Asymmetric 4-Tile Bento Showcase',
    category: 'Feature Grids',
    demoType: 'bento-feature-showcase',
    description:
      'Apple/Linear-inspired asymmetric 4-tile bento grid combining a flagship preview stage, live KPI metric card, workflow connector, and detail tile.',
    tags: ['bento', 'features', 'grid', 'linear', 'apple'],
    promptSpec: `Build an Asymmetric 4-Tile Bento Feature Showcase section:
- Responsive 12-column CSS grid with 16px gap (stacks cleanly on mobile):
  Row 1: Wide flagship tile (7 cols) featuring a real miniature UI preview + compact metric tile (5 cols) with bold tabular-nums readout.
  Row 2: Visual connector/workflow tile (5 cols) + wide detail showcase tile (7 cols).
- Each tile uses consistent 16px radius, 1px hairline border, subtle inner top highlight, 24px internal padding, concise 4-word title, and 1-2 line concrete description. Subtle border brightening on hover without gimmicky bounce.`,
  },
  {
    id: 'floating-glass-navbar',
    name: 'Floating Translucent Pill Navbar',
    category: 'Navigation',
    demoType: 'floating-glass-navbar',
    description:
      'Sleek floating frosted-glass navigation pill pinned gently from the top edge with brand mark, 4 clean links, and one focused CTA.',
    tags: ['navbar', 'navigation', 'glass', 'header', 'floating'],
    promptSpec: `Build a Floating Translucent Pill Navbar:
- Fixed centered pill container (max-width 920px, top 16px, border-radius 999px) with backdrop-filter: blur(20px) saturate(180%), subtle translucent background, 1px specular hairline border, and soft diffused shadow.
- Left: crisp brand logo + wordmark. Center: 4 concise single-word navigation links with subtle hover pill background. Right: 1 quiet secondary link + 1 crisp pill CTA button.
- Mobile (<768px): collapses smoothly into a clean accessible menu sheet with 44px tap targets.`,
  },
  {
    id: 'interactive-pricing-matrix',
    name: 'Interactive 3-Tier Pricing Matrix',
    category: 'Conversion & Pricing',
    demoType: 'interactive-pricing-matrix',
    description:
      '3-tier SaaS pricing section with smooth Monthly/Yearly toggle, rolling price figures, anchored recommended tier, and clear feature comparison.',
    tags: ['pricing', 'saas', 'toggle', 'conversion', 'cards'],
    promptSpec: `Build an Interactive 3-Tier Pricing Matrix section:
- Top bar: crisp headline + accessible Monthly / Annual segmented toggle pill (highlighting annual discount cleanly).
- Three balanced tier cards (Starter / Pro / Enterprise) aligned to equal heights with CTA pinned cleanly:
  * Middle Pro card visually anchored with subtle elevated surface contrast, sharper border, and a calm "Recommended" tag (no pulsing neon borders).
  * Tabular numeric price figures that transition smoothly when switching billing cadence.
  * 5-6 concise outcome-focused feature bullets per tier with crisp check icons.
- Include a compact reassurance note below ("No credit card required · Switch or cancel anytime").`,
  },
  {
    id: 'logo-testimonial-marquee',
    name: 'Infinite Proof & Logo Marquee',
    category: 'Social Proof',
    demoType: 'logo-testimonial-marquee',
    description:
      'Silky horizontal looping trust strip with soft CSS edge-fade masks, monochrome partner logos, and pause-on-hover ergonomics.',
    tags: ['marquee', 'logos', 'social-proof', 'testimonials', 'trust'],
    promptSpec: `Build a Logo & Testimonial Proof Marquee section:
- Quiet 1-line intro caption above a dual-track seamless CSS marquee strip with smooth linear edge fade masks (mask-image: linear-gradient(90deg, transparent, black 12%, black 88%, transparent)).
- Monochrome partner wordmarks at ~65% opacity that brighten cleanly to 100% on hover; pause animation gracefully on hover and disable auto-scroll when prefers-reduced-motion is active.
- Optional second row: 3 crisp, grounded customer quote cards showing real outcomes, role, and company.`,
  },
  {
    id: 'analytics-dashboard-hero',
    name: 'Telemetry Dashboard Showcase Hero',
    category: 'Dashboards & Data',
    demoType: 'analytics-dashboard-hero',
    description:
      'Clean analytics cockpit pairing a 4-stat KPI ribbon (tabular numbers + delta pills), smooth SVG area trend chart, and live activity feed.',
    tags: ['dashboard', 'analytics', 'kpi', 'charts', 'saas'],
    promptSpec: `Build an Analytics Dashboard Hero / Preview section:
- Outer app frame with refined window chrome, subtle 1px hairline border, and realistic deep neutral canvas.
- Top KPI strip: 4 clean stat cards using font-variant-numeric: tabular-nums, clear primary value, muted label, and crisp positive/neutral delta chip.
- Main 2-column stage (8 cols / 4 cols): Left shows a clean SVG/canvas trend curve with understated horizontal gridlines and hover tooltip; Right shows a compact live activity feed with crisp timestamps and status dots.`,
  },
  {
    id: 'split-before-after',
    name: 'Interactive Split Before/After Stage',
    category: 'Proof & Demos',
    demoType: 'split-before-after',
    description:
      'Draggable split-screen comparison frame with tactile center handle, keyboard scrubbing, and unmistakable Before vs After visual proof.',
    tags: ['before-after', 'slider', 'interactive', 'comparison', 'proof'],
    promptSpec: `Build an Interactive Split Before/After Comparison section:
- Full-width 16:9 comparison stage (max-w 1040px, 18px radius, crisp 1px border) clipped dynamically via CSS clip-path based on slider percentage (default 50%).
- Tactile vertical hairline divider with a centered circular dual-chevron drag handle supporting mouse drag, touch drag, and keyboard Left/Right arrow control (role="slider").
- Clean translucent "Before" and "After" corner tags plus a 3-point transformation summary below.`,
  },
  {
    id: 'faq-accordion-clean',
    name: 'Minimal Accessible FAQ Accordion',
    category: 'Conversion & Trust',
    demoType: 'faq-accordion-clean',
    description:
      'Clean split-column or centered editorial FAQ with hairline dividers, smooth height reveal, rotating plus/chevron indicator, and full keyboard support.',
    tags: ['faq', 'accordion', 'accessible', 'conversion', 'minimal'],
    promptSpec: `Build a Minimal Accessible FAQ Accordion section:
- Editorial 2-column desktop layout (sticky left heading + direct support link; right column holds 6 concise Q&A rows separated by crisp 1px horizontal dividers—no clunky nested card boxes).
- Each row uses semantic <button aria-expanded> with generous 20px vertical padding, smooth CSS grid-template-rows (0fr -> 1fr) height reveal, and a crisp rotating plus/minus icon.
- Answers are concise, transparent, and capped at 60ch measure.`,
  },
  {
    id: 'editorial-cta-footer',
    name: 'High-Contrast Closing CTA & Footer',
    category: 'Conversion & Footer',
    demoType: 'editorial-cta-footer',
    description:
      'Confident closing call-to-action banner paired with a balanced 4-column editorial footer, status indicator, and crisp legal bar.',
    tags: ['footer', 'cta', 'closing', 'conversion', 'navigation'],
    promptSpec: `Build a High-Contrast Closing CTA + Editorial Footer section:
- Upper Closing CTA band: generous spacing, centered confident 6-word headline, concise 1-line subtext, single crisp primary button + quiet secondary action, framed by subtle ambient top spotlight.
- Lower Footer separated by a crisp 1px hairline: 4-column desktop grid (Brand + 1-line mission on left; Product, Resources, Company link columns with comfortable vertical rhythm).
- Bottom meta bar: copyright, clean legal links, and understated system status dot.`,
  },
  {
    id: 'generative-ambient-hero',
    name: 'Generative Flow-Field Ambient Hero',
    category: 'Hero Sections',
    demoType: 'generative-ambient-hero',
    description:
      'Seeded animated canvas particle/flow-field hero backdrop layered cleanly behind sharp editorial typography and focused CTA.',
    tags: ['hero', 'generative', 'canvas', 'flow-field', 'motion'],
    promptSpec: `Build a Generative Flow-Field Ambient Hero section:
- Full-bleed dark canvas background running a lightweight, deterministic HTML5 Canvas flow-field animation (seeded noise currents, delicate low-opacity strokes in cobalt/slate/ice tones, capped at DPR <= 2, paused off-screen and under prefers-reduced-motion).
- Layered radial vignette behind the center column ensuring >= 7:1 contrast for hero typography.
- Foreground stack: sharp display H1, crisp 1-sentence value proposition, focused primary CTA pill, and quiet social-proof strip anchored cleanly along the bottom edge.`,
  },
];

export function getSectionBlueprints(): SectionBlueprintItem[] {
  return SECTION_BLUEPRINTS;
}

// ---------------------------------------------------------------------------
// 5. Backgrounds, Textures & Shaders Store (8 live try-on surfaces)
// ---------------------------------------------------------------------------

export type GenerativeBackgroundKind = 'shader' | 'texture' | 'gradient' | 'canvas';

export interface GenerativeBackgroundItem {
  id: string;
  name: string;
  kind: GenerativeBackgroundKind;
  demoType: string;
  description: string;
  previewStyle: Record<string, string>;
  siteCssText: string;
}

const FILM_GRAIN_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E";

const GENERATIVE_BACKGROUNDS: GenerativeBackgroundItem[] = [
  {
    id: 'flow-field-canvas',
    name: 'Algorithmic Flow Field',
    kind: 'canvas',
    demoType: 'flow-field',
    description:
      'Seeded generative Perlin flow-field currents in deep obsidian, slate blue, and subtle cyan—adds quiet living atmosphere behind hero typography.',
    previewStyle: {
      backgroundColor: '#070b14',
      backgroundImage:
        'radial-gradient(ellipse 75% 60% at 22% 28%, rgba(56, 189, 248, 0.24), transparent 60%), radial-gradient(ellipse 65% 55% at 78% 72%, rgba(59, 130, 246, 0.26), transparent 60%), repeating-linear-gradient(125deg, rgba(148, 163, 184, 0.06) 0px, rgba(148, 163, 184, 0.06) 1px, transparent 1px, transparent 14px)',
    },
    siteCssText: `/* VibeStudio Live Surface: Algorithmic Flow Field */
html, body {
  background-color: #070b14 !important;
  background-image:
    radial-gradient(ellipse 80% 55% at 20% 18%, rgba(56, 189, 248, 0.20), transparent 62%),
    radial-gradient(ellipse 70% 55% at 82% 76%, rgba(59, 130, 246, 0.22), transparent 62%),
    repeating-linear-gradient(125deg, rgba(148, 163, 184, 0.045) 0px, rgba(148, 163, 184, 0.045) 1px, transparent 1px, transparent 18px) !important;
  background-attachment: fixed !important;
  color: #f1f5f9 !important;
}`,
  },
  {
    id: 'aurora-mesh-dark',
    name: 'Obsidian Aurora Mesh',
    kind: 'shader',
    demoType: 'aurora',
    description:
      'Layered multi-point radial aurora mesh floating across a deep midnight obsidian canvas—smooth luminous depth without overwhelming text.',
    previewStyle: {
      backgroundColor: '#090d16',
      backgroundImage:
        'radial-gradient(at 14% 18%, rgba(37, 99, 235, 0.42) 0px, transparent 54%), radial-gradient(at 84% 24%, rgba(16, 185, 129, 0.24) 0px, transparent 52%), radial-gradient(at 60% 88%, rgba(59, 130, 246, 0.34) 0px, transparent 55%)',
    },
    siteCssText: `/* VibeStudio Live Surface: Obsidian Aurora Mesh */
html, body {
  background-color: #090d16 !important;
  background-image:
    radial-gradient(at 14% 14%, rgba(37, 99, 235, 0.34) 0px, transparent 54%),
    radial-gradient(at 86% 22%, rgba(16, 185, 129, 0.18) 0px, transparent 50%),
    radial-gradient(at 58% 88%, rgba(59, 130, 246, 0.28) 0px, transparent 56%) !important;
  background-attachment: fixed !important;
  color: #f8fafc !important;
}`,
  },
  {
    id: 'apple-pearl-light',
    name: 'Cupertino Soft Pearl',
    kind: 'gradient',
    demoType: 'apple-pearl-light',
    description:
      'Signature Apple #f5f5f7 museum pearl canvas with subtle overhead studio sheen and razor-clean charcoal ink contrast.',
    previewStyle: {
      backgroundColor: '#f5f5f7',
      backgroundImage:
        'radial-gradient(ellipse 90% 55% at 50% 0%, rgba(255, 255, 255, 0.95) 0%, rgba(245, 245, 247, 0.6) 55%, rgba(235, 236, 240, 0.5) 100%)',
    },
    siteCssText: `/* VibeStudio Live Surface: Cupertino Soft Pearl */
html, body {
  background-color: #f5f5f7 !important;
  background-image:
    radial-gradient(ellipse 95% 48% at 50% 0%, rgba(255, 255, 255, 0.96) 0%, rgba(245, 245, 247, 0.4) 65%, transparent 100%) !important;
  color: #1d1d1f !important;
}`,
  },
  {
    id: 'film-grain-noise',
    name: 'Tactile Film Grain Overlay',
    kind: 'texture',
    demoType: 'film-grain-noise',
    description:
      'Whisper-subtle 35mm cinema grain overlay (pointer-safe SVG feTurbulence) that cures flat digital plastic surfaces on any light or dark site.',
    previewStyle: {
      backgroundColor: '#141720',
      backgroundImage: `url("${FILM_GRAIN_SVG_DATA_URI}"), radial-gradient(circle at 50% 20%, rgba(255, 255, 255, 0.08), transparent 65%)`,
      backgroundSize: '180px 180px, cover',
    },
    siteCssText: `/* VibeStudio Live Surface: Tactile Film Grain Overlay */
body::after {
  content: "" !important;
  position: fixed !important;
  inset: 0 !important;
  pointer-events: none !important;
  z-index: 2147483000 !important;
  background-image: url("${FILM_GRAIN_SVG_DATA_URI}") !important;
  background-repeat: repeat !important;
  background-size: 180px 180px !important;
  opacity: 0.055 !important;
  mix-blend-mode: overlay !important;
}`,
  },
  {
    id: 'architectural-grid',
    name: 'Architectural Blueprint Grid',
    kind: 'texture',
    demoType: 'architectural-grid',
    description:
      'Precision studio drafting dot-and-hairline grid over deep slate—gives developer tools and technical landing pages immediate architectural structure.',
    previewStyle: {
      backgroundColor: '#0b0f17',
      backgroundImage:
        'radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.14), transparent 62%), linear-gradient(to right, rgba(148, 163, 184, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.09) 1px, transparent 1px)',
      backgroundSize: '100% 100%, 28px 28px, 28px 28px',
    },
    siteCssText: `/* VibeStudio Live Surface: Architectural Blueprint Grid */
html, body {
  background-color: #0b0f17 !important;
  background-image:
    radial-gradient(ellipse 75% 45% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 68%),
    linear-gradient(to right, rgba(148, 163, 184, 0.075) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, 0.075) 1px, transparent 1px) !important;
  background-size: 100% 100%, 36px 36px, 36px 36px !important;
  color: #f1f5f9 !important;
}`,
  },
  {
    id: 'spotlight-stage',
    name: 'Top Radial Hero Spotlight',
    kind: 'gradient',
    demoType: 'beams',
    description:
      'Focused overhead gallery spotlight cascading softly across an obsidian stage—guides the visitor’s eye straight to the hero headline and product.',
    previewStyle: {
      backgroundColor: '#08090d',
      backgroundImage:
        'radial-gradient(ellipse 72% 58% at 50% -6%, rgba(226, 232, 240, 0.24) 0%, rgba(59, 130, 246, 0.14) 36%, transparent 72%)',
    },
    siteCssText: `/* VibeStudio Live Surface: Top Radial Hero Spotlight */
html, body {
  background-color: #08090d !important;
  background-image:
    radial-gradient(ellipse 68% 44% at 50% -6%, rgba(241, 245, 249, 0.20) 0%, rgba(59, 130, 246, 0.12) 38%, transparent 74%) !important;
  background-repeat: no-repeat !important;
  color: #f8fafc !important;
}`,
  },
  {
    id: 'warm-editorial-paper',
    name: 'Warm Editorial Paper',
    kind: 'texture',
    demoType: 'warm-editorial-paper',
    description:
      'Tactile warm alabaster cream paper (#faf8f5) paired with whisper paper-fiber warmth and rich espresso ink—inviting, human, and unmistakable.',
    previewStyle: {
      backgroundColor: '#faf8f5',
      backgroundImage:
        'radial-gradient(ellipse 85% 60% at 50% 0%, rgba(255, 253, 249, 0.9) 0%, rgba(243, 237, 226, 0.55) 100%)',
    },
    siteCssText: `/* VibeStudio Live Surface: Warm Editorial Paper */
html, body {
  background-color: #faf8f5 !important;
  background-image:
    radial-gradient(ellipse 90% 55% at 50% 0%, rgba(255, 253, 249, 0.92) 0%, rgba(241, 235, 224, 0.45) 75%, transparent 100%) !important;
  color: #1c1917 !important;
}
body::after {
  content: "" !important;
  position: fixed !important;
  inset: 0 !important;
  pointer-events: none !important;
  z-index: 2147483000 !important;
  background-image: url("${FILM_GRAIN_SVG_DATA_URI}") !important;
  background-size: 200px 200px !important;
  opacity: 0.03 !important;
  mix-blend-mode: multiply !important;
}`,
  },
  {
    id: 'deep-nebula-glow',
    name: 'Deep Indigo Horizon Glow',
    kind: 'shader',
    demoType: 'particles',
    description:
      'Atmospheric midnight-void canvas kissed by a restrained cobalt and deep indigo horizon glow along top and bottom planes.',
    previewStyle: {
      backgroundColor: '#050816',
      backgroundImage:
        'radial-gradient(ellipse 80% 48% at 50% 108%, rgba(37, 99, 235, 0.42) 0%, rgba(67, 56, 202, 0.22) 45%, transparent 74%), radial-gradient(ellipse 55% 40% at 80% 12%, rgba(56, 189, 248, 0.16) 0%, transparent 65%)',
    },
    siteCssText: `/* VibeStudio Live Surface: Deep Indigo Horizon Glow */
html, body {
  background-color: #050816 !important;
  background-image:
    radial-gradient(ellipse 85% 45% at 50% 105%, rgba(37, 99, 235, 0.34) 0%, rgba(67, 56, 202, 0.18) 45%, transparent 74%),
    radial-gradient(ellipse 60% 38% at 82% 10%, rgba(56, 189, 248, 0.14) 0%, transparent 64%) !important;
  background-attachment: fixed !important;
  color: #f8fafc !important;
}`,
  },
];

export function getGenerativeBackgrounds(): GenerativeBackgroundItem[] {
  return GENERATIVE_BACKGROUNDS;
}

// ---------------------------------------------------------------------------
// 6. UI Micro-Audio & Film SFX Store (8 playable zero-dependency Web Audio recipes)
// ---------------------------------------------------------------------------

export type MicroAudioCategory = 'ui-click' | 'feedback' | 'transition' | 'film-sfx';

export interface MicroAudioSynthStep {
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  startFreq: number;
  endFreq: number;
  delaySec: number;
  durationSec: number;
  gain: number;
  filterType?: 'lowpass' | 'highpass' | 'bandpass';
  filterStartFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
}

export interface ExternalAudioLibraryLink {
  id: string;
  name: string;
  url: string;
  note: string;
}

export interface MicroAudioPreset {
  id: string;
  name: string;
  category: MicroAudioCategory;
  durationMs: number;
  description: string;
  bestFor: string;
  synth: {
    masterGain: number;
    steps: MicroAudioSynthStep[];
  };
  codeSnippet: string;
  externalSources: ExternalAudioLibraryLink[];
  tags: string[];
}

const EXTERNAL_AUDIO_LIBRARIES: ExternalAudioLibraryLink[] = [
  {
    id: 'freesound',
    name: 'Freesound',
    url: 'https://freesound.org',
    note: '600,000+ CC-licensed tactile foley, ambient textures, and UI audio clips.',
  },
  {
    id: 'mixkit',
    name: 'Mixkit Free SFX',
    url: 'https://mixkit.co/free-sound-effects/',
    note: 'Royalty-free clicks, swooshes, risers, and commercial-ready video transitions.',
  },
  {
    id: 'elevenlabs-sfx',
    name: 'ElevenLabs Sound Effects',
    url: 'https://elevenlabs.io/sound-effects',
    note: 'Text-to-SFX AI generator for bespoke film risers, glass impacts, and UI Foley.',
  },
];

const MICRO_AUDIO_PRESETS: MicroAudioPreset[] = [
  {
    id: 'tactile-click',
    name: 'Tactile Click',
    category: 'ui-click',
    durationMs: 32,
    description:
      'Crisp precision hardware micro-switch detent combining a fast filtered transient burst with a tight triangle body snap.',
    bestFor: 'Primary buttons, toggle switches, toolbar actions, and filter pills',
    synth: {
      masterGain: 0.32,
      steps: [
        {
          wave: 'triangle',
          startFreq: 1650,
          endFreq: 340,
          delaySec: 0,
          durationSec: 0.026,
          gain: 0.75,
        },
        {
          wave: 'noise',
          startFreq: 2200,
          endFreq: 900,
          delaySec: 0,
          durationSec: 0.014,
          gain: 0.35,
          filterType: 'bandpass',
          filterStartFreq: 2600,
          filterEndFreq: 1400,
          filterQ: 2.2,
        },
      ],
    },
    codeSnippet: `export function playTactileClick() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1650, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.026);
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.032);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['click', 'button', 'tactile', 'switch', 'micro-audio'],
  },
  {
    id: 'soft-glass-pop',
    name: 'Soft Glass Pop',
    category: 'ui-click',
    durationMs: 95,
    description:
      'Clean Apple-inspired liquid glass bubble pop with a gentle upward sine pitch glide and subtle harmonic shimmer.',
    bestFor: 'Popover opens, drawer reveals, tab switches, and card selections',
    synth: {
      masterGain: 0.28,
      steps: [
        {
          wave: 'sine',
          startFreq: 340,
          endFreq: 720,
          delaySec: 0,
          durationSec: 0.075,
          gain: 0.85,
        },
        {
          wave: 'sine',
          startFreq: 1080,
          endFreq: 1420,
          delaySec: 0.012,
          durationSec: 0.065,
          gain: 0.22,
        },
      ],
    },
    codeSnippet: `export function playSoftGlassPop() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(720, now + 0.075);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.095);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['pop', 'glass', 'apple', 'popover', 'selection'],
  },
  {
    id: 'hover-tick',
    name: 'Hover Tick',
    category: 'ui-click',
    durationMs: 18,
    description:
      'Feather-light precision watchmaker tick at low gain—adds subtle tactile feedback without ever feeling noisy.',
    bestFor: 'Dock hover magnification, timeline scrubbing, sliders, and menu focus',
    synth: {
      masterGain: 0.16,
      steps: [
        {
          wave: 'sine',
          startFreq: 2450,
          endFreq: 1180,
          delaySec: 0,
          durationSec: 0.016,
          gain: 0.85,
        },
      ],
    },
    codeSnippet: `export function playHoverTick() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(2450, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.015);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.017);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.02);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['hover', 'tick', 'subtle', 'slider', 'dock'],
  },
  {
    id: 'success-chime',
    name: 'Success Chime',
    category: 'feedback',
    durationMs: 440,
    description:
      'Warm three-note ascending major triad chime (C6 -> E6 -> G6) with velvet exponential decay that signals completion calmly.',
    bestFor: 'Saved edits, checkout success, completed AI tasks, and publish confirmations',
    synth: {
      masterGain: 0.24,
      steps: [
        {
          wave: 'sine',
          startFreq: 1046.5,
          endFreq: 1046.5,
          delaySec: 0,
          durationSec: 0.24,
          gain: 0.65,
        },
        {
          wave: 'sine',
          startFreq: 1318.5,
          endFreq: 1318.5,
          delaySec: 0.07,
          durationSec: 0.28,
          gain: 0.65,
        },
        {
          wave: 'triangle',
          startFreq: 1568.0,
          endFreq: 1568.0,
          delaySec: 0.14,
          durationSec: 0.3,
          gain: 0.38,
        },
      ],
    },
    codeSnippet: `export function playSuccessChime() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const notes = [1046.5, 1318.5, 1568.0];
  notes.forEach((freq, i) => {
    const t = now + i * 0.07;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 2 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['success', 'chime', 'confirmation', 'complete', 'harmonic'],
  },
  {
    id: 'whoosh-transition',
    name: 'Whoosh Transition',
    category: 'transition',
    durationMs: 360,
    description:
      'Silky air-rush bandpass sweep across filtered white noise—tailor-made for scene cuts, drawer reveals, and launch video transitions.',
    bestFor: 'Page transitions, drawer slides, carousel wipes, and HyperFrames video cuts',
    synth: {
      masterGain: 0.32,
      steps: [
        {
          wave: 'noise',
          startFreq: 280,
          endFreq: 2200,
          delaySec: 0,
          durationSec: 0.34,
          gain: 0.85,
          filterType: 'bandpass',
          filterStartFreq: 280,
          filterEndFreq: 2400,
          filterQ: 1.8,
        },
        {
          wave: 'sine',
          startFreq: 180,
          endFreq: 95,
          delaySec: 0.04,
          durationSec: 0.24,
          gain: 0.25,
        },
      ],
    },
    codeSnippet: `export function playWhooshTransition() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.8;
  filter.frequency.setValueAtTime(280, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
  filter.frequency.exponentialRampToValueAtTime(420, now + 0.34);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.26, now + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['whoosh', 'transition', 'video', 'drawer', 'sweep'],
  },
  {
    id: 'subtle-sub-drop',
    name: 'Subtle Sub-Drop',
    category: 'film-sfx',
    durationMs: 560,
    description:
      'Cinematic low-end pitch dive (132Hz -> 38Hz) with a warm muffled transient punch for launch titles and hero reveals.',
    bestFor: 'Product launch film hooks, keynote title reveals, and dramatic hero drops',
    synth: {
      masterGain: 0.42,
      steps: [
        {
          wave: 'sine',
          startFreq: 132,
          endFreq: 38,
          delaySec: 0,
          durationSec: 0.54,
          gain: 0.95,
        },
        {
          wave: 'noise',
          startFreq: 400,
          endFreq: 120,
          delaySec: 0,
          durationSec: 0.08,
          gain: 0.28,
          filterType: 'lowpass',
          filterStartFreq: 420,
          filterEndFreq: 110,
          filterQ: 0.9,
        },
      ],
    },
    codeSnippet: `export function playSubtleSubDrop() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(132, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.5);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.38, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.56);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['sub-drop', 'bass', 'cinema', 'launch-film', 'impact'],
  },
  {
    id: 'notification-ping',
    name: 'Notification Ping',
    category: 'feedback',
    durationMs: 290,
    description:
      'Clear crystalline two-tone ping (A5 -> E6 fifth interval) designed to grab attention gently without startling the user.',
    bestFor: 'Sonner toast alerts, chat replies, agent finish signals, and live updates',
    synth: {
      masterGain: 0.24,
      steps: [
        {
          wave: 'sine',
          startFreq: 880,
          endFreq: 880,
          delaySec: 0,
          durationSec: 0.14,
          gain: 0.65,
        },
        {
          wave: 'sine',
          startFreq: 1318.5,
          endFreq: 1318.5,
          delaySec: 0.055,
          durationSec: 0.23,
          gain: 0.72,
        },
      ],
    },
    codeSnippet: `export function playNotificationPing() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  [
    { f: 880, t: 0, d: 0.14 },
    { f: 1318.5, t: 0.055, d: 0.23 },
  ].forEach(({ f, t, d }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + t);
    gain.gain.setValueAtTime(0.0001, now + t);
    gain.gain.linearRampToValueAtTime(0.16, now + t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t + d);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + t);
    osc.stop(now + t + d + 0.02);
  });
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['ping', 'notification', 'toast', 'sonner', 'alert'],
  },
  {
    id: 'typewriter-tick',
    name: 'Typewriter Tick',
    category: 'film-sfx',
    durationMs: 26,
    description:
      'Crisp, dry mechanical keystroke strike combining a high-passed snap burst and tight woody triangle click.',
    bestFor: 'Kinetic text reveals, terminal typing demos, cmdk search input, and code videos',
    synth: {
      masterGain: 0.28,
      steps: [
        {
          wave: 'noise',
          startFreq: 3400,
          endFreq: 1800,
          delaySec: 0,
          durationSec: 0.014,
          gain: 0.72,
          filterType: 'highpass',
          filterStartFreq: 3000,
          filterEndFreq: 2000,
          filterQ: 1.4,
        },
        {
          wave: 'triangle',
          startFreq: 940,
          endFreq: 260,
          delaySec: 0,
          durationSec: 0.022,
          gain: 0.55,
        },
      ],
    },
    codeSnippet: `export function playTypewriterTick() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.015);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
  noise.connect(hp).connect(gain).connect(ctx.destination);
  noise.start(now);
}`,
    externalSources: EXTERNAL_AUDIO_LIBRARIES,
    tags: ['typewriter', 'keystroke', 'kinetic-text', 'terminal', 'sfx'],
  },
];

export function getMicroAudioPresets(): MicroAudioPreset[] {
  return MICRO_AUDIO_PRESETS;
}

export function getExternalAudioLibraries(): ExternalAudioLibraryLink[] {
  return EXTERNAL_AUDIO_LIBRARIES;
}

---
version: 1
slug: 'src-app-mail-generator-page-tsx'
primary_target: 'src/app/mail-generator/page.tsx'
related_targets:
  [
    'src/app/page.tsx',
    'src/app/layout.tsx',
    'src/app/mail-generator/reply/page.tsx',
    'src/app/mail-generator/chat/page.tsx',
    'src/app/mail-generator/privacy/page.tsx',
    'src/app/korea-visa/page.tsx',
    'src/app/shipping-calculator/page.tsx',
    'src/app/not-found.tsx',
  ]
---

# Surface brief: Made for X tool pages (site-wide redesign, 2026-12-21)

Scope: shared shell (header, footer), `/`, `/mail-generator` (+ `/reply`, `/chat`, `/privacy`), `/korea-visa`, `/shipping-calculator`, 404. Visitor mode: Operate (tool pages), Read (privacy), directory (home, 404).

Audience and job: visitors from search who need one job done now (a Japanese business email, a reply, a Slack/Teams message, the Korean visa PDF, the cheapest Mercari shipping). Success: they know what the tool makes and what to do first within seconds, and leave with the output.

Constraints: URLs, behaviour, API contracts, titles and descriptions, privacy legal text word for word, Vercel Analytics. Japanese first, English as small secondary labels like station signs.

Unresolved: none. Direction chosen unattended from the brief (no decision page could be shown).

## Direction contract

THESIS: Every tool page is a sign at a decision point: one yellow sign says what the tool makes, numbered steps say what to do next, and only the next step is lit. It refuses the category default of a centred title over a white card form with a blue button and emoji chips.

OWN-WORLD: Black frame header; sign-yellow #FFCC00 panels with sign-black #0B0B0B type; white pictograms in black inset squares; cool grey ground and white work panels (dark: near-black ground, graphite panels, the yellow stays lit); hairline rules, small square corners, no drop shadows; Signika (a wayfinding face) for Latin and numerals over the Japanese system gothic; monumental numerals for steps, prices and page numbers; yellow only for the current step and the primary action.

STORY: A visitor sees in one look what the tool makes (the sign plus a labelled example of the output), writes or measures in step 1, presses the one lit button in step 2, and copies or downloads in step 3, in the same place the example sat.

FIRST VIEWPORT: /mail-generator at 390px: black header with the mark and three tool links, the current one lit yellow; yellow sign with envelope pictogram, H1 日本語メール作成 AI and one line; mode tabs メール / 返信 / チャット; step [1] lit with example chips and the request textarea; language select and the lit 作成 button inside the first screen. At 1440px: the sign full width, then two columns: steps 1-2 left, step 3 result panel right showing a labelled example until the real email arrives.

FORM: airport wayfinding sign system (dealt challenger, catalog wayfinding-cartography-signage-terminal-yellow-wayfinding), fused with the product; it beat the assigned direction (candidate 5 of my list, a school-notebook world) on clarity and familiarity. Signature move: numbered step markers that re-sign as the task advances (current step lit yellow, done steps checked, a short split-flap flip on change). Raise from the orienteering map: yellow is reserved for the active leg only. Raise from the cassette j-card: capacity shown exactly, a right-aligned character meter. Raise from the Japanese high-density web: no whitespace inflation, hairline-ruled sections instead of floating cards, the task fits the first screens. Raise from the streaming wall: the focused step lifts while the others recede. Raise from the split-flap board: state changes restyle in place without layout shift. seed:7e52e1a97f8ef054

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

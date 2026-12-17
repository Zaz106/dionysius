# SITE.md — Dionysius

Site-specific values and quirks. This file wins over `BUILD-RULES.md` when they disagree.

## Basics

- Single static page: `index.html`, opens straight from disk (header and footer are inline, no `includes.js`).
- Language: `en`.
- Design: Figma frame `Mockup · Desktop 1920` (node 939:164). Desktop only, no mobile frame.
- Reference export: `figma/refs/home-desktop.png` (1607 px wide, 0.837x; the tools scale it to 1920).
- Figma plan: free. Path A in `FIGMA-TO-CODE.md` (no connector calls).

## Brand

| Role | Value |
|---|---|
| Page / nav | `#040404` |
| Panels and cards | `#070707` (hero panel `#0c0c0c`, chips `#161616`) |
| Hero gradient | `#040404` → `#9dade4` (bottom 45% of the hero) |
| Lime (buttons / accent text) | `#b6c800` / `#b5c900` |
| Orange | `#ff5d00` (decision boundary `#f56700`) |
| Cream (contact band) | `#f3f1e9`, fading to `#ff5d00` on the right |
| Ink on lime / cream | `#151414` |
| Card body text | `#9a9590` |

Fonts (Google Fonts):

| Use | Family | Settings |
|---|---|---|
| Display headings, pull quotes | Fraunces 400 + italic | `font-variation-settings: "SOFT" 0, "WONK" 1` |
| Everything else | DM Sans 300 / 400 / 500 / 600 | `font-variation-settings: "opsz" 14` (as Figma sets it) |

## Layout

- Exact at 1920. Breakpoints `1600 / 1440 / 1024 / 768 / 480`.
- Nav collapses to a menu button at 1024. Two-column sections stack at 1024. Card rows: 4 → 2 at 1024 → 1 at 768.
- Diagrams are inline SVG in design px. The two wide ones scroll sideways on phones.

## Files

- `assets/css/global.css` (reset), `assets/css/home.css` (page), `assets/js/home.js` (menu toggle only).
- `assets/images/brand/` `logo.svg`, `logo-small.svg` (footer mark and favicon).
- `assets/images/graphics/` the four card illustrations (SVG with embedded glow).
- `assets/images/icons/` the four use-case icons.
- `assets/images/photos/middle-power-2.webp` (made from `middle-power-2.png`, which is kept as the source).

## Copy

- "Physcial / Spatial" in the operational reality diagram is spelled as in Figma.
- Nav, footer and "Learn more" links point at in-page anchors or `#` placeholders; the contact button uses `mailto:hello@dionysius.ai`.

## Lessons

- Compact diagram labels rendered under 10px on 320 phones: they get a 360 step so every label is 11px+ on screen. The header now shares the content's side edges (it sat 70px / 25px from the window edge, the content 185px at 1920).

- DM Sans must use `"opsz" 14` to match Figma; without it the decision statement wrapped to 3 lines instead of 4.
- Hidden `<br>` glued "Every" and "Physical" together on mobile: keep a space before every `<br>`.
- At 1440 the headlines wrapped into 4 lines with one-word lines: added a 1440 type step and let the diagrams shrink first.
- Footer link rows drifted 1px each: list items need the link's font-size and line-height.
- The hero background is a gradient to periwinkle, not flat black: sample the full height of every section.
- Fig 0.3's export is the visible stack only (140×161), not the 140×409 clipped frame: positioned at top 154px.

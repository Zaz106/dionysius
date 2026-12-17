# Build Rules

House style for every static site built from this kit. Site-specific values (colours, fonts, container width, special pages) live in `SITE.md`, never here.

---

## 1. Project shape

```
index.html                      # Redirect or copy of pages/index.html
pages/                          # One folder per route, each route is index.html
  index.html                    # Home
  home.css / home.js            # Page-only CSS/JS, colocated with the page
  about-us/
    index.html
    about-us.css / about-us.js
components/
  layout/header/                # header.html + header.css + header.js
  layout/footer/
  ui/<name>/                    # Shared UI: buttons, cards, accordions
assets/
  css/global.css                # Reset, skip link, .sr-only. Nothing else.
  js/includes.js                # Partial loader. Loads sibling .css/.js of each data-include.
  js/vendor/                    # Third-party scripts, checked in
  images/<group>/               # brand/ heroes/ photos/ icons/ graphics/ ...
  video/  downloads/  fonts/
figma/                          # Handoff working files (values JSON, reference PNGs). Not served.
tools/                          # Dev-only npm tooling. Never loaded by the site.
```

- One concern per file. Page CSS never styles the header; header CSS never styles page sections.
- Shared UI lives in `components/`. Page-specific layout lives in the page's CSS.
- Delete unused files and markup. No commented-out UI, no parked assets.

### Assets

- File and folder names are lowercase kebab-case, no spaces: `hero-mining-tunnel.webp`.
- Reference with root-absolute URLs: `/assets/...`, `/components/...`. Never `../../`.
- Photos ship as `.webp`. Icons and logos as `.svg`.
- Name an asset after its Figma layer name (kebab-cased).

---

## 2. HTML

- First line `<!DOCTYPE html>` (uppercase). `lang` from `SITE.md`.
- Head block is copied from `templates/page/index.html`: charset, viewport, title, description, robots, canonical, Open Graph, Twitter, favicon, CSP, font preconnect, page CSS, shared component CSS.
- Body order: header include → `<main id="main">` → footer include → `includes.js` → optional page JS.
- Partials are pulled in with `<div data-include="/components/layout/header/header.html"></div>`.
- Every HTML partial ends with a `</body>` sentinel so Live Server injects at the end instead of mid-SVG. `includes.js` strips it.
- Section shells: `<section class="section <name>Section">` wrapping `<div class="container">`, except full-bleed sections.
- Class names are **camelCase**: `heroSection`, `introLead`, `pillBtn`. Not BEM, not kebab, not snake. State classes are the one exception: `is-open`, `is-active`.
- Name a section's class after its Figma frame name (see `FIGMA-SETUP.md`).
- Images: `width` + `height` + `decoding="async"`. Decorative images `alt=""`. The LCP hero image gets `fetchpriority="high"`, everything else below the fold `loading="lazy"`.
- Links styled as buttons use the shared button component. Never invent a second button.
- No inline styles.

---

## 3. CSS

### Values

- **Literal values only.** No design tokens, no Sass, no `clamp()`, no custom properties in `global.css`.
- A custom property is allowed only when **declared on the component's own root selector** and used inside that component (for a repeated calculation like a button's arrow size). It travels with the component when copied, so it never breaks a port.
- Units: `rem` for sizes, spacing and type (Figma px ÷ 16). `px` only for 1px borders and hairlines. Unitless `line-height`.
- Rounding: spacing to the nearest `0.125rem`, font sizes to the nearest `0.0625rem`. `ladder.mjs` does this for you.

### Breakpoints

Always this list, always `max-width`:

```
1600 / 1440 / 1024 / 768 / 480 / 420 / 380
```

1440 is for type only (display headings and large statements), so headlines sized for a wide design still break well on 1366–1536 laptops. `ladder.mjs` leaves it out unless the values change there.

- The media query sits **directly under the selector it scales**, not in a block at the bottom of the file.
- A site may add one stack point (for example 900) in `SITE.md` for a specific layout change. Nowhere else.
- Never hand-pick in-between values. Run `tools/ladder.mjs` with the desktop and mobile values from Figma. See `FIGMA-TO-CODE.md` §5 for the rule it applies.
- Layout changes (grid → stack, row → column, hide/show) are decided by the mobile frame and placed at the breakpoint where the desktop layout first breaks, usually 1024 or 768. Check by resizing.

### Self-contained files

- Each page CSS file is self-contained. Repeat `.section` / `.container` / `.sectionTitle` literals rather than reaching into another page's sheet.
- Each component CSS file is self-contained: it declares its own `font-family`, colours and sizes and relies on nothing but the reset in `global.css`.
- Never redeclare a shared component's classes in a page sheet. Layout-only extras (margin, grid placement, min-width) go on a page-specific class: `.heroCta`.

### Portability header (mandatory on every component CSS file)

The first comment in each component's CSS lists every brand value it uses, so moving it to another site is a find-and-replace:

```css
/* pillBtn — shared pill button
   Brand values (replace these when porting):
     #263978  navy — default fill
     #ff6a14  orange — hover fill
     #ffffff  white
     "Archivo", "Arial Narrow", sans-serif — label
*/
```

If you add a new brand literal to a component, add it to the header in the same change.

### Motion and misc

- Honour `prefers-reduced-motion: reduce`.
- Entrance easing: `cubic-bezier(0.22, 1, 0.36, 1)`. UI state transitions: `0.3s ease-in-out`. A site may override in `SITE.md`.
- No `!important` unless a third-party or user-agent style can't be beaten another way. Leave a comment saying which.
- Accordions are CSS-driven: a one-row grid transitioning `grid-template-rows: 0fr` → `1fr`. JS only toggles `.is-open` and `aria-expanded`. No measuring, no `max-height` tricks.

---

## 4. JavaScript

- One IIFE per file, `var` / `function`. No `import` / `export`, no TypeScript, no jQuery.
- Feature-detect, then bail if the root node is missing: `if (!root) return;`.
- Component JS is fetched and run by `includes.js`. Page JS is a normal `<script src="./page.js">` after `includes.js`.
- Code that needs included partials waits for `document.addEventListener("site:includes-ready", ...)`.
- Don't attach listeners to `window` for things a component root can observe.
- Respect `prefers-reduced-motion` (skip animations and smooth scroll).

---

## 5. Definition of done

- Built from measured design values via `FIGMA-TO-CODE.md`, not from the look of a screenshot.
- `tools/compare.mjs` run against every reference export (desktop, and mobile if there is one): every section within tolerance (height ±4px, diff under 5%), **and every `*-side.png` opened and checked by eye**.
- `tools/shoot.mjs` run: `checks.md` clean (or each remaining item explained), **and the screenshots at 1440, 1024 and 390 opened and checked**: nothing overflows, wraps badly, overlaps, sits in a big empty area or is too small to read.
- Shared components still look right on pages you didn't edit.
- Only the designer's assets are used, or every stand-in is named `*-standin.*` and reported. No unused assets, no Figma asset URLs, every image has width/height.
- Any miss you had to fix by hand is logged under **Lessons** in `SITE.md` (or in §6 below, if it applies to every site).

---

## 6. Lessons (every site)

One line per miss that would happen again on another site. Newest first.

- Variable fonts: match Figma's axis settings exactly (`font-variation-settings: "opsz" 14` for DM Sans as Figma sets it). A wrong optical size changes text width by 5–10% and moves every line break.
- A forced `<br>` needs a space before it (`Every <br />Physical`). Hidden on mobile, it otherwise glues two words together.
- Protect the last two words of display headings with `&nbsp;` so no heading ends on one word.
- Headlines sized for a 1920 frame wrap badly at 1366–1536 laptop widths: add a 1440 type step and let diagrams in two-column sections shrink (`flex: 0 1 45%`) before the text does.
- `line-height` set on a link inside a list item doesn't set the item's height: set `font-size` and `line-height` on the list too, or rows drift 1px each.
- Lazy-loaded images are blank in full-page screenshots unless they are forced to load first (`tools/lib.mjs` does this; do the same in any other screenshot script).
- Tall cards that sit in a row of four become mostly empty when they stack: shorten them at the breakpoint where they wrap.
- A downscaled reference blurs small text, so a low diff % can hide wrong weights and sizes. Always open the side-by-side images.
- Diagrams built from boxes and labels: inline SVG with a design-px `viewBox`, not absolutely positioned HTML.
- Single-page sites can inline header and footer instead of using `includes.js`, so the page opens straight from disk (`file://`) without a server.

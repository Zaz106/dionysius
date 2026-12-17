# Figma to Code

The procedure an agent follows to turn a Figma design into a page. Follow it in order. Do not write code from a screenshot alone, and do not call a build done until you have looked at it.

There are two ways to get the design's numbers. **Path A works on Figma's free plan and is the default.** Path B uses the Figma connector, which is heavily rate-limited on the free (Starter) plan: one page can use up the allowance, so treat each call as scarce.

---

## 0. What you need before starting

From the designer (see `FIGMA-SETUP.md` §6, all free-plan exports):

| File | Where it goes |
|---|---|
| The page frame exported as PNG at **1x** (any scale works, 1x is best) | `figma/refs/<page>-desktop.png` |
| The mobile frame, if one exists | `figma/refs/<page>-mobile.png` |
| Every logo, icon and illustration as **SVG**, photos as PNG/JPG at 2x | `assets/images/<group>/<kebab-name>.<ext>` |
| `figma/handoff.md` filled in (template in `templates/handoff.md`) | fonts, colours, links, states, notes |

If any of this is missing, ask for it once, in one list, then carry on with what you have. Don't cut assets out of the reference PNG unless the person agrees: they come out blurry and get shipped by accident. If you must, name them `*-standin.*` and list them in your report.

## 1. Read the house rules

Read `SITE.md`, `BUILD-RULES.md` and `figma/handoff.md`. List the components that already exist in `components/` so you can reuse them.

## 2. Get the measurements

### Path A — from the exports (free plan, default)

The reference PNG is the source of truth. Measure it with `tools/probe.mjs`. Every number it prints is already in design px:

```
cd tools
node probe.mjs --ref ../figma/refs/home-desktop.png --design-width 1920 --rows 0,0,1920,1000
```

| You need | Use |
|---|---|
| Section boundaries | `--rows` over the full width: background colour changes show up as bands |
| Text line positions, line height | `--rows` over the text block: the **pitch** between tops is the line height |
| Font size | Cap height ÷ the font's cap ratio (about 0.7 for DM Sans and Inter); confirm by rendering and comparing |
| Left/right edges, widths, gaps | `--cols` over a strip through the elements |
| Exact box of a button, card or image | `--bounds` around it |
| Colours | `--pick` in a flat area, never on the anti-aliased edge of text |
| Gradients | `--gradient` along the direction of the fade, then copy the stops |
| A close look | `--crop … --zoom 3 --out ../figma/probe.png`, then open the image |

Tips from real builds:
- Text colour on a dark background is usually white at an opacity: `#818181` on `#040404` is `rgba(255,255,255,0.5)`. Check by working backwards from the background.
- Figma letter-spacing is often a % of font size: `-2%` = `-0.02em`, `-5%` = `-0.05em`. Use `em` so it scales with the font.
- Figma's "auto" line height is about 1.3× the size for most sans fonts. A 26px-tall text box for 20px text is "auto".
- Variable fonts with an optical-size axis (DM Sans, Fraunces, Inter): find out whether Figma pins `opsz`. A wrong `opsz` changes text width by 5–10% and moves every line break.

### Path B — through the Figma connector (paid plan, or a few calls to spare)

Budget the calls. In priority order:

1. `get_metadata` on the **page frame**. One call returns the position and size of every layer on the page. It's the most valuable single call: save its output to `figma/<page>.metadata.xml` and measure from it.
2. `get_design_context` on a section only where text styles or effects aren't clear from the export.
3. Skip `get_screenshot` (you have the PNG) and `download_assets` (the designer exports the assets).

Parse links as `figma.com/design/<fileKey>/<name>?node-id=<a>-<b>` → `nodeId = <a>:<b>`. The code the connector returns is a measurement sheet, not code to paste: it is React + Tailwind with absolute positions. If a call fails with a rate-limit message, stop calling and switch to Path A. Don't retry.

## 3. Write the values file

Before writing any CSS, create `figma/<page>.values.json` with one entry per element you'll style, in design px, desktop value first and mobile second:

```json
{
  ".heroTitle": {
    "_source": "probe --rows 200,280,1300,200 (pitch 90)",
    "font-size": ["96px", "44px"],
    "line-height": ["90px", "46px"],
    "letter-spacing": ["-0.02em", "-0.02em"]
  }
}
```

The `_source` key records where the numbers came from, so a later fix can re-check them. No mobile frame? Write one value and see §5.

## 4. Map the structure

- Reuse existing components wherever the design uses them. Only extend a component when the design needs something it can't do, and update its portability header.
- Turn layout into flex or grid with the measured gaps. Use absolute positioning for real overlays only.
- Build diagrams and charts made of shapes and labels as **inline SVG** with a `viewBox` in design px. Coordinates come straight from the design, the diagram scales cleanly, and the text stays real text.
- Name classes after the Figma layer names (camelCase).
- Decide what's interactive and build it with real elements: `<a>`, `<button>`, `aria-expanded`.

## 5. Breakpoints

With a mobile frame, run `node tools/ladder.mjs figma/<page>.values.json` and paste its output. The rule:

| Breakpoint | Value |
|---|---|
| base, 1600 | D |
| 1024 | 40% of the way from D to M (or halfway to T) |
| 768 | 70% of the way from D to M (or T) |
| 480 | M |
| 420 / 380 | M, font sizes × 0.96 / × 0.92 |

**Desktop-only designs** (no mobile frame): build the design width exactly, then:
- Add a **1440** step for display type. Most laptops are 1366–1536 wide, and big headlines that fit at 1920 wrap badly there.
- Keep the designer's heading line breaks at desktop widths. Protect the last two words of a heading with `&nbsp;`. A forced `<br>` needs a space before it (`Every <br />Physical`), or words run together when the `<br>` is hidden on mobile.
- Stack two-column sections at 1024. Card rows go 4 → 2 at 1024 → 1 at 768. Shorten tall cards when they stack, or they become mostly empty.
- Wide diagrams with small labels: let them scroll sideways on phones (`overflow-x: auto` on the wrapper) rather than shrinking the text to nothing.
- Run `shoot.mjs` (§7) and fix every orphan and overflow it reports.

## 6. Assets

- Use the designer's exported files. Keep SVGs as SVG, with their root `width`/`height`.
- Photos: convert to `.webp` (quality 80–85) at no more than 2× the displayed size.
- Every `<img>` gets `width`, `height`, `decoding="async"` and `alt`. Below the fold, add `loading="lazy"`.
- No Figma asset URLs may remain in the code.

## 7. Check it (mandatory, and you must look)

From `tools/` (first time only: `npm install`, see `README.md`):

```
node compare.mjs --page ../index.html --ref ../figma/refs/home-desktop.png --design-width 1920
node shoot.mjs   --page ../index.html
```

- `compare.mjs` lines each section up with the reference and reports start drift, height difference and % of pixels that differ. It writes `figma/diff/<section>-side.png` (design | build | diff) and `report.md`.
- `shoot.mjs` screenshots the page at 1920, 1440, 1280, 1024, 768, 480 and 390. It flags horizontal overflow, broken images, text overflowing its box, orphan words in headings and small tap targets, and writes `figma/shots/checks.md`.

Tolerance: section **height within 4px** and **diff under 5%**. A low number is necessary but not enough: a downscaled reference blurs small text, so wrong sizes can still score well. Then:

1. **Open every `*-side.png`** at full size, section by section. Check type weight and size, alignment, colours, icon sizes and positions.
2. **Open every `shots/<width>.png`**, especially 1440, 1024 and 390. Look for bad line breaks, cramped or empty areas, and text too small to read.
3. Fix, re-run, repeat. Three rounds at most, then report what's still off and why.

## 8. Report and learn

Tell the person, briefly: what was built, the compare table, what the screenshots showed at each width, and anything you couldn't match and why.

For every miss you had to fix by hand, add one line under **Lessons** in `SITE.md`. If it applies to every site, add it to `BUILD-RULES.md` §6 instead.

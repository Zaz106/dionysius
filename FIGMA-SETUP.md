# Figma Setup

How to build and export the Figma file so the agent can turn it into exact code. **Everything here works on Figma's free plan.** The agent measures your exports with `tools/probe.mjs`; if a paid plan's connector is available it reads the frames directly too, and the cleaner the structure, the closer the code either way.

---

## 1. Pages and frames

- One Figma page per site page: `Home`, `About Us`, `Contact Us`.
- One **top-level frame per section**, not one giant frame per page. The agent builds a section at a time.
- Every section has **two frames**:

  | Frame | Width | Name |
  |---|---|---|
  | Desktop | **1440** | `heroSection / desktop` |
  | Mobile | **390** | `heroSection / mobile` |

  Optional: a `heroSection / tablet` frame at **768** when the tablet layout is genuinely different (a 3-column grid that becomes 2). If it exists, the agent uses it for 1024 and 768 instead of calculating them.

- The part before ` / ` is the **class name** the section gets in code. Use camelCase and end it with `Section`.
- Lay the two frames side by side so you can see both.

## 2. Auto layout everywhere

This matters more than anything else.

- Use **auto layout** for every stack, row and grid. Auto layout becomes flex/grid with exact gaps and padding. Freely placed layers become `position: absolute`, which breaks when the screen size changes.
- Set padding on the section frame itself (that becomes the section padding).
- Set content width with a frame of fixed max width inside the section (that becomes `.container`). Match the container width in `SITE.md`.
- Use **Fill container** / **Hug contents** deliberately: fill becomes `width: 100%` / `flex: 1`, hug becomes auto width.
- Only use absolute positioning for things that really are layered: a background image, a badge pinned to a corner, a decorative shape.

## 3. Naming layers

The agent turns layer names into class names and file names, so name the layers that matter:

- Text blocks and wrappers: camelCase, the way they'd be named in CSS: `heroTitle`, `heroLead`, `featureCard`.
- Images: kebab-case, the way the file should be named: `hero-mining-tunnel`, `client-logo-anglo`.
- Leave `Frame 4821` only on wrappers that don't need a class.

## 4. Type, colour, images

- Make text styles (`H1`, `H2`, `Body`, `Label`) and use them. The agent still writes literal values, but consistent styles mean consistent values.
- Use only fonts listed in `SITE.md`. If a font isn't on Google Fonts or self-hosted, say so in the handoff.
- Use colour styles from the palette in `SITE.md`. One-off colours are fine, but they'll end up as one-off literals in code.
- Use real copy. Lorem ipsum hides line-wrap problems.
- Place final images (or close stand-ins) at the size they'll display. Mark layers you want exported as images by giving them an export setting.
- Icons: use vector layers or components, not flattened PNGs.

## 5. Components and states

- A Figma component that exists in code (a button, a card) should have the **same name as its code class**: `pillBtn`. The agent will reuse the code component instead of rebuilding it.
- Show interactive states as variants or separate frames: `pillBtn / hover`, `faqItem / open`. If a state isn't drawn, the agent follows the defaults in `SITE.md`.
- Mark anything interactive that isn't obvious (a carousel, a tab switcher) with a Figma comment.

## 6. Exporting the handoff (free plan)

The agent works from files, so export these. All of them work on the free plan.

**Reference images**
- Select the page frame (or each section frame) → Export panel → **PNG, 1x** → Export. Save as `figma/refs/<page>-desktop.png` (and `-mobile.png`).
- 1x keeps the numbers exact. If the frame is too tall for one export, export each section instead: `figma/refs/<sectionName>-desktop.png`.

**Assets**
- Logos, icons, illustrations, diagrams with effects: select the layer or group → Export → **SVG**. Untick "Outline text" only if the text should stay live.
- Photos and textures: **PNG or JPG at 2x** (the agent converts them to WebP).
- Name each export the way the file should be named (kebab-case) and put it in `assets/images/<group>/`: `brand/`, `icons/`, `graphics/`, `photos/`.
- If an illustration is clipped by its frame in the design, export the **frame** (so the crop comes with it), not the group inside it.

**Notes**
- Copy `templates/handoff.md` to `figma/handoff.md` and fill it in: fonts and their settings, colours, links, hover states, anything interactive. Five minutes here saves several rounds of fixes.
- Useful shortcut, where your Figma offers it: select a text layer → right-click → **Copy/Paste as → Copy as code → CSS**, and paste it into the handoff under that text style. It gives the exact size, line height, letter-spacing and font settings.

## 7. Handing off

Put the exports in place, then tell the agent:

> Build the home page from `figma/refs/home-desktop.png` (design width 1920). Assets are in `assets/images/`. Notes in `figma/handoff.md`. Follow FIGMA-TO-CODE.md.

If a paid plan's connector is available, add the frame link too: the agent will use one metadata call for exact positions.

For a single section, `templates/section-brief.md` has a fill-in-the-blanks version.

## 8. Checklist before handing off

- [ ] Page (or section) frames exported as PNG at 1x into `figma/refs/`.
- [ ] Every logo, icon and illustration exported as SVG, photos at 2x, named in kebab-case.
- [ ] `figma/handoff.md` filled in: fonts (with any variable-font settings), colours, links, states.
- [ ] Section frames named `<camelCaseName>Section / desktop` (and `/ mobile`).
- [ ] Auto layout used everywhere except real overlays.
- [ ] Real copy, palette colours, site fonts.
- [ ] Hover/open states drawn or noted.

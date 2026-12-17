# Agent instructions

Read these before editing anything in this repository, in this order:

1. `SITE.md` — this site's brand values, structure quirks and lessons. It wins over everything below when they disagree.
2. `BUILD-RULES.md` — house style for every site. Do not invent a parallel structure, naming scheme or styling system.
3. `FIGMA-TO-CODE.md` — mandatory whenever the task involves a Figma link, a design export or a screenshot.
4. `figma/handoff.md` — the designer's notes for this site (fonts, colours, links, states), if it exists.

Non-negotiables (full detail in the files above):

- Static HTML / CSS / JS. No build step, no framework, no Tailwind, no Sass, no CSS-in-JS.
- Literal CSS values. No global custom properties, no design tokens, no `clamp()`.
- Breakpoints `1600 / 1440 / 1024 / 768 / 480 / 420 / 380`, `max-width`, each media query directly under the selector it scales.
- camelCase class names. One folder per component holding its `.html`, `.css` and `.js`.
- Numbers come from the design (measured with `tools/probe.mjs`, or the Figma connector when calls are available), never guessed from the look of a screenshot.
- The Figma connector is rate-limited on the free plan. Follow Path A in `FIGMA-TO-CODE.md` unless told calls are available, and stop calling on the first rate-limit error.
- Use the designer's exported assets. Never ship images cut from a reference screenshot without saying so.
- A build is not done until `tools/compare.mjs` and `tools/shoot.mjs` have been run **and you have opened the images they write**.
- Do not commit unless asked.

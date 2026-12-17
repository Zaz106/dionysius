#!/usr/bin/env node
/*
 * compare.mjs — check a built page against the design, section by section.
 *
 *   node compare.mjs --page ../index.html --ref ../figma/refs/home-desktop.png --design-width 1920
 *   node compare.mjs --page http://localhost:3000/ --ref ../figma/refs/hero-desktop.png --selector .heroSection
 *
 * Options:
 *   --page          file path or URL of the built page (file paths open as file://)
 *   --ref           the design exported from Figma: a whole page frame or one section.
 *                   Any export scale works (0.5x, 1x, 2x): it is scaled to --design-width.
 *   --design-width  width of the Figma frame in px (default: the ref's own width)
 *   --selector      section(s) to check, comma separated
 *                   (default "body > header, main > section, body > footer")
 *   --search        px to search up/down when lining a section up with the ref (default 120)
 *   --tolerance     max % of pixels allowed to differ per section (default 5)
 *   --out           output folder (default ../figma/diff)
 *   --threshold     per-pixel colour tolerance 0–1 for pixelmatch (default 0.12)
 *
 * Per section it reports:
 *   start   how far the section starts from where it does in the design (drift carried down the page)
 *   height  how much taller (+) or shorter (−) the section is than in the design
 *   diff    % of pixels that differ once the section is lined up with the design
 * and writes <section>-side.png (design | build | diff, red = differs) plus report.md.
 * Open the side image of every section that isn't PASS: the diff column shows where it drifts.
 *
 * Exit code 1 when any section is out of tolerance (height ±4px or diff ≥ tolerance)
 * or the page had load errors (missing files, JS errors).
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { join as joinPath } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { parseArgs, launch, toUrl, openPage, readPng, writePng, crop, toDesignScale, join, rowProfile } from "./lib.mjs";

const args = parseArgs();
if (!args.page || !args.ref) {
  console.error("Usage: node compare.mjs --page <file|url> --ref <design.png> [--design-width 1920] [--selector .heroSection]");
  process.exit(2);
}

const outDir = args.out || "../figma/diff";
const search = parseInt(args.search || "120", 10);
const tolerance = parseFloat(args.tolerance || "5");
const threshold = parseFloat(args.threshold || "0.12");
const selector = args.selector || "body > header, main > section, body > footer";

const rawRef = readPng(args.ref);
const designWidth = parseInt(args["design-width"] || String(rawRef.width), 10);
const { img: ref, scale } = toDesignScale(rawRef, designWidth);

const browser = await launch();
const { page, problems } = await openPage(browser, toUrl(args.page), designWidth);
const sections = await page.$$eval(selector, (els) =>
  els.map((el, i) => {
    const r = el.getBoundingClientRect();
    const cls = (typeof el.className === "string" && el.className.split(/\s+/)[0]) || el.id || el.tagName.toLowerCase();
    return { name: `${String(i + 1).padStart(2, "0")}-${cls}`, y: Math.round(r.top + window.scrollY), h: Math.round(r.height) };
  })
);
const shot = PNG.sync.read(await page.screenshot({ fullPage: true, animations: "disabled" }));
await browser.close();

if (!sections.length) {
  console.error(`No elements match: ${selector}`);
  process.exit(2);
}

mkdirSync(outDir, { recursive: true });
writePng(joinPath(outDir, "page-build.png"), shot);

// A ref of one section (not the whole page) is matched from its top.
const singleSection = sections.length === 1 && ref.height < shot.height * 0.8;
const refProfile = rowProfile(ref);

// Slide the build section's row profile over the ref to find where it sits.
function locate(buildCrop, expectedY) {
  const bp = rowProfile(buildCrop);
  let best = Math.max(0, expectedY);
  let bestErr = Infinity;
  for (let d = -search; d <= search; d++) {
    const y0 = expectedY + d;
    if (y0 < 0 || y0 + bp.length > refProfile.length) continue;
    let err = 0;
    for (let i = 0; i < bp.length; i += 2) err += Math.abs(bp[i] - refProfile[y0 + i]);
    err += Math.abs(d) * 0.01 * bp.length; // prefer small shifts where the profile is flat
    if (err < bestErr) {
      bestErr = err;
      best = y0;
    }
  }
  return best;
}

const rows = [];
let drift = 0;
for (const s of sections) {
  const b = crop(shot, 0, s.y, designWidth, s.h);
  const refY = singleSection ? 0 : locate(b, s.y + drift);
  rows.push({ ...s, b, refY, startDelta: s.y - refY });
  drift = refY - s.y;
}
for (let i = 0; i < rows.length; i++) {
  if (singleSection) rows[i].heightDelta = rows[i].h - ref.height;
  else if (i < rows.length - 1) rows[i].heightDelta = rows[i + 1].startDelta - rows[i].startDelta;
  else rows[i].heightDelta = shot.height - ref.height - rows[i].startDelta;
}

const sign = (v) => (v > 0 ? `+${v}` : `${v}`);
const lines = [
  `# Visual check — ${args.page} @ ${designWidth}px`,
  "",
  `Reference: ${args.ref} (${rawRef.width}×${rawRef.height}, scaled ×${scale.toFixed(3)} to ${designWidth}px wide)`,
  `Page height: build ${shot.height}px, design ${ref.height}px (${sign(shot.height - ref.height)}px)`,
  "",
  "| Section | Start | Height | Diff | Result |",
  "|---|---|---|---|---|",
];

let failed = false;
for (const r of rows) {
  const h = Math.min(r.b.height, ref.height - r.refY);
  if (h <= 0) {
    lines.push(`| ${r.name} | — | — | — | MISSING IN DESIGN |`);
    failed = true;
    continue;
  }
  const a = crop(ref, 0, r.refY, designWidth, h);
  const bb = crop(r.b, 0, 0, designWidth, h);
  const diff = new PNG({ width: designWidth, height: h });
  const n = pixelmatch(a.data, bb.data, diff.data, designWidth, h, { threshold, includeAA: false, alpha: 0.25 });
  const pct = (n / (designWidth * h)) * 100;
  const ok = Math.abs(r.heightDelta) <= 4 && pct < tolerance;
  if (!ok) failed = true;
  writePng(joinPath(outDir, `${r.name}-side.png`), join([a, bb, diff]));
  lines.push(`| ${r.name} | ${sign(r.startDelta)}px | ${sign(r.heightDelta)}px | ${pct.toFixed(2)}% | ${ok ? "PASS" : "CHECK"} |`);
}

lines.push("");
if (problems.length) {
  failed = true;
  lines.push("## Load problems", "", ...problems.map((p) => `- ${p}`), "");
}
lines.push(`Images: ${outDir}/<section>-side.png (design | build | diff).`);

writeFileSync(joinPath(outDir, "report.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(failed ? 1 : 0);

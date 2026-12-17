#!/usr/bin/env node
/*
 * shoot.mjs — screenshot a page at several widths and flag layout problems.
 *
 *   node shoot.mjs --page ../index.html
 *   node shoot.mjs --page ../index.html --widths 1920,1440,1280,1024,768,390 --out ../figma/shots
 *
 * Options:
 *   --page    file path or URL (file paths open as file://, no server needed)
 *   --widths  comma separated viewport widths (default 1920,1440,1280,1024,768,480,390)
 *   --out     output folder (default ../figma/shots)
 *   --full    also save one full-height PNG per width (default true; --full false for viewport only)
 *
 * Writes <width>.png per width (full page) and checks.md listing, per width:
 *   - horizontal overflow (page wider than the viewport) and the elements that cause it
 *   - images that failed to load or have no width/height attributes
 *   - text that overflows its box (cut off or spilling out)
 *   - headings with a one-word last line (orphans) — fix with a tweak or &nbsp;
 *   - tap targets smaller than 40×40px at 480 and below
 *   - files that failed to load and JS errors
 * Look at every screenshot as well: the checks catch the mechanical problems,
 * not whether it looks right.
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, launch, toUrl, openPage } from "./lib.mjs";

const args = parseArgs();
if (!args.page) {
  console.error("Usage: node shoot.mjs --page <file|url> [--widths 1920,1440,1024,768,390] [--out ../figma/shots]");
  process.exit(2);
}
const widths = String(args.widths || "1920,1440,1280,1024,768,480,390")
  .split(",")
  .map((w) => parseInt(w, 10))
  .filter(Boolean);
const outDir = args.out || "../figma/shots";
mkdirSync(outDir, { recursive: true });

const browser = await launch();
const report = [`# Layout checks — ${args.page}`, ""];
let issues = 0;

for (const width of widths) {
  const { page, problems } = await openPage(browser, toUrl(args.page), width, { height: 900 });

  const found = await page.evaluate((w) => {
    const out = [];
    const label = (el) => {
      const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "";
      return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${cls}`;
    };
    const visible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    // Something inside a scroll container is allowed to be wider than the page.
    const inScroller = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return p !== document.body && p !== document.documentElement;
      }
      return false;
    };

    const docW = document.documentElement.scrollWidth;
    if (docW > w + 1) {
      out.push(`Horizontal overflow: page is ${docW}px wide in a ${w}px window.`);
      const culprits = [];
      document.querySelectorAll("body *").forEach((el) => {
        if (!visible(el) || inScroller(el)) return;
        const r = el.getBoundingClientRect();
        if (r.right > w + 1 || r.left < -1) culprits.push(`${label(el)} (${Math.round(r.left)}→${Math.round(r.right)}px)`);
      });
      culprits.slice(0, 8).forEach((c) => out.push(`  - ${c}`));
    }

    document.querySelectorAll("img").forEach((img) => {
      if (!img.complete || img.naturalWidth === 0) out.push(`Image failed to load: ${img.getAttribute("src")}`);
      if (!img.getAttribute("width") || !img.getAttribute("height")) out.push(`Image missing width/height: ${img.getAttribute("src")}`);
    });

    document.querySelectorAll("h1,h2,h3,h4,p,a,button,li,span,blockquote").forEach((el) => {
      if (!visible(el) || inScroller(el)) return;
      if (el.clientWidth > 2 && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== "inline") {
        out.push(`Text overflows its box: ${label(el)} — "${el.textContent.trim().slice(0, 40)}"`);
      }
    });

    // Orphans: last line of a heading holding a single short word.
    document.querySelectorAll("h1,h2,h3,.statementText").forEach((el) => {
      if (!visible(el)) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
      if (rects.length < 2) return;
      const lastTop = Math.max(...rects.map((r) => Math.round(r.top)));
      const lastLine = rects.filter((r) => Math.round(r.top) === lastTop);
      const lastWidth = lastLine.reduce((s, r) => s + r.width, 0);
      const boxWidth = el.getBoundingClientRect().width;
      const words = el.textContent.trim().split(/\s+/);
      if (lastWidth < boxWidth * 0.18 && words.length > 3) {
        out.push(`Orphan word on the last line of ${label(el)}: "…${words.slice(-1)[0]}"`);
      }
    });

    if (w <= 480) {
      document.querySelectorAll("a, button").forEach((el) => {
        if (!visible(el) || inScroller(el)) return;
        const r = el.getBoundingClientRect();
        if (r.height < 40 && r.width < 40) out.push(`Small tap target (${Math.round(r.width)}×${Math.round(r.height)}): ${label(el)}`);
      });
    }
    return out;
  }, width);

  await page.screenshot({ path: join(outDir, `${width}.png`), fullPage: args.full !== "false", animations: "disabled" });
  await page.close();

  const all = [...found, ...problems];
  issues += all.length;
  report.push(`## ${width}px — ${all.length ? `${all.length} to check` : "no problems found"}`, "");
  all.forEach((line) => report.push(line.startsWith("  ") ? line : `- ${line}`));
  report.push(`Screenshot: ${outDir}/${width}.png`, "");
}

await browser.close();
writeFileSync(join(outDir, "checks.md"), report.join("\n") + "\n");
console.log(report.join("\n"));
process.exit(issues ? 1 : 0);

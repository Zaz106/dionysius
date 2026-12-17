/*
 * lib.mjs — shared helpers for the dev tools. Never loaded by the site.
 *
 * Browser: uses CHROME_PATH if set, else Playwright's own Chromium
 * (`npx playwright install chromium`), else an installed Chrome / Edge found
 * in the usual places. So the tools run with no extra download on most machines.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";

// ---------- args ----------

export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) out[key] = true;
      else out[key] = argv[++i];
    } else out._.push(a);
  }
  return out;
}

// ---------- browser ----------

const CHROME_GUESSES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export async function launch() {
  if (process.env.CHROME_PATH) return chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    return await chromium.launch();
  } catch (err) {
    const found = CHROME_GUESSES.find((p) => existsSync(p));
    if (found) return chromium.launch({ executablePath: found });
    throw new Error(
      "No browser found. Run `npx playwright install chromium` in tools/, or set CHROME_PATH to Chrome/Edge."
    );
  }
}

// A page path or URL. Plain paths open as file:// so a site with no
// includes can be checked without a server.
export function toUrl(target) {
  if (/^https?:|^file:/.test(target)) return target;
  return pathToFileURL(resolve(target)).href;
}

// Open a page at a width, wait for fonts, images and layout to settle.
export async function openPage(browser, url, width, { height = 1000, wait = 600 } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const problems = [];
  page.on("pageerror", (e) => problems.push(`JS error: ${e.message}`));
  page.on("requestfailed", (r) => problems.push(`Failed to load: ${r.url()}`));
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  // Lazy images only load when near the viewport: scroll through once.
  // Lazy images only load near the viewport, so force them all in and wait
  // until every image has decoded (a full-page shot otherwise shows blanks).
  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    imgs.forEach((img) => {
      if (img.loading === "lazy") img.loading = "eager";
    });
    await Promise.all(
      imgs.map((img) =>
        img.complete && img.naturalWidth
          ? null
          : new Promise((res) => {
              img.addEventListener("load", res, { once: true });
              img.addEventListener("error", res, { once: true });
              setTimeout(res, 8000);
            })
      )
    );
    await Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : null)));
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(wait);
  return { page, problems };
}

// ---------- PNG helpers ----------

export function readPng(path) {
  return PNG.sync.read(readFileSync(path));
}

export function writePng(path, png) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, PNG.sync.write(png));
}

export function crop(img, x, y, w, h) {
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  w = Math.max(1, Math.min(Math.round(w), img.width - x));
  h = Math.max(1, Math.min(Math.round(h), img.height - y));
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(img, out, x, y, w, h, 0, 0);
  return out;
}

// Area-average resample (good for downscaling, fine for mild upscaling).
export function resize(img, w, h) {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  if (w === img.width && h === img.height) return img;
  const out = new PNG({ width: w, height: h });
  const sx = img.width / w;
  const sy = img.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = y * sy;
    const y1 = Math.min(img.height, y0 + Math.max(sy, 1));
    for (let x = 0; x < w; x++) {
      const x0 = x * sx;
      const x1 = Math.min(img.width, x0 + Math.max(sx, 1));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const i = (yy * img.width + xx) * 4;
          r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; a += img.data[i + 3]; n++;
        }
      }
      const o = (y * w + x) * 4;
      out.data[o] = r / n; out.data[o + 1] = g / n; out.data[o + 2] = b / n; out.data[o + 3] = a / n;
    }
  }
  return out;
}

// Scale a reference image to the design width (it may be a 0.8x or 2x export).
export function toDesignScale(img, designWidth) {
  if (!designWidth || img.width === designWidth) return { img, scale: 1 };
  const scale = designWidth / img.width;
  return { img: resize(img, designWidth, img.height * scale), scale };
}

// Stack images vertically or side by side on a magenta background.
export function join(images, { direction = "row", gap = 12 } = {}) {
  const row = direction === "row";
  const w = row ? images.reduce((s, i) => s + i.width, 0) + gap * (images.length - 1) : Math.max(...images.map((i) => i.width));
  const h = row ? Math.max(...images.map((i) => i.height)) : images.reduce((s, i) => s + i.height, 0) + gap * (images.length - 1);
  const out = new PNG({ width: w, height: h });
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 255; out.data[i + 3] = 255;
  }
  let at = 0;
  for (const img of images) {
    PNG.bitblt(img, out, 0, 0, img.width, img.height, row ? at : 0, row ? 0 : at);
    at += (row ? img.width : img.height) + gap;
  }
  return out;
}

export function hex(img, x, y) {
  const i = (Math.round(y) * img.width + Math.round(x)) * 4;
  const c = [img.data[i], img.data[i + 1], img.data[i + 2]];
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// Mean brightness per row: a cheap fingerprint used to line up a section
// in the reference with the same section in the build.
export function rowProfile(img, x0 = 0, x1 = img.width) {
  const prof = new Float64Array(img.height);
  for (let y = 0; y < img.height; y++) {
    let s = 0;
    for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4;
      s += img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11;
    }
    prof[y] = s / (x1 - x0);
  }
  return prof;
}

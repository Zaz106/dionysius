#!/usr/bin/env node
/*
 * probe.mjs — measure a design export when the Figma connector isn't available.
 *
 * Every coordinate is in design px (the ref is scaled to --design-width first),
 * so the numbers can go straight into the values file / CSS.
 *
 *   node probe.mjs --ref ../figma/refs/home-desktop.png --design-width 1920 --pick 10,50 960,300
 *   node probe.mjs --ref ... --bounds 0,1745,1920,930          content box inside a region
 *   node probe.mjs --ref ... --rows 150,1900,900,400           text lines / bands inside a region
 *   node probe.mjs --ref ... --cols 0,9100,1920,40             columns of content inside a region
 *   node probe.mjs --ref ... --gradient 0,90,0,1745 --steps 12 colour stops along a line
 *   node probe.mjs --ref ... --crop 0,1745,1920,930 --out ../figma/refs/reality.png [--zoom 2]
 *
 * --pick x,y …          colour at each point
 * --bounds x,y,w,h      tightest box around anything that differs from the region's background
 * --rows x,y,w,h        vertical runs of content: each text line or block with top, bottom, height
 *                       (line pitch = distance between tops; cap/x height from heights)
 * --cols x,y,w,h        the same, horizontally: left/right edges of columns, buttons, labels
 * --gradient x1,y1,x2,y2 [--steps n]  n evenly spaced colour samples along a line (default 10)
 * --crop x,y,w,h        save that region (optionally --zoom it) to --out to look at closely
 * --bg #040404          background colour for --bounds/--rows/--cols (default: the region's corner)
 * --tol 18              how different (0–255) a pixel must be from the background to count
 */

import { parseArgs, readPng, writePng, crop, resize, toDesignScale, hex } from "./lib.mjs";

const args = parseArgs();
if (!args.ref) {
  console.error("Usage: node probe.mjs --ref <design.png> [--design-width 1920] --pick x,y | --bounds x,y,w,h | --rows … | --cols … | --gradient … | --crop …");
  process.exit(2);
}
const raw = readPng(args.ref);
const designWidth = parseInt(args["design-width"] || String(raw.width), 10);
const { img, scale } = toDesignScale(raw, designWidth);
const tol = parseInt(args.tol || "18", 10);
const nums = (s) => String(s).split(",").map(Number);
console.log(`ref ${raw.width}×${raw.height} → design ${img.width}×${img.height} (×${scale.toFixed(3)})`);

const px = (x, y) => {
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
};
const parseHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const differs = (c, bg) => Math.max(Math.abs(c[0] - bg[0]), Math.abs(c[1] - bg[1]), Math.abs(c[2] - bg[2])) > tol;

function region(spec) {
  let [x, y, w, h] = nums(spec);
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  w = Math.min(Math.round(w), img.width - x);
  h = Math.min(Math.round(h), img.height - y);
  const bg = args.bg ? parseHex(args.bg) : px(x, y);
  return { x, y, w, h, bg };
}

function runs(flags, min = 1) {
  const out = [];
  let start = -1;
  flags.forEach((on, i) => {
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      if (i - start >= min) out.push([start, i - 1]);
      start = -1;
    }
  });
  if (start >= 0) out.push([start, flags.length - 1]);
  return out;
}

if (args.pick) {
  const points = [args.pick, ...args._.filter((p) => /^\d+(\.\d+)?,\d+(\.\d+)?$/.test(p))];
  for (const p of points) {
    const [x, y] = nums(p);
    console.log(`${x},${y}  ${hex(img, x, y)}`);
  }
}

if (args.bounds) {
  const r = region(args.bounds);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++)
      if (differs(px(x, y), r.bg)) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
  if (x1 < 0) console.log("bounds: nothing but background");
  else console.log(`bounds: x ${x0}→${x1}  y ${y0}→${y1}  (w ${x1 - x0 + 1}, h ${y1 - y0 + 1})  bg ${"#" + r.bg.map((v) => v.toString(16).padStart(2, "0")).join("")}`);
}

if (args.rows) {
  const r = region(args.rows);
  const flags = [];
  for (let y = r.y; y < r.y + r.h; y++) {
    let on = false;
    for (let x = r.x; x < r.x + r.w && !on; x++) on = differs(px(x, y), r.bg);
    flags.push(on);
  }
  const found = runs(flags);
  console.log(`rows in ${args.rows}:`);
  found.forEach(([a, b], i) => {
    const pitch = i ? ` pitch ${a - found[i - 1][0]}` : "";
    console.log(`  y ${r.y + a}→${r.y + b}  h ${b - a + 1}${pitch}`);
  });
}

if (args.cols) {
  const r = region(args.cols);
  const flags = [];
  for (let x = r.x; x < r.x + r.w; x++) {
    let on = false;
    for (let y = r.y; y < r.y + r.h && !on; y++) on = differs(px(x, y), r.bg);
    flags.push(on);
  }
  // Merge gaps narrower than a word space so a label reads as one block.
  const merged = [];
  for (const [a, b] of runs(flags)) {
    const last = merged[merged.length - 1];
    if (last && a - last[1] <= 8) last[1] = b;
    else merged.push([a, b]);
  }
  console.log(`columns in ${args.cols}:`);
  merged.forEach(([a, b]) => console.log(`  x ${r.x + a}→${r.x + b}  w ${b - a + 1}`));
}

if (args.gradient) {
  const [x1, y1, x2, y2] = nums(args.gradient);
  const n = parseInt(args.steps || "10", 10);
  console.log(`gradient ${args.gradient}:`);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.round(x1 + (x2 - x1) * t);
    const y = Math.min(img.height - 1, Math.round(y1 + (y2 - y1) * t));
    console.log(`  ${(t * 100).toFixed(0).padStart(3)}%  (${x},${y})  ${hex(img, x, y)}`);
  }
}

if (args.crop) {
  const [x, y, w, h] = nums(args.crop);
  let out = crop(img, x, y, w, h);
  const zoom = parseFloat(args.zoom || "1");
  if (zoom !== 1) out = resize(out, out.width * zoom, out.height * zoom);
  const file = args.out || "../figma/probe.png";
  writePng(file, out);
  console.log(`saved ${file} (${out.width}×${out.height})`);
}

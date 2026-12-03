#!/usr/bin/env node
/**
 * Builds the downloadable logo files in public/brand/ from the SVG originals there, and packs them into
 * ait-lab-logos.zip for the /brand page.
 *
 *   node scripts/brand-assets.mjs
 *
 * Sources (edit these, then run the script): logo-full.svg, logo-full-white.svg, logo-mark.svg, logo-mark-white.svg.
 * logo-tile.svg (the yellow app tile) is written from src/app/icon.svg so the favicon and the download match.
 * Outputs: high-resolution transparent PNGs of each, a PNG of the tile, and the ZIP. Safe to run again.
 * logo-full-1200.png and logo-mark-512.png are older exports kept because old links redirect to them.
 */
import { copyFileSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRAND = path.join(ROOT, "public/brand");
const at = (f) => path.join(BRAND, f);

copyFileSync(path.join(ROOT, "src/app/icon.svg"), at("logo-tile.svg"));

/** Render an SVG to a PNG of the given width, keeping transparency. */
async function png(src, out, width) {
  const svg = readFileSync(at(src));
  await sharp(svg, { density: 1200 }).resize({ width }).png({ compressionLevel: 9 }).toFile(at(out));
  const { width: w, height: h } = await sharp(at(out)).metadata();
  console.log(`${out}  ${w} x ${h}`);
}

await png("logo-full.svg", "logo-full.png", 2400);
await png("logo-full-white.svg", "logo-full-white.png", 2400);
await png("logo-mark.svg", "logo-mark.png", 1024);
await png("logo-mark-white.svg", "logo-mark-white.png", 1024);
await png("logo-tile.svg", "logo-tile.png", 1024);

const files = [
  "logo-full.svg",
  "logo-full.png",
  "logo-full-white.svg",
  "logo-full-white.png",
  "logo-mark.svg",
  "logo-mark.png",
  "logo-mark-white.svg",
  "logo-mark-white.png",
  "logo-tile.svg",
  "logo-tile.png",
  "README.md",
];
rmSync(at("ait-lab-logos.zip"), { force: true });
// -X leaves out macOS file attributes, -j keeps the files at the top of the archive.
execFileSync("zip", ["-q", "-X", "-j", at("ait-lab-logos.zip"), ...files.map(at)]);
console.log("ait-lab-logos.zip");

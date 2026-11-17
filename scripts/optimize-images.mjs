#!/usr/bin/env node
// Usage: node scripts/optimize-images.mjs <oldPublicDir>
//
// Reads every image under <oldPublicDir>/images, keeps the ones the data, content
// or old hardcoded pages reference, and writes a WebP copy to ./public/images
// (same relative path, .webp extension, 1600px max long edge, quality 78, EXIF
// rotation applied). SVGs are copied as is. GIFs: first frame, unless the GIF is
// animated and referenced by data, in which case an animated WebP is written.
//
// Also writes src/data/image-manifest.json (public path -> { width, height }).
// Old .png/.jpg URLs are redirected to the .webp files by a pattern in next.config.ts.
//
// Idempotent: outputs that are newer than their source are not re-encoded.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "public", "images");
const MANIFEST = path.join(ROOT, "src", "data", "image-manifest.json");

const MAX_EDGE = 1600;
const QUALITY = 78;
const RASTER = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);

// Replaced by the new logo.
const SKIP_LOGOS = [
  /^ait_blue_logo\./,
  /^logo_nav_white\./,
  /^New_WHBG_AIT_Logo\./,
  /^ait_favicon\./,
];

// Referenced by the old site's hardcoded pages, or by generated markup
// (the TRBAM 2026 gallery is built from 01..09 in the old news page).
const KEEP_EXPLICIT = [
  /^books\//,
  /^das\.jpg$/,
  /^das_fea1\.png$/,
  /^spon\.png$/,
  /^placeholder\.png$/,
  /^team\/default\./,
  /^courses\/default\./,
  /^news\/trbam2026\//,
];

const oldPublic = process.argv[2];
if (!oldPublic) {
  console.error("Usage: node scripts/optimize-images.mjs <oldPublicDir>");
  process.exit(1);
}
const srcRoot = path.join(path.resolve(oldPublic), "images");
if (!fs.existsSync(srcRoot)) {
  console.error(`No images directory at ${srcRoot}`);
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// Text that may reference images.
function referenceText() {
  const chunks = [];
  const dataDir = path.join(ROOT, "src", "data");
  for (const f of fs.readdirSync(dataDir)) {
    if (!f.endsWith(".json") || f.startsWith("image-")) continue;
    chunks.push(fs.readFileSync(path.join(dataDir, f), "utf8"));
  }
  for (const f of walk(path.join(ROOT, "src", "content"))) {
    chunks.push(fs.readFileSync(f, "utf8"));
  }
  return chunks.join("\n");
}

const refText = referenceText();

function isReferenced(rel, ext) {
  if (KEEP_EXPLICIT.some((re) => re.test(rel))) return true;
  const stem = path.basename(rel, path.extname(rel));
  // A filename counts only when it is delimited: "name.ext" or /name.ext followed by a quote, paren or space.
  for (const name of new Set([`${stem}${ext}`, `${stem}.webp`])) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(^|["'/(])${escaped}(["')\\s]|$)`, "m").test(refText)) return true;
  }
  return false;
}

// Start from the existing manifest so a run over a folder of new images keeps every older entry.
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
const stats = { before: 0, after: 0, kept: 0, skippedLogo: 0, skippedUnref: [], svg: 0, errors: [] };
const seenOut = new Map();

for (const file of walk(srcRoot).sort()) {
  const rel = path.relative(srcRoot, file).split(path.sep).join("/");
  const ext = path.extname(rel);
  const lower = ext.toLowerCase();
  const base = path.basename(rel);

  if (SKIP_LOGOS.some((re) => re.test(base)) && !rel.includes("/")) {
    stats.skippedLogo++;
    continue;
  }
  const isSvg = lower === ".svg";
  if (!isSvg && !RASTER.has(lower)) continue;
  if (!isSvg && !isReferenced(rel, ext)) {
    stats.skippedUnref.push(rel);
    continue;
  }

  const outRel = isSvg ? rel : rel.slice(0, rel.length - ext.length) + ".webp";
  if (seenOut.has(outRel)) {
    stats.errors.push(`Output collision: ${rel} and ${seenOut.get(outRel)} -> ${outRel}`);
    continue;
  }
  seenOut.set(outRel, rel);
  const outFile = path.join(OUT_DIR, outRel);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  stats.before += fs.statSync(file).size;

  try {
    if (isSvg) {
      fs.copyFileSync(file, outFile);
      stats.svg++;
    } else {
      const upToDate =
        fs.existsSync(outFile) && fs.statSync(outFile).mtimeMs >= fs.statSync(file).mtimeMs;
      if (!upToDate) {
        let animated = false;
        if (lower === ".gif") {
          const meta = await sharp(file, { animated: true }).metadata();
          animated = (meta.pages ?? 1) > 1 && refText.includes(path.basename(rel));
        }
        const pipeline = sharp(file, lower === ".gif" ? { animated } : {})
          .rotate()
          .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
          .webp({ quality: QUALITY });
        await pipeline.toFile(outFile);
      }
    }
    const meta = await sharp(outFile).metadata();
    const height = meta.pageHeight ?? meta.height;
    manifest[`/images/${outRel}`] = { width: meta.width, height };
    stats.after += fs.statSync(outFile).size;
    stats.kept++;
  } catch (e) {
    stats.errors.push(`${rel}: ${e.message}`);
  }
}

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(MANIFEST, JSON.stringify(sorted(manifest), null, 2) + "\n");

const mb = (n) => (n / 1e6).toFixed(1) + " MB";
console.log(`Kept ${stats.kept} images (${stats.svg} svg), skipped ${stats.skippedLogo} old logos and ${stats.skippedUnref.length} unreferenced`);
console.log(`Source size of kept images: ${mb(stats.before)}`);
console.log(`Output size: ${mb(stats.after)}`);
if (stats.skippedUnref.length) console.log("Unreferenced:\n  " + stats.skippedUnref.join("\n  "));
if (stats.errors.length) {
  console.error("Errors:\n  " + stats.errors.join("\n  "));
  process.exitCode = 1;
}

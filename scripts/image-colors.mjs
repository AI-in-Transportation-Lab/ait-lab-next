#!/usr/bin/env node
// Usage: node scripts/image-colors.mjs
//
// Adds `color` (hex, the image's dominant average colour) to every entry of src/data/image-manifest.json,
// read from the files in public/images. Idempotent: entries that already have a colour are skipped
// (pass --force to recompute). Existing width and height are kept. Entries with no file are left alone.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = path.join(ROOT, "src", "data", "image-manifest.json");
const force = process.argv.includes("--force");
const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));

const hex = (n) => n.toString(16).padStart(2, "0");
let done = 0;
let skipped = 0;
for (const [key, entry] of Object.entries(manifest)) {
  if (entry.color && !force) continue;
  const file = path.join(ROOT, "public", key);
  if (!fs.existsSync(file)) {
    skipped++;
    continue;
  }
  try {
    // Flatten transparency onto the page-neutral grey, shrink to 32px, then take the mean of the pixels.
    const { data } = await sharp(file, { animated: false })
      .flatten({ background: "#808080" })
      .resize(32, 32, { fit: "inside" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let r = 0, g = 0, b = 0;
    const px = data.length / 3;
    for (let i = 0; i < data.length; i += 3) {
      r += data[i]; g += data[i + 1]; b += data[i + 2];
    }
    entry.color = `#${hex(Math.round(r / px))}${hex(Math.round(g / px))}${hex(Math.round(b / px))}`;
    done++;
  } catch (e) {
    console.warn(`skip ${key}: ${e.message}`);
    skipped++;
  }
}
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`colours added: ${done}, skipped: ${skipped}, total: ${Object.keys(manifest).length}`);

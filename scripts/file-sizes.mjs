// Records the size of every downloadable file in public/ (PDFs, Word and PowerPoint files, and the logo files in
// public/brand) in
// src/data/public-file-sizes.json, so pages can show "PDF, 2.1 MB" without reading public/ on the server.
// Reading public/ at runtime made Vercel bundle the whole folder (200+ MB) into every function.
// Runs before every build (npm "prebuild"); safe to run by hand after adding a file.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "public");
const skip = new Set(["images", "models"]);
const sizes = {};

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (!skip.has(rel)) walk(full);
    } else if (/\.(pdf|docx?|pptx?|xlsx?|zip)$/i.test(entry.name) || (rel.startsWith("brand/") && /\.(svg|png)$/i.test(entry.name))) {
      sizes[`/${rel}`] = statSync(full).size;
    }
  }
}

walk(root);
const sorted = Object.fromEntries(Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(path.join(process.cwd(), "src/data/public-file-sizes.json"), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`file-sizes: recorded ${Object.keys(sorted).length} files`);

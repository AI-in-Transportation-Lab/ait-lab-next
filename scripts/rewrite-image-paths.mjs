#!/usr/bin/env node
// One-off, idempotent: point image references in src/data/*.json and src/content/** at the
// optimized .webp files. JSON image fields that held a bare filename become full public paths.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "src", "data");
const toWebp = (p) => p.replace(/\.(png|jpe?g|gif)$/i, ".webp");

const jsonDirs = {
  "projects.json": "/images/projects/",
  "lab_tools.json": "/images/lab_tools/",
  "team.json": "/images/team/",
  "fellow.json": "/images/team/",
  "courses.json": "/images/courses/",
  "theses.json": "",
};
for (const [file, prefix] of Object.entries(jsonDirs)) {
  const p = path.join(DATA, file);
  const rows = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const row of rows) {
    if (typeof row.image !== "string" || row.image === "") continue;
    const bare = row.image.startsWith("/") ? row.image : prefix + row.image;
    row.image = toWebp(bare);
  }
  fs.writeFileSync(p, JSON.stringify(rows, null, 2) + "\n");
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
}
for (const f of walk(path.join(ROOT, "src", "content"))) {
  if (!/\.(md|mdx)$/.test(f)) continue;
  let s = fs.readFileSync(f, "utf8");
  s = s.replace(/(\.\.\/images\/|\/images\/)([^\s)"'\]]+?)\.(png|jpe?g|gif)\b/gi, (_, _p, name) => `/images/${name}.webp`);
  fs.writeFileSync(f, s);
}

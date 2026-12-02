#!/usr/bin/env node
// One-off, idempotent fixes for plainly wrong values in src/data/*.json.
// Everything else (slugs, dates, budgets, kinds) is derived in src/lib/data/*.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "data");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const write = (f, d) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(d, null, 2) + "\n");

const log = [];
const projects = read("projects.json");
const SPONSOR_FIX = {
  "AAA Foundation for Traffic Safety (AAAFTS)": "AAA Foundation for Traffic Safety",
  "National Academies of Sciences, Engineering, and Medicine": "National Academies",
};
for (const p of projects) {
  if (p.status !== p.status.toLowerCase()) { log.push(`status ${p.status} -> lowercase: ${p.title}`); p.status = p.status.toLowerCase(); }
  if (SPONSOR_FIX[p.sponsor]) { log.push(`sponsor "${p.sponsor}" -> "${SPONSOR_FIX[p.sponsor]}"`); p.sponsor = SPONSOR_FIX[p.sponsor]; }
  if (p.PI_role === "CO-PI") { log.push(`PI_role CO-PI -> Co-PI: ${p.title}`); p.PI_role = "Co-PI"; }
}
write("projects.json", projects);

const theses = read("theses.json");
for (const t of theses) {
  if (t.author === "Mahumda Sultana Mimi") { t.author = "Mahmuda Sultana Mimi"; log.push("thesis author typo Mahumda -> Mahmuda"); }
}
write("theses.json", theses);
console.log(log.join("\n") || "nothing to fix");

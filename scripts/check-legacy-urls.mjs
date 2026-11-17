#!/usr/bin/env node
/**
 * Checks that old links still work: node scripts/check-legacy-urls.mjs http://localhost:3300
 *
 *  1. every page of the previous Next.js site returns 200
 *  2. old React-site routes redirect to the right new page (with trailing slash and /index.html variants)
 *  3. every file the old sites served from public/ ends in a 200 (scripts/legacy-public-files.json)
 *  4. old query params still load and, in a browser, are rewritten to the new filter params
 *     (needs the `playwright` package, or PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs; skipped otherwise)
 *
 * Exits 1 on any failure.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const base = (process.argv[2] ?? "http://localhost:3300").replace(/\/$/, "");
let failures = 0;
let passed = 0;
const fail = (msg) => {
  failures++;
  console.log(`FAIL ${msg}`);
};
const ok = () => passed++;

async function get(path) {
  const res = await fetch(base + path, { redirect: "follow" });
  await res.arrayBuffer();
  return { status: res.status, url: new URL(res.url) };
}
const encode = (p) => "/" + p.split("/").map(encodeURIComponent).join("/");

/** Run `fn` over `items` a few at a time. */
async function pool(items, fn, size = 8) {
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

// 1. Previous Next.js site.
const stories = ["bia", "jepa", "kan", "mcp", "mech-interp", "mul-foundation", "pqc", "quantum-transport", "s4", "sdg-rad", "tdl", "tinyml"];
const pages = [
  "/", "/about", "/projects", "/publications", "/news", "/tools", "/team", "/trbam2026", "/courses", "/theses", "/story",
  ...stories.map((s) => `/story/survey-${s}`),
  "/news/2025-mahmuda-sultana-mimi-awarded-helene-m-overly-memorial-scholarship",
  "/news/2026-ait-lab-trbam-representation",
];
console.log(`Previous site pages (${pages.length})`);
await pool(pages, async (p) => {
  const r = await get(p);
  if (r.status === 200) ok();
  else fail(`${p} -> ${r.status}`);
});

// 2. The older React site.
const routes = [
  ["/projects-and-grants", "/projects"],
  ["/publication", "/publications"],
  ["/teams", "/team"],
  ["/talks", "/news"],
  ["/opening", "/about"],
  ["/blank_page", "/"],
];
const variants = routes.flatMap(([from, to]) => [[from, to], [`${from}/`, to], [`${from}/index.html`, to]]);
variants.push(["/index.html", "/"]);
console.log(`Older React routes (${variants.length})`);
await pool(variants, async ([from, to]) => {
  const r = await get(from);
  if (r.status === 200 && r.url.pathname === to) ok();
  else fail(`${from} -> ${r.status} ${r.url.pathname} (expected ${to})`);
});

// 3. Old public files.
const files = JSON.parse(readFileSync(new URL("./legacy-public-files.json", import.meta.url), "utf8"));
console.log(`Old public files (${files.length})`);
await pool(files, async (f) => {
  const r = await get(encode(f));
  if (r.status === 200) ok();
  else fail(`/${f} -> ${r.status} (${r.url.pathname})`);
});
// Files that exist must not be redirected away.
for (const f of ["images/team/anika-new.webp", "images/hero/hero-night.webp", "annual_report/2025.pdf", "theses/Thesis_V12_Javed.docx", "brand/logo-full.svg"]) {
  const res = await fetch(base + encode(f), { redirect: "manual" });
  await res.arrayBuffer();
  if (res.status === 200) ok();
  else fail(`/${f} should be served directly, got ${res.status}`);
}

// 4. Query params. Every URL must load; the browser pass checks the rewrite to the new params.
const queryCases = [
  // [path, expected params after the rewrite (null = must be absent)]
  ["/projects?search=speed", { q: "speed", search: null }],
  ["/projects?search=speed&status=Completed&role=key-researcher&sponsor=TxDOT&year=2020&page=2", { q: "speed", status: "completed", role: "key-researcher", sponsor: "txdot", year: null, page: null }],
  ["/projects?status=all&role=all&sponsor=all", { status: null, role: null, sponsor: null }],
  ["/tools?search=crash", { q: "crash", search: null }],
  ["/tools?search=", { search: null }],
  ["/tools?branch=route", { scale: "route", branch: null }],
  ["/tools?branch=Segment&page=2", { scale: "segment", branch: null, page: null }],
  ["/tools?branch=all", { scale: null, branch: null }],
  ["/tools?project=TxDOT%200-7144%20Project", { q: "TxDOT 0-7144 Project", project: null }],
  ["/news?search=award&category=Student%20Achievement&year=2025&tab=alerts&page=2&perPage=5", { q: "award", category: "other", search: null, year: null, tab: null, page: null, perPage: null }],
  ["/news?search=&category=", { search: null }],
  ["/news?category=New%20Paper%20Published", { category: "publication" }],
  ["/news?category=New%20Funding%20Alert", { category: "funding" }],
  ["/publications?search=speed&era=2021-2025&category=journal&sort=az&year=2023&journal=safety", { search: "speed", era: "2021-2025", category: "journal", sort: "az", year: "2023", journal: "safety" }],
  ["/publications?category=all&era=all&sort=newest", {}],
  ["/team?search=das&group=students", {}],
  ["/theses?search=speed&sort=newest&term=Fall&type=MS&year=2024&page=2", {}],
  ["/courses?search=traffic&level=graduate&term=Fall", {}],
  ["/story?search=kan&category=survey&sort=newest&year=2025&page=2", {}],
];
console.log(`Old query params (${queryCases.length}), status`);
await pool(queryCases, async ([p]) => {
  const r = await get(p);
  if (r.status === 200) ok();
  else fail(`${p} -> ${r.status}`);
});

let chromium;
try {
  const mod = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import("playwright");
  chromium = (mod.chromium ?? mod.default?.chromium);
} catch {
  /* optional */
}
if (!chromium) {
  console.log("Old query params, browser rewrite: SKIPPED (install playwright or set PLAYWRIGHT_MODULE)");
} else {
  console.log(`Old query params, browser rewrite (${queryCases.length})`);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, expect] of queryCases) {
    errors.length = 0;
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const sp = new URL(page.url()).searchParams;
    const bad = Object.entries(expect).filter(([k, v]) => (v === null ? sp.has(k) : sp.get(k) !== v));
    if (bad.length) fail(`${path} -> ${page.url().replace(base, "")} (wrong: ${bad.map(([k, v]) => `${k}=${v}`).join(", ")})`);
    else if (errors.length) fail(`${path} -> page error: ${errors[0]}`);
    else ok();
  }
  // The filters actually apply.
  const summary = async (path) => {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const text = await page.locator("body").innerText();
    return text.match(/\d+ of \d+ (projects|tools|news items)/)?.[0] ?? "(no filtered summary)";
  };
  for (const [path, re] of [
    ["/projects?search=speed", /^\d+ of \d+ projects$/],
    ["/projects?sponsor=TxDOT", /^\d+ of \d+ projects$/],
    ["/tools?branch=route", /^\d+ of \d+ tools$/],
    ["/news?category=New%20Paper%20Published", /^\d+ of \d+ news items$/],
  ]) {
    const s = await summary(path);
    if (re.test(s)) ok();
    else fail(`${path} did not filter (summary "${s}")`);
  }
  await browser.close();
}

console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);

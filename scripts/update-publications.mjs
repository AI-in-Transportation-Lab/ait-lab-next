#!/usr/bin/env node
/**
 * Builds src/data/publications.json from OpenAlex, plus the hand-kept items in publications-extra.json.
 *
 *   node scripts/update-publications.mjs           write the file and print what changed
 *   node scripts/update-publications.mjs --check   print the report only, write nothing
 *   node scripts/update-publications.mjs --force   write even when a safety check fails (after reading why)
 *
 * Sources
 * - OpenAlex works linked to Dr. Das's ORCID, plus works on the extra "Subasish Das" author profiles OpenAlex
 *   keeps at Texas State (new papers often land on a fresh profile before OpenAlex merges it into the main one).
 * - src/data/publications-extra.json: real lab items OpenAlex does not index (TRB papers, reports, some
 *   preprints). Their citation counts are fixed at the value recorded there.
 * - src/data/publications-exclude.json: OpenAlex ids or DOIs to leave out (misattributed or duplicate records).
 *
 * Set OPENALEX_API_KEY to use a free OpenAlex key (https://openalex.org/settings/api). Without one, requests share
 * a small daily budget with everyone on the same IP address, which is fine locally but not on a shared CI runner.
 *
 * The script refuses to write when the result looks broken (a request failed, an item has no title or link, more
 * than 5% fewer items or 15 papers gone at once, or total citations down by more than 3%), so a bad day at OpenAlex
 * never reaches the live site. .github/workflows/update-publications.yml runs it every week.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "src/data");
const OUT = path.join(DATA, "publications.json");
const ORCID = "0000-0002-1671-2753";
const NAME = "Subasish Das";
const INSTITUTION = "Texas State University";
const API = "https://api.openalex.org";
const KEY = process.env.OPENALEX_API_KEY;
const CHECK = process.argv.includes("--check");

const readJson = (f, fallback) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : fallback);

async function get(url) {
  const u = new URL(url);
  if (KEY) u.searchParams.set("api_key", KEY);
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(u, { headers: { "User-Agent": "ait-lab-site/1.0 (publications updater)" }, signal: AbortSignal.timeout(30000) });
      if (res.ok) return await res.json();
      last = new Error(`OpenAlex ${res.status}: ${(await res.text()).slice(0, 200)}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw last;
}

async function allWorks(filter) {
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const d = await get(`${API}/works?filter=${filter}&per-page=200&page=${page}`);
    out.push(...d.results);
    if (out.length >= d.meta.count || d.results.length === 0) break;
  }
  return out;
}

/** The main ORCID profile plus same-name Texas State profiles without an ORCID. */
async function fetchOpenAlex() {
  const byOrcid = await allWorks(`authorships.author.orcid:${ORCID}`);
  const authors = (await get(`${API}/authors?filter=display_name.search:${encodeURIComponent(NAME)}&per-page=100`)).results;
  const extraIds = authors
    .filter(
      (a) =>
        a.display_name === NAME &&
        !a.orcid &&
        (a.last_known_institutions ?? []).some((i) => i.display_name === INSTITUTION),
    )
    .map((a) => a.id.split("/").pop());
  const byProfile = [];
  // Filters are OR-ed with "|"; keep each request well under the URL limit.
  for (let i = 0; i < extraIds.length; i += 40) byProfile.push(...(await allWorks(`authorships.author.id:${extraIds.slice(i, i + 40).join("|")}`)));
  const seen = new Set();
  return [...byOrcid, ...byProfile].filter((w) => !seen.has(w.id) && seen.add(w.id));
}

/* ---------- normalizing ---------- */

const clean = (s) => (typeof s === "string" ? s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "");
/** Also folds "X [Project Summary]" and "X: Technical Report" into "X", so a report and its brief count once. */
const normTitle = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/(…|\.\.\.)$/, "")
    .replace(/\s*\[[^\]]*\]\s*$/, "")
    .replace(/:\s*(technical|summary|final) report$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const bareDoi = (d) => (d ? d.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "") : "");

/** "Transportation Research Board eBooks ebook platform" -> "Transportation Research Board". */
function venueName(source) {
  const n = clean(source?.display_name);
  return n
    .replace(/\s+eBooks( ebook platform)?$/i, "")
    .replace(/\s+ebook platform$/i, "")
    .replace(/(Annual Meeting)(Transportation Research Board)+$/, "$1");
}

const PREPRINT_SERVERS = /arxiv|ssrn|research square|preprints|techrxiv|medrxiv|biorxiv|osf/i;

const DROP_TYPES = new Set(["dataset", "software", "supplementary-materials", "erratum", "paratext", "peer-review", "retraction", "grant"]);

function kindOf(w) {
  const doi = bareDoi(w.doi);
  const source = w.primary_location?.source;
  if (source?.type === "repository" || w.type === "preprint") {
    // arXiv, SSRN and Research Square hold preprints; ROSA P, VTechWorks and the like hold agency reports.
    return PREPRINT_SERVERS.test(source?.display_name ?? "") || (w.type === "preprint" && !source) ? "preprint" : "report";
  }
  if (w.type === "report" || doi.startsWith("10.17226/")) return "report"; // National Academies Press: NCHRP, TCRP
  if (w.type === "book" || w.type === "book-chapter") return "book";
  // No \b after "Meeting": OpenAlex glues the publisher on ("…Annual MeetingTransportation Research Board").
  if (w.type === "conference-paper" || source?.type === "conference" || /\bAnnual Meeting/i.test(source?.display_name ?? ""))
    return "conference";
  if (source?.type === "journal" && ["article", "review", "letter", "editorial", "software-paper"].includes(w.type)) return "journal";
  return "other";
}

function fromOpenAlex(w) {
  const doi = bareDoi(w.doi) || undefined;
  const [y, m, d] = (w.publication_date ?? "").split("-").map(Number);
  const authorList = (w.authorships ?? []).map((a) => clean(a.author?.display_name || a.raw_author_name)).filter(Boolean);
  const landing = w.primary_location?.landing_page_url || w.best_oa_location?.landing_page_url;
  const source = w.primary_location?.source;
  return {
    id: w.id.split("/").pop(),
    title: clean(w.title),
    authors: authorList.join(", ") + (w.is_authors_truncated ? ", et al." : ""),
    venue: venueName(source),
    issn: source?.issn_l ?? undefined,
    year: w.publication_year ?? y ?? 0,
    month: m || undefined,
    day: d || undefined,
    type: kindOf(w),
    url: doi ? `https://doi.org/${doi}` : landing || w.id,
    doi,
    citations: w.cited_by_count ?? 0,
    oaUrl: oaLink(w),
    abstract: abstractStart(w.abstract_inverted_index),
    source: "openalex",
  };
}

/**
 * The first ~420 characters of the abstract, rebuilt from OpenAlex's word index, cut at a word. Only the start is
 * kept: it fills the drawn title page on /publications and keeps the bundled file small.
 */
function abstractStart(index, max = 420) {
  if (!index) return undefined;
  const words = [];
  for (const [word, positions] of Object.entries(index)) for (const i of positions) words[i] = word;
  let text = clean(words.filter(Boolean).join(" ")).replace(/^(abstract|summary)[:.\s]+/i, "");
  if (text.length < 80) return undefined;
  if (text.length > max) text = text.slice(0, max).replace(/\s+\S*$/, "") + "…";
  return text;
}

/** A link where anyone can read the paper for free: the open access PDF, else its open access page. */
function oaLink(w) {
  if (!w.open_access?.is_oa) return undefined;
  const loc = w.best_oa_location;
  return loc?.pdf_url || loc?.landing_page_url || w.open_access.oa_url || undefined;
}

/** Hand-kept items on arXiv, SSRN or ROSA P are free to read at their own link. */
const FREE_HOSTS = /^https?:\/\/([a-z]+\.)?(arxiv\.org|ssrn\.com|papers\.ssrn\.com|rosap\.ntl\.bts\.gov)\//i;

const TYPES = new Set(["journal", "conference", "report", "book", "preprint", "other"]);
const RANK = { journal: 5, conference: 4, report: 4, book: 4, other: 2, preprint: 1 };
const isBrief = (p) => /\]$/.test(p.title);
const better = (a, b) =>
  RANK[a.type] - RANK[b.type] ||
  Number(isBrief(b)) - Number(isBrief(a)) ||
  Number(!!a.doi) - Number(!!b.doi) ||
  (a.citations ?? 0) - (b.citations ?? 0);

/* ---------- main ---------- */

const extras = readJson(path.join(DATA, "publications-extra.json"), []);
const exclude = new Set(readJson(path.join(DATA, "publications-exclude.json"), []).map((s) => s.toLowerCase()));
const impact = readJson(path.join(DATA, "journal_impact_factors.json"), []);
const previous = readJson(OUT, { items: [] });

const works = await fetchOpenAlex();
let dropped = { type: 0, excluded: 0, chapters: 0, retracted: 0, duplicate: 0 };

let items = [];
for (const w of works) {
  if (w.is_retracted || w.is_paratext) {
    dropped.retracted++;
    continue;
  }
  if (DROP_TYPES.has(w.type)) {
    dropped.type++;
    continue;
  }
  if (exclude.has(w.id.split("/").pop().toLowerCase()) || exclude.has(bareDoi(w.doi))) {
    dropped.excluded++;
    continue;
  }
  items.push(fromOpenAlex(w));
}

// Chapters of a book that is itself in the list ("10.1201/9781003005599-3" under "10.1201/9781003005599").
const bookDois = new Set(items.filter((p) => p.doi && p.type === "book").map((p) => p.doi));
items = items.filter((p) => {
  const parent = p.doi?.replace(/-\d+$/, "");
  if (p.doi && parent !== p.doi && bookDois.has(parent)) return dropped.chapters++, false;
  return true;
});

for (const e of extras) items.push({ ...e, ...(FREE_HOSTS.test(e.url ?? "") && !e.oaUrl ? { oaUrl: e.url } : {}), source: "extra" });

// One record per title: the published version over a preprint, then the one with a DOI, then more citations.
const byTitle = new Map();
for (const p of items) {
  const k = normTitle(p.title);
  const cur = byTitle.get(k);
  if (!cur) byTitle.set(k, p);
  else {
    dropped.duplicate++;
    if (better(p, cur) > 0) byTitle.set(k, p);
  }
}
items = [...byTitle.values()];

// Impact factors: by ISSN when the table has one, else by journal name.
const normName = (s) => clean(s).toLowerCase().replace(/&/g, " and ").replace(/^the /, "").replace(/[^a-z0-9]+/g, " ").trim();
const byIssn = new Map(impact.filter((f) => f.issn).flatMap((f) => [].concat(f.issn).map((i) => [i, f])));
const byName = new Map(impact.flatMap((f) => [f.journal, ...(f.aliases ?? [])].map((n) => [normName(n), f])));
for (const p of items) {
  if (p.type !== "journal") continue;
  const f = (p.issn && byIssn.get(p.issn)) || byName.get(normName(p.venue));
  if (f) p.impactFactor = f.impact_factor;
}

items.sort(
  (a, b) =>
    b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || (b.day ?? 0) - (a.day ?? 0) || a.title.localeCompare(b.title),
);

/* ---------- report ---------- */

const count = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
const journals = items.filter((p) => p.type === "journal");
const missingIf = Object.entries(count(journals.filter((p) => p.impactFactor === undefined), (p) => p.venue)).sort((a, b) => b[1] - a[1]);
const prevKeys = new Set(previous.items.map((p) => normTitle(p.title)));
const nowKeys = new Set(items.map((p) => normTitle(p.title)));
const added = items.filter((p) => !prevKeys.has(normTitle(p.title)));
const removed = previous.items.filter((p) => !nowKeys.has(normTitle(p.title)));

console.log(`OpenAlex works fetched: ${works.length}`);
console.log(`Dropped: ${JSON.stringify(dropped)}`);
console.log(`Items: ${items.length} (${JSON.stringify(count(items, (p) => p.type))}), from extras: ${items.filter((p) => p.source === "extra").length}`);
console.log(`Journal articles with an impact factor: ${journals.length - journals.filter((p) => p.impactFactor === undefined).length} of ${journals.length}`);
console.log(`Total citations: ${items.reduce((n, p) => n + (p.citations ?? 0), 0)}`);
if (missingIf.length) console.log(`Journals with no impact factor in the table:\n${missingIf.map(([v, n]) => `  ${n}  ${v}`).join("\n")}`);

// For the weekly job: a Markdown list of journals without an impact factor, which it posts as a GitHub issue
// (and closes the issue when the list is empty). Written only when MISSING_IF_REPORT names a file.
if (process.env.MISSING_IF_REPORT) {
  const rows = new Map();
  for (const p of journals.filter((x) => x.impactFactor === undefined)) {
    const r = rows.get(p.venue) ?? { venue: p.venue, issn: p.issn, papers: [] };
    r.papers.push(p);
    rows.set(p.venue, r);
  }
  const list = [...rows.values()].sort((a, b) => b.papers.length - a.papers.length || a.venue.localeCompare(b.venue));
  const md = list.length
    ? [
        `${list.length} journals on the publications page have no impact factor, covering ${list.reduce((n, r) => n + r.papers.length, 0)} papers. Their cards show "No impact factor" until a value is added.`,
        "",
        "To fix one, add a row to `src/data/journal_impact_factors.json` with the journal name, a short name, its ISSN-L and the Journal Impact Factor from the journal's own website (Clarivate Journal Citation Reports), in the same shape as the existing rows:",
        "",
        "```json",
        '{ "journal": "Accident Analysis & Prevention", "abbr": "AAP", "issn": "0001-4575", "impact_factor": 5.7 }',
        "```",
        "",
        "If a journal has no impact factor at all, it can stay off the table. This list is rewritten by the weekly update job and the issue closes on its own once the list is empty.",
        "",
        "| Journal | ISSN-L | Papers | Latest paper |",
        "|---|---|---|---|",
        ...list.map((r) => {
          const latest = r.papers[0];
          return `| ${r.venue.replace(/\|/g, "/")} | ${r.issn ?? "unknown"} | ${r.papers.length} | [${latest.title.replace(/[[\]|]/g, " ").slice(0, 80)}](${latest.url}) (${latest.year}) |`;
        }),
        "",
      ].join("\n")
    : "";
  writeFileSync(process.env.MISSING_IF_REPORT, md);
}
if (previous.items.length) {
  console.log(`Added since last run: ${added.length}${added.length ? "\n" + added.slice(0, 40).map((p) => `  + ${p.year} ${p.title.slice(0, 100)}`).join("\n") : ""}`);
  console.log(`Removed since last run: ${removed.length}${removed.length ? "\n" + removed.map((p) => `  - ${p.year} ${p.title.slice(0, 100)}`).join("\n") : ""}`);
}

/* ---------- safety checks ---------- */

// Anything here means OpenAlex returned something odd. The file on disk stays as it is, the scheduled job fails
// and GitHub emails the repository owners, and the live site keeps showing the last good list.
const problems = [];
const FORCE = process.argv.includes("--force");
const bad = items.filter((p) => !p.title || !p.url || !/^https?:\/\//.test(p.url) || !TYPES.has(p.type));
if (bad.length) problems.push(`${bad.length} items have no title, no web link or an unknown type: ${bad.slice(0, 5).map((p) => p.id).join(", ")}`);
const ids = new Set();
for (const p of items) {
  if (ids.has(p.id)) problems.push(`Duplicate id ${p.id}`);
  ids.add(p.id);
}
if (previous.items.length) {
  if (items.length < previous.items.length * 0.95)
    problems.push(`${items.length} items is more than 5% fewer than the ${previous.items.length} on file.`);
  if (removed.length > 15) problems.push(`${removed.length} papers would disappear at once (more than 15).`);
  const total = (list) => list.filter((p) => p.source === "openalex").reduce((n, p) => n + (p.citations ?? 0), 0);
  const before = total(previous.items);
  const after = total(items);
  if (before && after < before * 0.97) problems.push(`Citations fell from ${before} to ${after}, more than 3%.`);
}
if (problems.length) {
  console.error(`\nRefusing to write${FORCE ? " (overridden by --force)" : ""}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  if (!FORCE) process.exit(1);
}

if (CHECK) process.exit(0);
// Nothing changed: leave the file (and its date) alone, so the weekly job makes no empty commit.
if (JSON.stringify(previous.items) === JSON.stringify(items)) {
  console.log("No changes since the last run.");
  process.exit(0);
}
writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: "OpenAlex", items }, null, 1) + "\n");
console.log(`Wrote ${path.relative(ROOT, OUT)}`);

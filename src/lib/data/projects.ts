import raw from "@/data/projects.json";
import { clean, img, MONTH_LABELS, monthNumber, slugify, uniqueSlugs, type Img } from "./util";

export type ProjectStatus = "ongoing" | "completed";
/** The lab's role. "Key Researcher" is a fourth value in the source data (40 projects). */
export type ProjectRole = "PI" | "Co-PI" | "Institutional PI" | "Key Researcher";
export type InvestigatorRole = "PI" | "Lead PI" | "Co-PI" | "Institutional PI" | "Key Researcher";

export interface ProjectDate {
  year: number;
  /** 1 to 12, or null when the source gives only a year. */
  month: number | null;
  /** "September 2026", or "2022" when there is no month. */
  label: string;
}

export interface Investigator {
  name: string;
  role?: InvestigatorRole;
  affiliation?: string;
}

export interface ProjectBudget {
  amount: number;
  /** "TXST Budget" or "Budget". */
  label: string;
  /** The sentence fragment the amount was read from. */
  raw: string;
}

export interface Project {
  /** URL-safe, unique. Derived from the project number, or from the title when there is none. */
  slug: string;
  /** Project number as written in the data ("0-7301", "NCHRP 17-133"), or null. */
  number: string | null;
  title: string;
  /** Verbatim from the data. May be empty (14 projects). */
  description: string;
  /** Canonical sponsor name. "Other" when the data names none. */
  sponsor: string;
  /** Slug of the canonical sponsor, for color mapping. */
  sponsorKey: string;
  /** The sponsor string exactly as in projects.json (may be empty). */
  sponsorRaw: string;
  /** True when the sponsor was read from the description rather than the sponsor field. */
  sponsorDerived: boolean;
  status: ProjectStatus;
  /** The lab's role, normalized. */
  PI_role: ProjectRole;
  /** The PI field verbatim. */
  PI: string;
  investigators: Investigator[];
  start_date: ProjectDate;
  end_date: ProjectDate;
  /** year * 100 + month (January when missing). Sort ascending or descending. */
  startValue: number;
  /** year * 100 + month (December when missing). */
  endValue: number;
  budget?: ProjectBudget;
  /** Primary external link, if any. */
  link?: string;
  /** All external links, deduplicated. */
  links: { label: string; url: string }[];
  /** Public path of the optimized image, if the data has one. */
  image?: string;
  imageSize?: { width: number; height: number };
  /** True when the image was made with generative AI (the page marks it). */
  imageIsGenerated: boolean;
  /** Who took the photo and where it is published, shown under the image. */
  imageCredit?: { by?: string; site: string; url: string };
  /** Plain description of the image for screen readers. Empty when the image is decorative. */
  imageAlt?: string;
  /** Plain-language summary in paragraphs, written from the sponsor's project statement and the reports. */
  summary: string[];
  /** The project's stated objectives or tasks. */
  objectives: string[];
  /** The sponsor's official record of the project (TRB, TxDOT, NSF, ...). */
  projectPage?: { label: string; url: string };
  /** Reports and other documents the project produced. */
  reports: { label: string; url: string; year?: number }[];
  /** DOIs of papers that came out of the project, matched to the publication list on the page. */
  paperDois: string[];
  /** Problems found in the source record that the loader did not change. */
  warnings: string[];
}

type RawProject = (typeof raw)[number] & {
  links?: { label: string; url: string }[];
  link?: string;
  /** Fixed URL slug, so a corrected title or number keeps the page's address. */
  slug?: string;
  summary?: string[];
  objectives?: string[];
  projectPage?: { label: string; url: string };
  reports?: { label: string; url: string; year?: number }[];
  papers?: string[];
  imageAi?: boolean;
  imageCredit?: { by?: string; site: string; url: string };
  imageAlt?: string;
};

/* ---------- sponsors ---------- */

const SPONSOR_NAMES: Record<string, string> = {
  "TxDOT": "TxDOT",
  "FHWA": "FHWA",
  // NCHRP is a program of the National Academies, so its projects count under them.
  "NCHRP": "National Academies",
  "SafeD UTC": "SafeD UTC",
  "FRA": "FRA",
  "USDOT": "USDOT",
  "MDOT": "MDOT",
  "LaDOTD": "LaDOTD",
  "ATLAS UTC": "ATLAS UTC",
  "Federal Motor Carrier Safety Administration (FMCSA)": "FMCSA",
  "FMCSA": "FMCSA",
  "USDOT (UTC CREATE)": "CREATE UTC",
  "REP, Texas State University": "Texas State University (REP)",
  "AAA Foundation for Traffic Safety (AAAFTS)": "AAA Foundation for Traffic Safety",
  "AAA Foundation for Traffic Safety": "AAA Foundation for Traffic Safety",
  "National Academies of Sciences, Engineering, and Medicine": "National Academies",
  "National Academies": "National Academies",
  "MnDOT": "MnDOT",
  "NSF": "NSF",
  "NJDOT": "NJDOT",
};

// Used only when the sponsor field is empty: "<Name> Project" in the description.
const DESCRIPTION_SPONSORS: [RegExp, string][] = [
  [/\bTxDOT Project\b/, "TxDOT"],
  [/\bFHWA Project\b/, "FHWA"],
  [/\bNCHRP Project\b/, "National Academies"],
  [/\bFRA Project\b/, "FRA"],
  [/\bUSDOT Project\b/, "USDOT"],
  [/\bNSF Project\b/, "NSF"],
];

function canonicalSponsor(rawSponsor: string, description: string) {
  const s = clean(rawSponsor);
  if (s) {
    const name = SPONSOR_NAMES[s] ?? s;
    return { name, derived: false };
  }
  for (const [re, name] of DESCRIPTION_SPONSORS) if (re.test(description)) return { name, derived: true };
  return { name: "Other", derived: false };
}

/* ---------- field parsers ---------- */

function normalizeStatus(s: string): ProjectStatus {
  return s.trim().toLowerCase() === "ongoing" ? "ongoing" : "completed";
}

function normalizeRole(s: string): ProjectRole {
  const k = s.trim().toLowerCase();
  if (k === "co-pi") return "Co-PI";
  if (k === "institutional pi") return "Institutional PI";
  if (k === "pi" || k === "principal") return "PI";
  return "Key Researcher";
}

function parseDate(d: { year: number; month?: string }): ProjectDate {
  const month = monthNumber(d.month);
  return {
    year: d.year,
    month,
    label: month ? `${MONTH_LABELS[month - 1]} ${d.year}` : String(d.year),
  };
}

function parseInvestigators(piField: string, role: ProjectRole): Investigator[] {
  const parts = piField.split(/,\s*(?=(?:Lead-PI|Co-PI|PI):)/);
  const out: Investigator[] = [];
  parts.forEach((part, i) => {
    const p = part.trim();
    if (!p || p === "Key Researcher") return; // placeholder, not a name
    const labelled = /^(Lead-PI|Co-PI|PI):\s*(.+)$/.exec(p);
    const nameAndAffil = labelled ? labelled[2] : p;
    const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(nameAndAffil);
    const name = (m ? m[1] : nameAndAffil).trim();
    const affiliation = m ? m[2].trim() : undefined;
    let investigatorRole: InvestigatorRole | undefined;
    if (labelled) investigatorRole = labelled[1] === "Lead-PI" ? "Lead PI" : (labelled[1] as InvestigatorRole);
    else if (i === 0) investigatorRole = role;
    out.push({ name, ...(investigatorRole ? { role: investigatorRole } : {}), ...(affiliation ? { affiliation } : {}) });
  });
  return out;
}

function parseBudget(description: string): ProjectBudget | undefined {
  const m = /(?:\b([A-Z][A-Za-z]+)\s+)?[Bb]udget(?:\s+of|:)\s*\$([\d,]+(?:\.\d+)?)/.exec(description);
  if (!m) return undefined;
  const amount = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(amount)) return undefined;
  return {
    amount,
    label: m[1] ? `${m[1]} Budget` : "Budget",
    raw: m[0].trim(),
  };
}

/* ---------- build ---------- */

function build(): Project[] {
  const rows = raw as RawProject[];

  // Slugs. Numbered projects use the number; a repeated number or a missing number
  // falls back to the title, then to a counter. Order of the source file decides who gets the plain slug.
  const numberCounts = new Map<string, number>();
  for (const r of rows) {
    const k = slugify(clean(r.number));
    if (k) numberCounts.set(k, (numberCounts.get(k) ?? 0) + 1);
  }
  const baseSlugs = rows.map((r) => {
    if (r.slug) return r.slug;
    const num = slugify(clean(r.number));
    if (num && numberCounts.get(num) === 1) return num;
    const t = slugify(clean(r.title), 7);
    return num ? `${num}-${t}` : t;
  });
  const slugs = uniqueSlugs(baseSlugs);

  const projects = rows.map((r, i): Project => {
    const description = clean(r.description);
    const sponsor = canonicalSponsor(r.sponsor, description);
    const role = normalizeRole(r.PI_role);
    const start = parseDate(r.start_date);
    const end = parseDate(r.end_date);
    const startValue = start.year * 100 + (start.month ?? 1);
    const endValue = end.year * 100 + (end.month ?? 12);

    const links: { label: string; url: string }[] = [];
    const add = (label: string, url: string) => {
      const u = clean(url);
      if (u && !links.some((l) => l.url === u)) links.push({ label: clean(label) || u, url: u });
    };
    if (r.link) add("Project page", r.link);
    for (const l of (r.links ?? []) as { label: string; url: string }[]) add(l.label, l.url);

    const warnings: string[] = [];
    if (endValue < startValue) warnings.push("End date is before the start date in the source data.");
    if (!clean(r.number)) warnings.push("No project number in the source data.");

    const image = clean(r.image) || undefined;
    const im: Img | undefined = img(image);

    return {
      slug: slugs[i],
      number: clean(r.number) || null,
      title: clean(r.title),
      description: (r.description ?? "").trim(),
      sponsor: sponsor.name,
      sponsorKey: slugify(sponsor.name),
      sponsorRaw: r.sponsor,
      sponsorDerived: sponsor.derived,
      status: normalizeStatus(r.status),
      PI_role: role,
      PI: r.PI,
      investigators: parseInvestigators(r.PI, role),
      start_date: start,
      end_date: end,
      startValue,
      endValue,
      budget: parseBudget(description),
      link: links[0]?.url,
      links,
      image,
      imageSize: im && "width" in im && im.width ? { width: im.width, height: im.height! } : undefined,
      imageIsGenerated: Boolean(r.imageAi),
      imageCredit: r.imageCredit,
      imageAlt: r.imageAlt,
      summary: (r.summary ?? []).map(clean).filter(Boolean),
      objectives: (r.objectives ?? []).map(clean).filter(Boolean),
      projectPage: r.projectPage,
      reports: r.reports ?? [],
      paperDois: (r.papers ?? []).map((d) => d.toLowerCase()),
      warnings,
    };
  });

  return projects.sort(
    (a, b) => b.startValue - a.startValue || b.endValue - a.endValue || a.title.localeCompare(b.title),
  );
}

let cache: Project[] | undefined;
const all = () => (cache ??= build());

/** All projects, newest start date first. */
export function getProjects(): Project[] {
  return all();
}

export function getProject(slug: string): Project | undefined {
  return all().find((p) => p.slug === slug);
}

export function getProjectSlugs(): string[] {
  return all().map((p) => p.slug);
}

export function getOngoingProjects(): Project[] {
  return all().filter((p) => p.status === "ongoing");
}

/** Sponsors with project counts, largest first. "Other" is always last. */
export function getSponsors(): { key: string; name: string; count: number }[] {
  const map = new Map<string, { key: string; name: string; count: number }>();
  for (const p of all()) {
    const e = map.get(p.sponsorKey) ?? { key: p.sponsorKey, name: p.sponsor, count: 0 };
    e.count++;
    map.set(p.sponsorKey, e);
  }
  return [...map.values()].sort((a, b) => {
    if (a.key === "other") return 1;
    if (b.key === "other") return -1;
    return b.count - a.count || a.name.localeCompare(b.name);
  });
}

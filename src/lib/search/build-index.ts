import {
  getProjects,
  getTools,
  getTeam,
  getFellows,
  getDirector,
  getAlumni,
  getStories,
  getTheses,
  getCourses,
  getNews,
  getTrbamPapers,
  getBooks,
  getPublications,
} from "@/lib/data";
import { getResearchAreas } from "@/lib/research-areas";
import type { SearchIndex, WireItem } from "./types";

const clip = (s: string | undefined | null, n: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1).trimEnd() + "…";
};

/** Up to 4 letters for the blank route shield. "TxDOT" stays, long names become an acronym. */
function initials(sponsor: string): string {
  const t = sponsor.trim();
  if (!t || t === "Other") return "";
  if (t.length <= 5 && !t.includes(" ")) return t.toUpperCase();
  const words = t.replace(/\(.*?\)/g, "").split(/[\s,/-]+/).filter((w) => /^[A-Z]/.test(w) && !/^(of|for|and|the)$/i.test(w));
  return words.map((w) => w[0]).join("").slice(0, 4).toUpperCase();
}

const PAGES: [string, string, string, string][] = [
  ["Home", "/", "The lab at a glance", "landing start"],
  ["Research", "/research", "Research areas, with the projects and tools in each", "topics areas"],
  ["Projects", "/projects", "Every funded project, filterable by sponsor and status", "funded grants sponsor"],
  ["Tools", "/tools", "Web tools and Shiny apps from the lab", "apps shiny software dashboards"],
  ["Publications", "/publications", "Journal and conference papers", "papers articles scholar citations"],
  ["Paper stories", "/story", "Short write-ups of selected papers", "stories blog"],
  ["Theses", "/theses", "Theses and dissertations", "dissertation thesis defense"],
  ["Team", "/team", "Current members, former members and alumni", "people students faculty staff"],
  ["About", "/about", "About the lab", "contact mission director"],
  ["Courses", "/courses", "Courses taught by the lab director", "teaching classes"],
  ["News", "/news", "Lab news and announcements", "announcements updates"],
  ["TRB 2027", "/trbam2027", "Lab papers at the TRB Annual Meeting 2027", "trbam transportation research board schedule 2027"],
  ["TRB 2026", "/trbam2026", "Lab papers at the TRB Annual Meeting 2026", "trbam transportation research board schedule 2026"],
  ["Books", "/books", "Books by the lab director, published and in development", "book textbook crc press elsevier"],
];

export async function buildSearchIndex(): Promise<SearchIndex> {
  const items: WireItem[] = [];

  for (const [n, h, s, k] of PAGES) items.push({ t: "page", n, h, s, k });

  for (const a of getResearchAreas()) {
    items.push({
      t: "area",
      n: a.name,
      h: `/research#${a.slug}`,
      s: `${a.projectSlugs.length} projects, ${a.toolSlugs.length} tools`,
      k: clip(a.description, 100),
    });
  }

  for (const p of getProjects()) {
    const years =
      p.start_date.year === p.end_date.year
        ? String(p.start_date.year)
        : `${p.start_date.year} to ${p.end_date.year}`;
    const item: WireItem = {
      t: "project",
      n: p.title,
      h: `/projects/${p.slug}`,
      s: [p.sponsor, years].filter(Boolean).join(", "),
      k: [p.status, p.investigators.map((i) => i.name).join(" ")].filter(Boolean).join(" "),
    };
    if (p.number) item.p = p.number;
    const ini = initials(p.sponsor);
    if (ini) item.b = ini;
    if (p.status === "ongoing") item.o = 1;
    items.push(item);
  }

  for (const t of getTools()) {
    items.push({
      t: "tool",
      n: t.title,
      h: t.url,
      x: 1,
      s: `${t.kindLabel}, ${t.scale}`,
      k: `${t.projectLabel ?? ""} /tools`,
    });
  }

  const director = getDirector();
  const people = [director, ...getTeam().flatMap((g) => g.people), ...getFellows().flatMap((g) => g.people)];
  for (const p of people) {
    items.push({ t: "person", n: p.name, h: `/team/${p.slug}`, s: p.role, k: p.kind });
  }

  for (const g of getAlumni()) {
    for (const a of g.alumni) {
      items.push({
        t: "alumni",
        n: a.name,
        h: "/team#alumni",
        s: [a.degree, a.field].filter(Boolean).join(", "),
        k: a.institution ?? undefined,
      });
    }
  }

  for (const s of getStories()) {
    items.push({
      t: "story",
      n: s.title,
      h: `/story/${s.slug}`,
      s: clip(s.authors.map((a) => a.name).join(", "), 80),
      k: [s.year, s.category, s.slug.replace(/^survey-/, "").replace(/-/g, " ")].filter(Boolean).join(" "),
    });
  }

  for (const t of getTheses()) {
    items.push({ t: "thesis", n: t.title, h: "/theses", s: `${t.author}, ${t.degree} ${t.year}`, k: t.kind });
  }

  for (const c of getCourses()) {
    items.push({ t: "course", n: c.title, h: "/courses", s: c.schedule || c.level || undefined, k: c.code });
  }

  for (const n of getNews()) {
    items.push({
      t: "news",
      n: n.hasArticle && n.headline ? n.headline : clip(n.description, 90),
      h: n.hasArticle ? `/news/${n.slug}` : "/news",
      s: n.dateLabel,
      k: clip(n.description, 140),
    });
  }

  for (const year of [2027, 2026] as const) {
    for (const p of getTrbamPapers(year)) {
      items.push({
        t: "trb",
        n: p.title,
        h: `/trbam${year}`,
        s: clip(`TRB ${year}, ${p.authors.map((a) => a.name).join(", ")}`, 80),
        k: `${p.id} ${p.dayOfWeek} trb${year}`,
      });
    }
  }

  for (const b of getBooks()) {
    items.push({
      t: "page",
      n: b.fullTitle,
      h: `/books#${b.slug}`,
      s: `Book, ${b.publisher}, ${b.status === "published" ? b.year : "in development"}`,
      k: `book ${b.authors.join(" ")}`,
    });
  }

  const pubs = await getPublications();
  if (pubs.ok) {
    for (const p of pubs.items) {
      items.push({
        t: "pub",
        n: p.title,
        h: p.url || p.scholarUrl,
        x: 1,
        s: [clip(p.venue, 50), p.year || ""].filter(Boolean).join(", "),
        k: clip(p.authors, 60),
      });
    }
  }

  return { v: 1, items };
}

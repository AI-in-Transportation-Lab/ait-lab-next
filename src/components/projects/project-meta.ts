import type { Project, ProjectDate } from "@/lib/data/projects";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sep 2026", or "2026" when the data has no month. */
export function shortDate(d: ProjectDate): string {
  return d.month ? `${SHORT_MONTHS[d.month - 1]} ${d.year}` : String(d.year);
}

/** "Sep 2026 to Aug 2030". */
export function shortRange(p: Pick<Project, "start_date" | "end_date">): string {
  const a = shortDate(p.start_date);
  const b = shortDate(p.end_date);
  return a === b ? a : `${a} to ${b}`;
}

/** "September 2026 to August 2030". */
export function longRange(p: Pick<Project, "start_date" | "end_date">): string {
  const a = p.start_date.label;
  const b = p.end_date.label;
  return a === b ? a : `${a} to ${b}`;
}

/** Initials for the blank shield: acronym sponsors stay as is, longer names use word initials. */
export function sponsorInitials(name: string): string {
  const words = name.split(/[\s/]+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(of|for|the|and)$/i.test(w));
  if (words.length === 1) return words[0].replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
}

/** Short uppercase label for the shield band, up to 12 characters. Undefined when the sponsor is unknown. */
export function sponsorBand(sponsor: string): string | undefined {
  const known: Record<string, string> = {
    "AAA Foundation for Traffic Safety": "AAAFTS",
    "National Academies": "NASEM",
    "Texas State University (REP)": "TXST REP",
  };
  if (sponsor === "Other") return undefined;
  const label = known[sponsor] ?? (sponsor.length <= 12 ? sponsor : sponsorInitials(sponsor));
  return label.toUpperCase().slice(0, 12);
}

export function roleSlug(role: string): string {
  return role.toLowerCase().replace(/\s+/g, "-");
}

/** Shortest label for breadcrumbs: the number, or a trimmed title. */
export function projectCrumb(p: Pick<Project, "number" | "title">): string {
  if (p.number) return p.number;
  return p.title.length > 48 ? `${p.title.slice(0, 47).trimEnd()}...` : p.title;
}

export function projectPageTitle(p: Pick<Project, "number" | "title">): string {
  return p.number ? `${p.number} ${p.title}` : p.title;
}

/** About 155 characters at a word boundary. */
export function trimAtWord(text: string, max = 155): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 3);
  const at = cut.lastIndexOf(" ");
  return `${(at > 80 ? cut.slice(0, at) : cut).replace(/[\s,;:.-]+$/, "")}...`;
}

export function projectDescription(p: Project): string {
  if (p.description.trim()) return trimAtWord(p.description);
  const sponsor = p.sponsor === "Other" ? "" : ` sponsored by ${p.sponsor}`;
  const num = p.number ? ` ${p.number}` : "";
  return trimAtWord(
    `Research project${num}${sponsor}, ${p.status === "ongoing" ? "running" : "run"} from ${longRange(p)}. The AIT Lab at Texas State University served as ${p.PI_role === "Key Researcher" ? "key researcher" : p.PI_role}.`,
  );
}

export function isoDate(d: ProjectDate): string {
  return d.month ? `${d.year}-${String(d.month).padStart(2, "0")}` : String(d.year);
}

/** Slim, serializable row for the list. */
export interface ProjectListItem {
  slug: string;
  number: string | null;
  title: string;
  sponsor: string;
  sponsorKey: string;
  initials: string;
  band?: string;
  startValue: number;
  endValue: number;
  dates: string;
  status: Project["status"];
  role: Project["PI_role"];
  /** Lowercase text the search box matches against. */
  haystack: string;
  /** The same text with spaces and punctuation removed, so "17113" finds "NCHRP 17-113". */
  compact: string;
}

export function toListItem(p: Project): ProjectListItem {
  return {
    slug: p.slug,
    number: p.number,
    title: p.title,
    sponsor: p.sponsor,
    sponsorKey: p.sponsorKey,
    initials: sponsorInitials(p.sponsor),
    band: sponsorBand(p.sponsor),
    startValue: p.startValue,
    endValue: p.endValue,
    dates: shortRange(p),
    status: p.status,
    role: p.PI_role,
    haystack: [p.title, p.number ?? "", p.sponsor, ...p.investigators.map((i) => i.name)].join(" ").toLowerCase(),
    compact: [p.number ?? "", p.title].join("").toLowerCase().replace(/[^a-z0-9]/g, ""),
  };
}

import team from "@/data/team.json";
import fellows from "@/data/fellow.json";
import alumni from "@/data/alumni.json";
import { clean, img, orUndef, slugify, uniqueSlugs } from "./util";

export type PersonRole =
  | "Faculty"
  | "Postdoctoral Researcher"
  | "Ph.D. Student"
  | "Graduate Student"
  | "Undergraduate Student";

export interface Person {
  slug: string;
  name: string;
  /** Position line verbatim ("M.Sc. Student, Civil Engineering (Fall 2025 - Current)"). */
  label: string;
  currentPosition?: string;
  /** Normalized group. "Post-Doctoral Researcher" in fellow.json becomes "Postdoctoral Researcher". */
  role: PersonRole;
  /** "director" for Dr. Das, "member" for team.json, "fellow" for fellow.json. */
  kind: "director" | "member" | "fellow";
  /** Biography verbatim. */
  bio: string;
  image?: string;
  imageSize?: { width: number; height: number };
  email?: string;
  linkedin?: string;
  googleScholar?: string;
  researchGate?: string;
  orcid?: string;
  github?: string;
  twitter?: string;
  websites: string[];
  awards: string[];
}

export interface PersonGroup {
  role: PersonRole;
  people: Person[];
}

export interface Alumnus {
  name: string;
  /** Degree as written: "B.Sc.", "M.Sc.", "Ph.D.", ... */
  degree: string;
  /** Canonical degree group: "B.Sc." | "M.Sc." | "Ph.D." | "Post-doctoral". */
  degreeGroup: AlumniDegree;
  field: string;
  institution: string | null;
  /** Subject exactly as in the data ("Civil Engineering, TXST"). */
  subject: string;
  /** "2021-2025" or "2025" as written. */
  years: string;
  startYear: number | null;
  endYear: number | null;
}

export type AlumniDegree = "Ph.D." | "M.Sc." | "B.Sc." | "Post-doctoral";

export interface AlumniGroup {
  degree: AlumniDegree;
  alumni: Alumnus[];
}

const ROLE_ORDER: PersonRole[] = [
  "Faculty",
  "Postdoctoral Researcher",
  "Ph.D. Student",
  "Graduate Student",
  "Undergraduate Student",
];

function normalizeRole(g: string): PersonRole {
  const k = g.trim().toLowerCase().replace(/[\s-]+/g, " ");
  if (k === "faculty") return "Faculty";
  if (k === "postdoctoral researcher" || k === "post doctoral researcher") return "Postdoctoral Researcher";
  if (k === "ph.d. student" || k === "phd student") return "Ph.D. Student";
  if (k === "undergraduate student") return "Undergraduate Student";
  return "Graduate Student";
}

type RawPerson = (typeof team)[number] & {
  currentPosition?: string;
  orcid?: string;
  awards?: string[];
  researchGate?: string;
};

function nameForSlug(name: string) {
  return slugify(name.replace(/(,?\s*(Ph\.?D|P\.?E)\.?)+\s*$/i, ""));
}

function buildPeople(): { director: Person; members: Person[]; fellows: Person[] } {
  const rows: { r: RawPerson; kind: Person["kind"] }[] = [
    ...(team as RawPerson[]).map((r) => ({ r, kind: (r.group === "Faculty" ? "director" : "member") as Person["kind"] })),
    ...(fellows as RawPerson[]).map((r) => ({ r, kind: "fellow" as const })),
  ];
  const slugs = uniqueSlugs(rows.map(({ r }) => nameForSlug(r.name)));
  const people = rows.map(({ r, kind }, i): Person => {
    const image = orUndef(r.image);
    const im = img(image);
    return {
      slug: slugs[i],
      name: clean(r.name),
      label: clean(r.label),
      currentPosition: orUndef(r.currentPosition),
      role: normalizeRole(r.group),
      kind,
      bio: (r.description ?? "").trim(),
      image,
      imageSize: im && "width" in im && im.width ? { width: im.width, height: im.height! } : undefined,
      email: orUndef(r.email),
      linkedin: orUndef(r.linkedin),
      googleScholar: orUndef(r.googleScholar),
      researchGate: orUndef(r.researchGate),
      orcid: orUndef(r.orcid),
      github: orUndef(r.github),
      twitter: orUndef(r.twitter),
      websites: (r.websites ?? []).map(clean).filter(Boolean),
      awards: (r.awards ?? []).map(clean).filter(Boolean),
    };
  });
  return {
    director: people.find((p) => p.kind === "director")!,
    members: people.filter((p) => p.kind === "member"),
    fellows: people.filter((p) => p.kind === "fellow"),
  };
}

function group(people: Person[]): PersonGroup[] {
  return ROLE_ORDER.map((role) => ({ role, people: people.filter((p) => p.role === role) })).filter(
    (g) => g.people.length > 0,
  );
}

let peopleCache: ReturnType<typeof buildPeople> | undefined;
const P = () => (peopleCache ??= buildPeople());

/** Dr. Das. */
export function getDirector(): Person {
  return P().director;
}

/** Current members (not the director), grouped by role: postdocs, Ph.D., graduate, undergraduate. */
export function getTeam(): PersonGroup[] {
  return group(P().members);
}

/** Former members with bios (fellow.json), grouped by role in the same order. */
export function getFellows(): PersonGroup[] {
  return group(P().fellows);
}

/** Director, members and fellows. */
export function getPerson(slug: string): Person | undefined {
  const { director, members, fellows } = P();
  return [director, ...members, ...fellows].find((p) => p.slug === slug);
}

export function getPersonSlugs(): string[] {
  const { director, members, fellows } = P();
  return [director, ...members, ...fellows].map((p) => p.slug);
}

/* ---------- alumni ---------- */

const DEGREE_ORDER: AlumniDegree[] = ["Ph.D.", "M.Sc.", "B.Sc.", "Post-doctoral"];

function degreeGroup(label: string): AlumniDegree {
  const k = label.trim().toLowerCase();
  if (k.startsWith("ph.d")) return "Ph.D.";
  if (k.startsWith("m.s")) return "M.Sc.";
  if (k.startsWith("b.s")) return "B.Sc.";
  return "Post-doctoral";
}

function buildAlumni(): Alumnus[] {
  return alumni.map((a) => {
    const subject = clean(a.subject);
    const comma = subject.lastIndexOf(",");
    const field = comma === -1 ? subject : subject.slice(0, comma).trim();
    const institution = comma === -1 ? null : subject.slice(comma + 1).trim() || null;
    const years = clean(a.duration);
    const ys = years.match(/\d{4}/g)?.map(Number) ?? [];
    return {
      name: clean(a.name),
      degree: clean(a.label),
      degreeGroup: degreeGroup(a.label),
      field,
      institution,
      subject,
      years,
      startYear: ys[0] ?? null,
      endYear: ys[ys.length - 1] ?? null,
    };
  });
}

/** Alumni grouped by degree (Ph.D., M.Sc., B.Sc., post-doctoral), latest end year first inside each group. */
export function getAlumni(): AlumniGroup[] {
  const list = buildAlumni();
  return DEGREE_ORDER.map((degree) => ({
    degree,
    alumni: list
      .filter((a) => a.degreeGroup === degree)
      .sort((a, b) => (b.endYear ?? 0) - (a.endYear ?? 0) || a.name.localeCompare(b.name)),
  })).filter((g) => g.alumni.length > 0);
}

import { getAnnualReports } from "@/lib/data/resources";
import { getCourses } from "@/lib/data/courses";
import { getNews } from "@/lib/data/news";
import { getProjects } from "@/lib/data/projects";
import { getPublications } from "@/lib/data/publications";
import { getStories } from "@/lib/data/stories";
import { getTeam } from "@/lib/data/team";
import { getTheses } from "@/lib/data/theses";
import { getTools } from "@/lib/data/tools";
import { getTrbamPapers } from "@/lib/data/trbam";
import { getBooks } from "@/lib/data/books";
import { getResearchAreas } from "@/lib/research-areas";
import type { SectionCardInput } from "./og-card";

export type SectionKey =
  | "research"
  | "projects"
  | "tools"
  | "publications"
  | "story"
  | "theses"
  | "team"
  | "about"
  | "courses"
  | "news"
  | "trbam2026"
  | "trbam2027"
  | "books"
  | "reports"
  | "credits"
  | "brand";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Destination and one supporting line for each section's card. Every number comes from the loaders. */
export async function getSectionCard(key: SectionKey): Promise<SectionCardInput> {
  const path = `/${key}`;
  switch (key) {
    case "research": {
      const names = getResearchAreas().map((a) => a.name);
      const short = (i: number) => names[i]!.split(" and ")[0]!.toLowerCase();
      return { title: "Research", line: `${names.length} research areas, from ${short(0)} to ${short(names.length - 2)}`, path };
    }
    case "projects": {
      const all = getProjects();
      const since = Math.min(...all.map((p) => p.start_date.year));
      return { title: "Projects", line: `${all.length} funded projects since ${since}`, path };
    }
    case "tools":
      return { title: "Tools", line: `${plural(getTools().length, "tool")} you can open and use`, path };
    case "publications": {
      const res = await getPublications();
      const line = res.ok
        ? `${res.items.length} papers, books and reports`
        : "Journal articles, conference papers, books and reports";
      return { title: "Publications", line, path };
    }
    case "story": {
      const n = getStories().length;
      return { title: "Paper stories", line: `${plural(n, "survey paper")} explained, with figures and citations`, path };
    }
    case "theses": {
      const all = getTheses();
      const years = all.map((t) => t.year);
      return {
        title: "Theses",
        line: `${all.length} theses and dissertations, ${Math.min(...years)} to ${Math.max(...years)}`,
        path,
      };
    }
    case "team": {
      const n = getTeam().reduce((sum, g) => sum + g.people.length, 0);
      return { title: "Team", line: `The director and ${n} current members of the lab`, path };
    }
    case "about":
      return { title: "About Dr. Das", line: "Subasish Das directs the AIT Lab at Texas State University", path };
    case "courses": {
      const names = getCourses().map((c) => c.name);
      return { title: "Courses", line: names.join(", "), path };
    }
    case "news": {
      const all = getNews();
      const since = Math.min(...all.map((n) => n.year));
      return { title: "News", line: `${all.length} updates since ${since}`, path };
    }
    case "trbam2026":
      return { title: "TRBAM 2026", line: `TRB Annual Meeting 2026, ${getTrbamPapers(2026).length} papers`, path };
    case "trbam2027":
      return { title: "TRBAM 2027", line: `TRB Annual Meeting 2027, ${getTrbamPapers(2027).length} presentations`, path };
    case "books": {
      const all = getBooks();
      const published = all.filter((b) => b.status === "published").length;
      return { title: "Books", line: `${all.length} books, ${published} published and ${all.length - published} in development`, path };
    }
    case "reports": {
      const years = getAnnualReports().map((r) => r.year);
      const range = years.length > 1 ? `${Math.min(...years)} to ${Math.max(...years)}` : String(years[0] ?? "");
      const line = years.length > 1 ? `Annual reports ${range}, and conference schedules` : `Annual report ${range} and conference schedules`;
      return { title: "Reports", line, path };
    }
    case "credits":
      return { title: "Credits", line: "Image, typeface and icon credits for the AIT Lab website", path };
    case "brand":
      return { title: "Brand", line: "The AIT Lab logo in SVG and PNG, with usage notes", path };
  }
}

/** Alt text for a section card. */
export function sectionAlt(key: SectionKey): string {
  const names: Record<SectionKey, string> = {
    research: "Research areas",
    projects: "Projects",
    tools: "Tools",
    publications: "Publications",
    story: "Paper stories",
    theses: "Theses",
    team: "Team",
    about: "About Dr. Das",
    courses: "Courses",
    news: "News",
    trbam2026: "TRBAM 2026",
    trbam2027: "TRBAM 2027",
    books: "Books",
    reports: "Reports",
    credits: "Credits",
    brand: "Brand",
  };
  return `${names[key]}, AIT Lab at Texas State University`;
}

import fs from "node:fs";
import matter from "gray-matter";
import { contentPath, readDir } from "./util";
import { getImageSize } from "./images";

export interface StoryAuthor {
  name: string;
  profile?: string;
  affiliation?: string;
}

export interface StoryButton {
  text: string;
  url: string;
  /** Icon name from the source ("file", "globe", "play", "github", "star", ...). */
  icon: string;
  variant?: string;
  external?: boolean;
}

export interface StoryStat {
  value: number | string;
  /** What the number counts, lowercase. */
  label: string;
  suffix?: string;
}

export interface StoryMilestone {
  year: number | string;
  label: string;
  note?: string;
}

export interface StoryTaxonomyGroup {
  name: string;
  summary: string;
  items: string[];
}

export interface StoryTaxonomy {
  title?: string;
  groups: StoryTaxonomyGroup[];
}

export interface StoryOpenProblem {
  title: string;
  text: string;
}

export interface StoryFrontmatter {
  title: string;
  authors: StoryAuthor[];
  affiliations: string[];
  year: number;
  /** Venue of the paper ("ACM Computing Surveys"). The old site called this field `category`. */
  category: string;
  abstract: string;
  /** For SEO. */
  description?: string;
  keywords: string[];
  featured_image?: string;
  featured_image_alt?: string;
  buttons: StoryButton[];
  bibtex?: string;
  doi?: string;
  venue?: string;
  publication_date?: string;
  /** Topic name for the cover art, a few words ("KAN", "From S4 to Mamba"). */
  short_title?: string;
  /** One sentence: the field and the main conclusion. */
  tldr?: string;
  /** Two to four numbers from the paper. */
  stats: StoryStat[];
  /** Three specific findings. */
  takeaways: string[];
  /** Milestones the paper discusses, oldest first. */
  timeline: StoryMilestone[];
  taxonomy?: StoryTaxonomy;
  open_problems: StoryOpenProblem[];
}

export interface Story extends StoryFrontmatter {
  /** Same as the file name without .mdx, and as the old URL. */
  slug: string;
  /** MDX body without the front matter. Uses the <YouTube id="..." /> component. */
  source: string;
  featuredImageSize?: { width: number; height: number };
}

let cache: Story[] | undefined;

/** YAML turns an unquoted 2026-10-01 into a Date; keep it as YYYY-MM-DD. */
function isoDate(v: unknown): string | undefined {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string" || typeof v === "number") return String(v);
  return undefined;
}

function build(): Story[] {
  const dir = contentPath("story");
  return readDir(dir, ".mdx")
    .map((file): Story => {
      const slug = file.replace(/\.mdx$/, "");
      const { data, content } = matter(fs.readFileSync(`${dir}/${file}`, "utf8"));
      const fm = data as Partial<StoryFrontmatter>;
      const featured = fm.featured_image;
      return {
        title: fm.title ?? slug,
        authors: fm.authors ?? [],
        affiliations: fm.affiliations ?? [],
        year: fm.year ?? 0,
        category: fm.category ?? "",
        abstract: fm.abstract ?? "",
        description: fm.description,
        keywords: fm.keywords ?? [],
        featured_image: featured,
        featured_image_alt: fm.featured_image_alt,
        buttons: fm.buttons ?? [],
        bibtex: fm.bibtex,
        doi: fm.doi,
        venue: fm.venue,
        publication_date: isoDate(fm.publication_date as unknown),
        short_title: fm.short_title,
        tldr: fm.tldr,
        stats: fm.stats ?? [],
        takeaways: fm.takeaways ?? [],
        timeline: fm.timeline ?? [],
        taxonomy: fm.taxonomy?.groups?.length ? fm.taxonomy : undefined,
        open_problems: fm.open_problems ?? [],
        slug,
        source: content,
        featuredImageSize: featured ? getImageSize(featured) : undefined,
      };
    })
    .sort(
      // Newest first by publication date (first online); a story without one sorts by its year.
      (a, b) =>
        (b.publication_date ?? String(b.year)).localeCompare(a.publication_date ?? String(a.year)) ||
        a.slug.localeCompare(b.slug),
    );
}

/** Built once in production. In development, rebuilt on every call so edits to the MDX files show on reload. */
const all = () => (process.env.NODE_ENV === "production" ? (cache ??= build()) : build());

/** All stories, newest year first. Each includes its MDX source. */
export function getStories(): Story[] {
  return all();
}

export function getStory(slug: string): Story | undefined {
  return all().find((s) => s.slug === slug);
}

export function getStorySlugs(): string[] {
  return all().map((s) => s.slug);
}

export type StoryStatus = "published" | "preprint";

/** Preprint while the version of record is arXiv, SSRN or another preprint server; published otherwise. */
export function storyStatus(story: Pick<Story, "category" | "doi">): StoryStatus {
  const venue = story.category.toLowerCase();
  if (/arxiv|ssrn|preprint|working paper|researchgate|techrxiv|osf/.test(venue)) return "preprint";
  if (story.doi && /^10\.(48550|2139)\//.test(story.doi)) return "preprint";
  return "published";
}

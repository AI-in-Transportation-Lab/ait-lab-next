import fs from "node:fs";
import matter from "gray-matter";
import raw from "@/data/news.json";
import { clean, contentPath, img, parseLongDate, slugify, uniqueSlugs } from "./util";

export type NewsCategory = "funding" | "award" | "publication" | "event" | "other";

export interface NewsGalleryImage {
  src: string;
  width?: number;
  height?: number;
}

export interface NewsItem {
  /** Stable. The two full articles keep their old URL slugs; other items get date plus description words. */
  slug: string;
  /** Item type from the data ("Student Achievement", "New Funding Alert", ...). */
  title: string;
  /** The news sentence verbatim. For full articles this is the headline of the article. */
  description: string;
  /** ISO date, "2026-05-27". */
  date: string;
  /** Date as written in the data. */
  dateLabel: string;
  year: number;
  /** External link, if the data has one. */
  link?: string;
  /**
   * Derived from the title only: "New Funding Alert" is funding, "New Paper Published" is publication.
   * Undefined for "Student Achievement" and "Lab Achievement", which mix awards, defenses and talks.
   */
  category?: NewsCategory;
  /** True for items that have a Markdown article at /news/[slug]. */
  hasArticle: boolean;
  /** Article headline (first H1 of the Markdown). Only when hasArticle. */
  headline?: string;
  /** Full Markdown file contents without front matter. Render with react-markdown and remark-gfm. */
  markdown?: string;
  /** The Markdown without its leading H1, for pages that print the headline themselves. */
  bodyMarkdown?: string;
  /** Photo gallery for the TRBAM 2026 article (from the old page). No alt text exists in the data. */
  gallery: NewsGalleryImage[];
  /** Documents shown with the article. */
  attachments: { label: string; url: string }[];
}

const CATEGORY_BY_TITLE: Record<string, NewsCategory> = {
  "new funding alert": "funding",
  "new paper published": "publication",
};

// The old /news/[slug] page hardcoded these for the TRBAM 2026 article.
const TRBAM_SLUG = "2026-ait-lab-trbam-representation";
const TRBAM_GALLERY = Array.from({ length: 9 }, (_, i) => `/images/news/trbam2026/${String(i + 1).padStart(2, "0")}.webp`);

function readArticle(slug: string): string | undefined {
  const file = contentPath("news", `${slug}.md`);
  if (!fs.existsSync(file)) return undefined;
  return matter(fs.readFileSync(file, "utf8")).content.trim();
}

function build(): NewsItem[] {
  const base = raw.map((r) => {
    const date = parseLongDate(r.date);
    const explicit = clean((r as { slug?: string }).slug);
    return { r, date, explicit };
  });
  const slugs = uniqueSlugs(
    base.map(({ r, date, explicit }) => explicit || `${date}-${slugify(r.description, 8)}`),
  );

  const items = base.map(({ r, date }, i): NewsItem => {
    const slug = slugs[i];
    const markdown = (r as { slug?: string }).slug ? readArticle(slug) : undefined;
    const h1 = markdown ? /^#\s+(.+)$/m.exec(markdown) : null;
    const isTrbam = slug === TRBAM_SLUG;
    return {
      slug,
      title: clean(r.title),
      description: clean(r.description),
      date,
      dateLabel: r.date,
      year: Number(date.slice(0, 4)),
      link: clean(r.link) || undefined,
      category: CATEGORY_BY_TITLE[clean(r.title).toLowerCase()],
      hasArticle: markdown !== undefined,
      headline: h1 ? clean(h1[1]) : undefined,
      markdown,
      bodyMarkdown: markdown && h1 ? markdown.replace(h1[0], "").replace(/^\s+/, "") : markdown,
      gallery: isTrbam
        ? TRBAM_GALLERY.map((src) => {
            const i = img(src);
            return { src, width: i?.width, height: i?.height };
          })
        : [],
      attachments: isTrbam ? [{ label: "TRBAM 2026 presentation schedule", url: "/trbam2026schedule.pdf" }] : [],
    };
  });

  // Newest first. Array.sort is stable, so same-day items keep the source order.
  return items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

let cache: NewsItem[] | undefined;
const all = () => (cache ??= build());

/** All 96 items, newest first. */
export function getNews(): NewsItem[] {
  return all();
}

export function getNewsItem(slug: string): NewsItem | undefined {
  return all().find((n) => n.slug === slug);
}

/** Items with a full article (2), newest first. */
export function getNewsArticles(): NewsItem[] {
  return all().filter((n) => n.hasArticle);
}

/** Slugs of the items that have a page at /news/[slug]: the full articles only. */
export function getNewsSlugs(): string[] {
  return getNewsArticles().map((n) => n.slug);
}

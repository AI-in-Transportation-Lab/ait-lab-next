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
}

export interface Story extends StoryFrontmatter {
  /** Same as the file name without .mdx, and as the old URL. */
  slug: string;
  /** MDX body without the front matter. Uses the <YouTube id="..." /> component. */
  source: string;
  featuredImageSize?: { width: number; height: number };
}

let cache: Story[] | undefined;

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
        publication_date: fm.publication_date,
        slug,
        source: content,
        featuredImageSize: featured ? getImageSize(featured) : undefined,
      };
    })
    .sort((a, b) => b.year - a.year || a.slug.localeCompare(b.slug));
}

const all = () => (cache ??= build());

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

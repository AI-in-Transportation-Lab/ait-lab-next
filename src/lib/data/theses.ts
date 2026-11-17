import raw from "@/data/theses.json";
import { clean, img, slugify, uniqueSlugs } from "./util";

export interface Thesis {
  slug: string;
  title: string;
  author: string;
  /** "thesis" (master's) or "dissertation" (doctoral), from the data. */
  kind: "thesis" | "dissertation";
  /** "M.Sc." for a thesis, "Ph.D." for a dissertation. */
  degree: "M.Sc." | "Ph.D.";
  year: number;
  /** "Summer" */
  term: string;
  /** "Summer 2025" */
  termLabel: string;
  /** The data holds no abstracts. */
  abstract?: string;
  /** Cover image path, optimized. */
  image: string;
  imageWidth?: number;
  imageHeight?: number;
  /** Document URL, percent-encoded so it can go straight into an href. */
  documentUrl: string;
  documentFormat: string;
  /** Defense slides URL, percent-encoded. Null when the data gives no separate slides file. */
  slidesUrl: string | null;
  slidesFormat: string | null;
}

const ext = (p: string) => (/\.([A-Za-z0-9]+)$/.exec(p)?.[1] ?? "").toLowerCase();

function build(): Thesis[] {
  const slugs = uniqueSlugs(raw.map((r) => slugify(r.author.replace(/,?\s*Ph\.?D\.?\s*$/i, ""))));
  return raw.map((r, i): Thesis => {
    const kind = r.type === "dissertation" ? "dissertation" : "thesis";
    const im = img(r.image);
    const doc = clean(r.thesesLink);
    const slides = clean(r.presentationLink);
    // Liu's dissertation lists the same PDF as document and slides: there are no separate slides.
    const hasSlides = slides !== "" && slides !== doc;
    return {
      slug: slugs[i],
      title: clean(r.title),
      author: clean(r.author),
      kind,
      degree: kind === "dissertation" ? "Ph.D." : "M.Sc.",
      year: r.year,
      term: r.term,
      termLabel: `${r.term} ${r.year}`,
      image: r.image,
      imageWidth: im?.width,
      imageHeight: im?.height,
      documentUrl: encodeURI(doc),
      documentFormat: ext(doc),
      slidesUrl: hasSlides ? encodeURI(slides) : null,
      slidesFormat: hasSlides ? ext(slides) : null,
    };
  });
}

let cache: Thesis[] | undefined;

/** The five theses and dissertations, newest first (Fall > Summer > Spring inside a year). */
export function getTheses(): Thesis[] {
  if (!cache) {
    const order: Record<string, number> = { Fall: 3, Summer: 2, Spring: 1 };
    cache = build().sort((a, b) => b.year - a.year || (order[b.term] ?? 0) - (order[a.term] ?? 0));
  }
  return cache;
}

export function getThesis(slug: string): Thesis | undefined {
  return getTheses().find((t) => t.slug === slug);
}

import raw from "@/data/books.json";
import { getImageSize, type ImageSize } from "./images";
import { clean, orUndef, slugify } from "./util";

export type BookStatus = "published" | "in-development";

export interface Book {
  slug: string;
  title: string;
  /** Text after the colon in the full title, if any. */
  subtitle?: string;
  /** "Title: Subtitle". */
  fullTitle: string;
  authors: string[];
  /** "Subasish Das and Amir Rafe", "Xiao Huang, Xinyue Ye, Kathleen Stewart and Subasish Das". */
  authorLine: string;
  /** True for an edited volume. */
  editors: boolean;
  publisher: string;
  place: string;
  /** Publication year, or the expected year for a book in development. */
  year: number;
  status: BookStatus;
  /** For books in development, the contract stage as written in the CV. */
  statusNote?: string;
  /** Publisher's description, verbatim. */
  description?: string;
  /** Two or three sentences quoted verbatim from the description, for the books page. Falls back to it. */
  summary?: string;
  /** ISBN-13 from the publisher's product page, digits only. */
  isbn?: string;
  /** The real cover's main colour, sampled from the scan (hex). Paints the spine on the /books shelf. */
  color?: string;
  /** Store name for the link button, "Routledge". */
  store?: string;
  href?: string;
  /** Companion code or data. */
  code?: string;
  cover?: string;
  coverSize?: ImageSize;
  /** Wide image of the open cover (back, spine and front), used on /about. */
  spread?: string;
}

type Row = (typeof raw)[number] & { subtitle?: string; editors?: boolean; statusNote?: string; description?: string; summary?: string; isbn?: string; color?: string; store?: string; href?: string; code?: string; cover?: string; spread?: string };

const joinNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** All books, in development first (as in the CV), then published, newest first. */
export function getBooks(): Book[] {
  return (raw as Row[])
    .map((r): Book => {
      const title = clean(r.title);
      const subtitle = orUndef(r.subtitle);
      const cover = orUndef(r.cover);
      return {
        slug: slugify(title),
        title,
        subtitle,
        fullTitle: subtitle ? `${title}: ${subtitle}` : title,
        authors: r.authors.map(clean),
        authorLine: joinNames(r.authors.map(clean)),
        editors: Boolean(r.editors),
        publisher: clean(r.publisher),
        place: clean(r.place),
        year: r.year,
        status: r.status === "published" ? "published" : "in-development",
        statusNote: orUndef(r.statusNote),
        description: orUndef(r.description),
        summary: orUndef(r.summary) ?? orUndef(r.description),
        isbn: orUndef(r.isbn),
        color: orUndef(r.color),
        store: orUndef(r.store),
        href: orUndef(r.href),
        code: orUndef(r.code),
        cover,
        coverSize: cover ? getImageSize(cover) : undefined,
        spread: orUndef(r.spread),
      };
    })
    .sort((a, b) => (a.status === b.status ? b.year - a.year : a.status === "in-development" ? -1 : 1));
}

export const getPublishedBooks = () => getBooks().filter((b) => b.status === "published");
export const getBooksInDevelopment = () => getBooks().filter((b) => b.status === "in-development");

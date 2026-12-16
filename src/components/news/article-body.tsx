import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prose } from "@/components/ui/prose";
import { getImageSize } from "@/lib/data/images";
import { altOrFallback } from "./excerpt";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { cn } from "@/lib/cn";

type HastNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown> };
type Photo = { src: string; alt?: string; title?: string };

/** The images of a paragraph that holds nothing else, or undefined when it has text too. */
function photosOnly(node: { children?: HastNode[] } | undefined): Photo[] | undefined {
  const kids = node?.children ?? [];
  const photos: Photo[] = [];
  for (const k of kids) {
    if (k.type === "text" && !k.value?.trim()) continue;
    if (k.type !== "element" || k.tagName !== "img" || typeof k.properties?.src !== "string") return undefined;
    const p = k.properties;
    photos.push({ src: p.src as string, alt: p.alt as string | undefined, title: p.title as string | undefined });
  }
  return photos.length ? photos : undefined;
}

/**
 * Renders an article's Markdown with next/image for pictures and next/link for site links.
 * A paragraph of only images becomes figures: one image full width (portraits capped at 28rem),
 * two or more side by side, cropped to 4:5. A Markdown image title ("...") is the caption.
 */
export function ArticleBody({ markdown, headline, skipSrc }: { markdown: string; headline: string; skipSrc?: string }) {
  const fallbackAlt = `Photo from the news article: ${headline}`;

  function picture({ src, alt }: Photo, crop: boolean): ReactNode {
    const size = getImageSize(src);
    const text = altOrFallback(alt, fallbackAlt);
    const portrait = Boolean(size && size.height > size.width);
    return (
      <Image
        src={src}
        alt={text}
        width={size?.width ?? 1200}
        height={size?.height ?? 800}
        sizes={crop ? "(min-width: 768px) 36ch, 100vw" : portrait ? "(min-width: 768px) 28rem, 100vw" : "(min-width: 768px) 72ch, 100vw"}
        className={cn(
          "w-full rounded border border-line bg-surface",
          crop ? "aspect-[4/5] h-full! object-cover object-[50%_30%]" : "h-auto",
          !crop && portrait && "mx-auto max-w-[28rem]",
        )}
        loading="lazy"
      />
    );
  }

  const components: Components = {
    p({ node, children }) {
      const photos = photosOnly(node as { children?: HastNode[] } | undefined);
      if (!photos) return <p>{children}</p>;
      const shown = photos.filter((p) => !(skipSrc && p.src === skipSrc));
      if (shown.length === 0) return null;
      if (shown.length === 1) {
        const [p] = shown;
        const size = getImageSize(p.src);
        const portrait = Boolean(size && size.height > size.width);
        return (
          <figure>
            {picture(p, false)}
            {p.title ? <figcaption className={cn(portrait && "mx-auto max-w-[28rem]")}>{p.title}</figcaption> : null}
          </figure>
        );
      }
      return (
        <div className="my-[2.2em] grid gap-x-4 gap-y-6 sm:grid-cols-2">
          {shown.map((p) => (
            <figure key={p.src} className="m-0!">
              {picture(p, true)}
              {p.title ? <figcaption>{p.title}</figcaption> : null}
            </figure>
          ))}
        </div>
      );
    },
    img({ src, alt, title }) {
      if (typeof src !== "string" || !src) return null;
      if (skipSrc && src === skipSrc) return null;
      return picture({ src, alt, title }, false);
    },
    a({ href, children }) {
      if (!href) return <>{children}</>;
      if (href.startsWith("/")) return <Link href={href}>{children}</Link>;
      if (/^https?:/i.test(href)) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
            <NewTabNote />
          </a>
        );
      }
      return <a href={href}>{children}</a>;
    },
  };
  return (
    <Prose>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </Prose>
  );
}

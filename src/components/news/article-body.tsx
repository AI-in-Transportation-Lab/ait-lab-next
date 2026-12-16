import Image from "next/image";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prose } from "@/components/ui/prose";
import { getImageSize } from "@/lib/data/images";
import { altOrFallback } from "./excerpt";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { cn } from "@/lib/cn";

/** Renders an article's Markdown with next/image for pictures and next/link for site links. */
export function ArticleBody({ markdown, headline, skipSrc }: { markdown: string; headline: string; skipSrc?: string }) {
  const components: Components = {
    img({ src, alt }) {
      if (typeof src !== "string" || !src) return null;
      if (skipSrc && src === skipSrc) return null;
      const size = getImageSize(src);
      const text = altOrFallback(alt, `Photo from the news article: ${headline}`);
      if (!size) {
        // Unknown size: still no layout jump, since the box is reserved at 3:2.
        return <Image src={src} alt={text} width={1200} height={800} sizes="(min-width: 768px) 72ch, 100vw" className="h-auto w-full rounded border border-line" loading="lazy" />;
      }
      return (
        <Image
          src={src}
          alt={text}
          width={size.width}
          height={size.height}
          sizes={size.height > size.width ? "(min-width: 768px) 28rem, 100vw" : "(min-width: 768px) 72ch, 100vw"}
          className={cn("h-auto w-full rounded border border-line bg-surface", size.height > size.width && "mx-auto max-w-[28rem]")}
          loading="lazy"
        />
      );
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

import Link from "next/link";
import { Children, isValidElement, type ComponentProps, type ReactNode } from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Figure } from "@/components/ui/figure";
import { isExternalHref } from "@/lib/links";
import { YouTube } from "./youtube";
import { headingId } from "./story-utils";
import { NewTabNote } from "@/components/ui/new-tab-note";

function StoryImage({ src, alt }: ComponentProps<"img">) {
  if (typeof src !== "string") return null;
  return <Figure src={src} alt={alt ?? ""} sizes="(min-width: 1024px) 720px, 100vw" className="my-10 rounded border border-line bg-surface p-3 sm:p-5" />;
}

function StoryLink({ href = "", children }: ComponentProps<"a">) {
  if (isExternalHref(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <NewTabNote />
      </a>
    );
  }
  if (href.startsWith("/")) return <Link href={href}>{children}</Link>;
  return <a href={href}>{children}</a>;
}

/**
 * A paragraph that starts with an image becomes the figure itself, so no figure sits inside a p.
 * Any text after the image in the same paragraph (the "_Figure 1: ..._" line) becomes its caption.
 */
function StoryParagraph({ children }: { children?: ReactNode }) {
  const kids = Children.toArray(children);
  const first = kids[0];
  if (isValidElement<ComponentProps<"img">>(first) && first.type === StoryImage && typeof first.props.src === "string") {
    const caption = textOf(kids.slice(1)).trim();
    return (
      <Figure
        src={first.props.src}
        alt={first.props.alt ?? ""}
        caption={caption || undefined}
        sizes="(min-width: 1024px) 720px, 100vw"
        className="my-10 rounded border border-line bg-surface p-3 sm:p-5"
      />
    );
  }
  return <p>{children}</p>;
}

/** Plain text of a heading's children, for the anchor id. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function H2({ children }: { children?: ReactNode }) {
  return <h2 id={headingId(textOf(children))}>{children}</h2>;
}

const components = {
  h2: H2,
  YouTube,
  img: StoryImage,
  a: StoryLink,
  p: StoryParagraph,
};

/** Story body. MDX compiled on the server with GFM and KaTeX. */
export function StoryMdx({ source }: { source: string }) {
  return (
    <MDXRemote
      source={source}
      components={components}
      options={{
        mdxOptions: {
          remarkPlugins: [remarkGfm, remarkMath],
          rehypePlugins: [rehypeKatex],
        },
      }}
    />
  );
}

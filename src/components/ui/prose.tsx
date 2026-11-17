import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ProseProps = {
  children: ReactNode;
  /** Element, default div. */
  as?: "div" | "article";
  className?: string;
};

/**
 * Long-form typography for Markdown and MDX output: headings, lists, tables, code,
 * blockquote, links, images. Styles live in src/styles/prose.css. Caps line length at 72ch.
 */
export function Prose({ children, as: Tag = "div", className }: ProseProps) {
  return <Tag className={cn("prose-ait", className)}>{children}</Tag>;
}

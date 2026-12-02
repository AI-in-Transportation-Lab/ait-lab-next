import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import type { BreadcrumbItem } from "@/lib/seo/jsonld";
import { cn } from "@/lib/cn";

type BreadcrumbsProps = {
  /** Trail below Home, from the top. The last item is the current page. Same shape as breadcrumbList(). */
  items: BreadcrumbItem[];
  className?: string;
};

/** Breadcrumb trail for detail pages. Home is added for you. Pair with a breadcrumbList JsonLd. */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const all = [{ name: "Home", path: "/" }, ...items];
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 meta">
        {all.map((item, i) => {
          const last = i === all.length - 1;
          return (
            <li key={item.path} className="flex min-w-0 items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="max-w-[40ch] truncate text-ink">
                  {item.name}
                </span>
              ) : (
                <Link
                  href={item.path}
                  className={cn(
                    "inline-flex min-h-6 items-center underline decoration-line-strong decoration-1 underline-offset-4",
                    "hover:text-ink hover:decoration-paint-ink hover:decoration-dashed hover:decoration-2",
                  )}
                >
                  {item.name}
                </Link>
              )}
              {last ? null : <CaretRight size={12} weight="bold" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

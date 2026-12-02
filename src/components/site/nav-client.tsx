"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MobileMenu } from "./mobile-menu";
import { ResearchMenu, navLinkClass } from "./research-menu";
import { ThemeToggle } from "./theme-toggle";
import { SiteSearch } from "@/components/search/site-search";
import { isActive, primaryLinks } from "./nav-data";

/** Interactive half of the header: desktop links, Research menu, theme toggle, mobile menu. */
export function NavClient() {
  const pathname = usePathname();
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
        <ResearchMenu pathname={pathname} />
        {primaryLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={navLinkClass}
            aria-current={isActive(pathname, l.href) ? "page" : undefined}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-1">
        <SiteSearch />
        <ThemeToggle className="max-lg:hidden" />
        <MobileMenu pathname={pathname} />
      </div>
    </>
  );
}

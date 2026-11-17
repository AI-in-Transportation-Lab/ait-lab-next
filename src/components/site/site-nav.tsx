import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./logo";
import { NavBlend } from "./nav-blend";
import { NavClient } from "./nav-client";
import { ScrollProgress } from "./scroll-progress";
import { navLinkClass } from "./research-menu";
import { primaryLinks } from "./nav-data";

/** Shown while the pathname resolves, so the header never jumps. Same links, no active state. */
function NavFallback() {
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
        <span className={navLinkClass}>Research</span>
        {primaryLinks.map((l) => (
          <Link key={l.href} href={l.href} className={navLinkClass}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="size-11 lg:hidden" />
    </>
  );
}

/**
 * Sticky site header, 64px, solid asphalt with a hairline (transparent over the home hero, see NavBlend). Logo at left, links at right, dashed yellow
 * scroll-progress line along the bottom edge. Server component; the interactive parts are in NavClient.
 */
export function SiteNav() {
  const bar = (
    <>
      <div className="relative mx-auto flex h-16 w-full max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="AIT Lab, home" className="mr-auto -ml-1 rounded px-1 py-2 text-ink">
          <Logo className="text-[18px]" />
        </Link>
        <Suspense fallback={<NavFallback />}>
          <NavClient />
        </Suspense>
      </div>
      <ScrollProgress />
    </>
  );
  // NavBlend reads the pathname. Until it is known (dynamic routes at build time) show the plain solid bar.
  return (
    <Suspense fallback={<header className="sticky top-0 z-40 border-b border-line bg-bg">{bar}</header>}>
      <NavBlend>{bar}</NavBlend>
    </Suspense>
  );
}

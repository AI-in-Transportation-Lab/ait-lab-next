/** Site-wide constants. One place to change the domain, name and contact. */

// The site's own address, for canonical URLs, the sitemap, social cards and structured data.
// 1. NEXT_PUBLIC_SITE_URL when set (the real domain).
// 2. On Vercel, the project's production domain, or else this deployment's own URL (both set by Vercel).
// 3. Otherwise the current public site.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const rawUrl =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : "https://ait-lab.vercel.app");

/**
 * Keep the whole site out of search engines (robots.txt disallows everything and every page says noindex).
 * Set SITE_NOINDEX=1 on trial or preview deployments so they never compete with the live site.
 */
export const siteNoindex = process.env.SITE_NOINDEX === "1";

/** Production origin, no trailing slash. Set NEXT_PUBLIC_SITE_URL to change it. */
export const siteUrl = rawUrl.replace(/\/+$/, "");

export const siteName = "AIT Lab";

export const orgName =
  "Artificial Intelligence in Transportation Lab, Texas State University";

export const universityName = "Texas State University";
export const universityUrl = "https://www.txstate.edu";

export const contactEmail = "subasish@txstate.edu";

export const siteDescription =
  "The Artificial Intelligence in Transportation Lab at Texas State University uses AI and statistics on transportation data to make the whole transportation system safer.";

export const address = {
  lines: [
    "Artificial Intelligence in Transportation Lab",
    "Roy F Mitte Building, Room 5246",
    "Texas State University",
    "San Marcos, TX 78666",
  ],
  street: "Roy F Mitte Building, Room 5246",
  locality: "San Marcos",
  region: "TX",
  postalCode: "78666",
  country: "US",
  mapUrl: "https://maps.app.goo.gl/pqQ6GK7BrV91L3pSA",
} as const;

export const socialLinks = [
  { name: "LinkedIn", href: "https://www.linkedin.com/in/subasishdas/" },
  { name: "X", href: "https://x.com/subasish_das" },
  { name: "GitHub", href: "https://github.com/AI-in-Transportation-Lab" },
  {
    name: "ResearchGate",
    href: "https://www.researchgate.net/profile/Subasish-Das",
  },
] as const;

/** Absolute URL for a site path. */
export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Copyright year, set by hand. The clock cannot be read in a server component
 * under Cache Components, so update this each January.
 */
export const copyrightYear = 2026;

/** Where visitors report a problem with the site: the repository's issue forms (.github/ISSUE_TEMPLATE). */
export const reportProblemUrl = "https://github.com/AI-in-Transportation-Lab/ait-lab-next/issues/new/choose";

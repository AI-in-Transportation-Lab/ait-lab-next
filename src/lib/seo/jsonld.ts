import { absoluteUrl, address, contactEmail, orgName, siteUrl, socialLinks, universityName, universityUrl } from "./site";

/** Plain JSON-LD node. Render with <JsonLd data={...} />. */
export type JsonLdNode = Record<string, unknown>;

const CONTEXT = "https://schema.org";

const orgRef = { "@id": `${siteUrl}/#organization` };

function clean<T extends JsonLdNode>(node: T): T {
  return Object.fromEntries(
    Object.entries(node).filter(([, v]) => v !== undefined && v !== null && v !== ""),
  ) as T;
}

/** Sitewide ResearchOrganization. Rendered once in the root layout. */
export function organization(): JsonLdNode {
  return {
    "@context": CONTEXT,
    "@type": "ResearchOrganization",
    "@id": `${siteUrl}/#organization`,
    name: orgName,
    alternateName: "AIT Lab",
    url: siteUrl,
    email: contactEmail,
    parentOrganization: { "@type": "CollegeOrUniversity", name: universityName, url: universityUrl },
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      addressLocality: address.locality,
      addressRegion: address.region,
      postalCode: address.postalCode,
      addressCountry: address.country,
    },
    sameAs: socialLinks.map((s) => s.href),
  };
}

export function person(p: {
  name: string;
  path?: string;
  jobTitle?: string;
  image?: string;
  email?: string;
  description?: string;
  sameAs?: string[];
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "Person",
    name: p.name,
    url: p.path ? absoluteUrl(p.path) : undefined,
    jobTitle: p.jobTitle,
    image: p.image ? absoluteUrl(p.image) : undefined,
    email: p.email,
    description: p.description,
    sameAs: p.sameAs?.length ? p.sameAs : undefined,
    worksFor: orgRef,
  });
}

export function researchProject(p: {
  name: string;
  path: string;
  description?: string;
  /** Sponsor name, for funder. */
  sponsor?: string;
  startDate?: string;
  endDate?: string;
  identifier?: string;
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "ResearchProject",
    name: p.name,
    url: absoluteUrl(p.path),
    description: p.description,
    identifier: p.identifier,
    startDate: p.startDate,
    endDate: p.endDate,
    funder: p.sponsor ? { "@type": "Organization", name: p.sponsor } : undefined,
    sponsor: p.sponsor ? { "@type": "Organization", name: p.sponsor } : undefined,
    parentOrganization: orgRef,
  });
}

export function softwareApplication(a: {
  name: string;
  url: string;
  description?: string;
  image?: string;
  applicationCategory?: string;
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "SoftwareApplication",
    name: a.name,
    url: a.url,
    description: a.description,
    image: a.image ? absoluteUrl(a.image) : undefined,
    applicationCategory: a.applicationCategory ?? "WebApplication",
    operatingSystem: "Any",
    publisher: orgRef,
  });
}

export function scholarlyArticle(a: {
  headline: string;
  path: string;
  description?: string;
  authors?: string[];
  datePublished?: string;
  image?: string;
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "ScholarlyArticle",
    headline: a.headline,
    url: absoluteUrl(a.path),
    mainEntityOfPage: absoluteUrl(a.path),
    description: a.description,
    author: a.authors?.map((name) => ({ "@type": "Person", name })),
    datePublished: a.datePublished,
    image: a.image ? absoluteUrl(a.image) : undefined,
    publisher: orgRef,
  });
}

export function newsArticle(a: {
  headline: string;
  path: string;
  description?: string;
  datePublished?: string;
  dateModified?: string;
  image?: string;
  authors?: string[];
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "NewsArticle",
    headline: a.headline,
    url: absoluteUrl(a.path),
    mainEntityOfPage: absoluteUrl(a.path),
    description: a.description,
    datePublished: a.datePublished,
    dateModified: a.dateModified ?? a.datePublished,
    image: a.image ? absoluteUrl(a.image) : undefined,
    author: a.authors?.length
      ? a.authors.map((name) => ({ "@type": "Person", name }))
      : orgRef,
    publisher: orgRef,
  });
}

export function course(c: {
  name: string;
  path: string;
  description?: string;
  courseCode?: string;
}): JsonLdNode {
  return clean({
    "@context": CONTEXT,
    "@type": "Course",
    name: c.name,
    url: absoluteUrl(c.path),
    description: c.description ?? c.name,
    courseCode: c.courseCode,
    provider: { "@type": "CollegeOrUniversity", name: universityName },
  });
}

export type BreadcrumbItem = { name: string; path: string };

/** Items from the top: [{ name: "Projects", path: "/projects" }, { name: "0-7301", path: "/projects/0-7301" }]. Home is added for you. */
export function breadcrumbList(items: BreadcrumbItem[]): JsonLdNode {
  const all = [{ name: "Home", path: "/" }, ...items];
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: all.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

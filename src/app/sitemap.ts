import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { getProjectSlugs } from "@/lib/data/projects";
import { getStorySlugs } from "@/lib/data/stories";
import { getNewsSlugs } from "@/lib/data/news";
import { getPersonSlugs } from "@/lib/data/team";

/** Static routes from PLAN section 7. Order is the priority order. */
const staticRoutes: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/research", priority: 0.9 },
  { path: "/projects", priority: 0.9 },
  { path: "/tools", priority: 0.8 },
  { path: "/publications", priority: 0.8 },
  { path: "/story", priority: 0.7 },
  { path: "/theses", priority: 0.6 },
  { path: "/team", priority: 0.7 },
  { path: "/about", priority: 0.7 },
  { path: "/courses", priority: 0.6 },
  { path: "/news", priority: 0.7 },
  { path: "/reports", priority: 0.5 },
  { path: "/books", priority: 0.6 },
  { path: "/trbam2027", priority: 0.6 },
  { path: "/trbam2026", priority: 0.5 },
  { path: "/credits", priority: 0.2 },
  { path: "/brand", priority: 0.2 },
];

// No lastModified: reading the clock in a server module is not allowed under Cache Components.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, stories, news, people] = await Promise.all([
    getProjectSlugs(),
    getStorySlugs(),
    getNewsSlugs(),
    getPersonSlugs(),
  ]);

  return [
    ...staticRoutes.map((r) => ({ url: absoluteUrl(r.path), priority: r.priority })),
    ...projects.map((s) => ({ url: absoluteUrl(`/projects/${s}`), priority: 0.6 })),
    ...stories.map((s) => ({ url: absoluteUrl(`/story/${s}`), priority: 0.5 })),
    ...people.map((s) => ({ url: absoluteUrl(`/team/${s}`), priority: 0.5 })),
    ...news.map((s) => ({ url: absoluteUrl(`/news/${s}`), priority: 0.5 })),
  ];
}

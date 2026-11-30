/** Navigation structure. Single source for the desktop nav, mobile menu and footer. */

export type NavLink = { label: string; href: string };

export const researchMenu: NavLink[] = [
  { label: "Research overview", href: "/research" },
  { label: "Paper stories", href: "/story" },
  { label: "Books", href: "/books" },
  { label: "Theses", href: "/theses" },
  { label: "Courses", href: "/courses" },
];

/** Second group in the Research menu and the mobile menu, below a divider. Points at the /reports index. */
export const resourcesMenu: NavLink[] = [
  { label: "Annual reports", href: "/reports" },
  { label: "TRBAM 2027 schedule", href: "/trbam2027" },
  { label: "Conference schedules", href: "/reports#schedules" },
];

/** Links that sit beside the Research menu, in order. */
export const primaryLinks: NavLink[] = [
  { label: "Projects", href: "/projects" },
  { label: "Tools", href: "/tools" },
  { label: "Publications", href: "/publications" },
  { label: "Team", href: "/team" },
  { label: "News", href: "/news" },
];

/** True when pathname is the link or inside it. "/" matches only itself. */
export function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function researchActive(pathname: string | null): boolean {
  return [...researchMenu, ...resourcesMenu].some((l) => isActive(pathname, l.href.split("#")[0]));
}

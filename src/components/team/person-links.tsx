import type { ComponentType } from "react";
import { EnvelopeSimple, GithubLogo, LinkedinLogo, XLogo } from "@phosphor-icons/react/dist/ssr";
import { GoogleScholarIcon, OrcidIcon, ResearchGateIcon } from "@/components/ui/brand-icon";
import type { Person } from "@/lib/data/team";
import { cn } from "@/lib/cn";

type IconType = ComponentType<{ size?: number; "aria-hidden"?: "true" | boolean; className?: string }>;

export type PersonLink = { key: string; label: string; href: string; Icon: IconType; external: boolean };

/** http(s) URL that parses, or undefined. */
export function safeHttpUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

/** ORCID URLs must be https://orcid.org/0000-0000-0000-0000. Anything else is dropped. */
function safeOrcid(value: string | undefined): string | undefined {
  const href = safeHttpUrl(value);
  if (!href) return undefined;
  const u = new URL(href);
  if (u.hostname !== "orcid.org" && u.hostname !== "www.orcid.org") return undefined;
  return /^\/\d{4}-\d{4}-\d{4}-\d{3}[\dX]\/?$/.test(u.pathname) && !u.search ? href : undefined;
}

function safeEmail(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const v = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : undefined;
}

/** Profile links with malformed URLs removed. Order is the order they render in. */
export function getPersonLinks(p: Person): PersonLink[] {
  const out: PersonLink[] = [];
  const email = safeEmail(p.email);
  if (email) out.push({ key: "email", label: "Email", href: `mailto:${email}`, Icon: EnvelopeSimple, external: false });
  const add = (key: string, label: string, raw: string | undefined, Icon: IconType, check = safeHttpUrl) => {
    const href = check(raw);
    if (href) out.push({ key, label, href, Icon, external: true });
  };
  add("linkedin", "LinkedIn", p.linkedin, LinkedinLogo);
  add("scholar", "Google Scholar", p.googleScholar, GoogleScholarIcon);
  add("researchgate", "ResearchGate", p.researchGate, ResearchGateIcon);
  add("orcid", "ORCID", p.orcid, OrcidIcon, safeOrcid);
  add("github", "GitHub", p.github, GithubLogo);
  add("x", "X", p.twitter, XLogo);
  return out;
}

export function getPersonWebsites(p: Person): string[] {
  return p.websites.map(safeHttpUrl).filter((u): u is string => Boolean(u));
}

/** Icon-only row for the feature block. Each link is a 44px target with an accessible name. */
export function PersonLinkIcons({ person, className }: { person: Person; className?: string }) {
  const links = getPersonLinks(person);
  if (!links.length) return null;
  return (
    <ul className={cn("relative z-10 -mx-2 flex flex-wrap", className)} aria-label={`Links for ${person.name}`}>
      {links.map(({ key, label, href, Icon, external }) => (
        <li key={key}>
          <a
            href={href}
            aria-label={`${label}, ${person.name}${external ? " (opens in a new tab)" : ""}`}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="inline-flex size-11 items-center justify-center rounded text-ink-2 transition-colors duration-150 ease-road hover:bg-line hover:text-ink active:translate-y-px"
          >
            <Icon size={20} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * Card link row: always one line. A container query hides whole icons that do not fit
 * (the person page has every link), so the row never wraps or clips an icon. The wrapper
 * keeps the row height when a person has no links, so rows across a grid line up.
 */
export function PersonLinkRow({ person }: { person: Person }) {
  const links = getPersonLinks(person);
  return (
    <div className="@container -ml-2.5 mt-auto h-10 pt-0">
      {links.length ? (
        <ul
          className={cn(
            "relative z-10 flex h-10 flex-nowrap",
            "@max-[259px]:[&>li:nth-child(n+7)]:hidden @max-[219px]:[&>li:nth-child(n+6)]:hidden",
            "@max-[179px]:[&>li:nth-child(n+5)]:hidden @max-[139px]:[&>li:nth-child(n+4)]:hidden",
          )}
          aria-label={`Links for ${person.name}`}
        >
          {links.map(({ key, label, href, Icon, external }) => (
            <li key={key} className="shrink-0">
              <a
                href={href}
                aria-label={`${label}, ${person.name}${external ? " (opens in a new tab)" : ""}`}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="inline-flex size-10 items-center justify-center rounded text-ink-2 transition-colors duration-150 ease-road hover:bg-line hover:text-ink active:translate-y-px"
              >
                <Icon size={20} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

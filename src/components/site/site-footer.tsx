import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "./logo";
import { cn } from "@/lib/cn";
import { isFileHref } from "@/lib/links";
import { address, contactEmail, copyrightYear, socialLinks, universityName, universityUrl } from "@/lib/seo/site";
import { getAnnualReports, getEventSchedules } from "@/lib/data/resources";
import { researchMenu, primaryLinks } from "./nav-data";

/** How many reports and schedules the footer sign lists before pointing at /reports for the rest. */
const SHOWN = 3;

const research = [
  researchMenu[0],
  ...primaryLinks.filter((l) => ["/projects", "/tools", "/publications"].includes(l.href)),
  researchMenu.find((l) => l.href === "/story")!,
];
const lab = [
  ...primaryLinks.filter((l) => ["/team", "/news"].includes(l.href)),
  ...researchMenu.filter((l) => ["/theses", "/courses"].includes(l.href)),
  { label: "About", href: "/about" },
];

const asphalt = "bg-[#2b2e33] dark:bg-[#060708]";
const chalk = "text-[#f3f2ed]";

const signLink =
  "group/link -mx-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded px-3 py-1 text-[15px] font-medium text-sign-ink " +
  "underline decoration-transparent decoration-2 underline-offset-4 transition-[background-color,text-decoration-color] duration-150 ease-road " +
  "hover:bg-sign-hover hover:decoration-sign-ink hover:[text-decoration-style:dashed] active:bg-sign-hover";

/** One overhead guide sign: green panel, white inset border, destination title with an arrow, links inside. */
function Sign({ title, label, children, last }: { title: string; label: string; children: ReactNode; last?: ReactNode }) {
  return (
    <nav aria-label={label} className="relative pt-7 md:pt-9">
      {/* Two hangers tie the sign to the gantry beam. */}
      <span aria-hidden="true" className="absolute inset-x-0 top-0 hidden h-9 md:block">
        <span className="absolute left-[18%] top-0 h-full w-2 bg-line-strong" />
        <span className="absolute right-[18%] top-0 h-full w-2 bg-line-strong" />
      </span>
      <div
        className={cn(
          "relative h-full rounded-sign bg-sign px-6 py-6 text-sign-ink md:px-7 md:py-7",
          "before:pointer-events-none before:absolute before:inset-2 before:rounded-[8px] before:border-2 before:border-sign-ink before:content-['']",
        )}
      >
        <div className="relative flex h-full flex-col">
          <div className="flex items-center justify-between gap-4">
            <h2 className="type-h3 text-sign-ink">{title}</h2>
            <ArrowRight size={32} weight="bold" aria-hidden="true" className="shrink-0" />
          </div>
          <ul className="mt-3">{children}</ul>
          {last ? <ul className="mt-auto border-t-2 border-dashed border-sign-ink/50 pt-2">{last}</ul> : null}
        </div>
      </div>
    </nav>
  );
}

function SignItem({ href, children, meta }: { href: string; children: ReactNode; meta?: string }) {
  const content = (
    <>
      <span>{children}</span>
      {meta ? <span className="font-mono text-meta tabular text-sign-ink/90">{meta}</span> : null}
    </>
  );
  return (
    <li>
      {isFileHref(href) ? (
        <a href={href} className={signLink}>
          {content}
        </a>
      ) : (
        <Link href={href} className={signLink}>
          {content}
        </Link>
      )}
    </li>
  );
}

const edgeLink =
  "inline-flex min-h-11 items-center gap-1 text-ink-2 underline decoration-transparent decoration-2 underline-offset-4 " +
  "transition-[color,text-decoration-color] duration-150 ease-road hover:text-ink hover:decoration-paint-ink hover:[text-decoration-style:dashed] active:text-ink";

/**
 * Footer in the highway-at-night world. From top: a gantry beam with three guide signs hanging from it
 * (Research, The lab, Reports and events, the last one fed by src/data/resources.json), a stretch of asphalt
 * carrying the display line "Write to the lab" over a dashed lane line, with the email and a roadside sign
 * for the address, and a shoulder strip with the copyright and social links.
 */
export function SiteFooter() {
  const reports = getAnnualReports();
  const schedules = getEventSchedules();
  const [, ...rest] = address.lines;
  const lead = rest[0];
  const tail = rest.slice(1);

  return (
    <footer className="mt-24 bg-surface">
      {/* Gantry */}
      <div className="relative pt-12 md:pt-16">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-12 hidden h-2.5 bg-line-strong md:top-16 md:block"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0 22px, rgb(0 0 0 / 0.28) 22px 24px)" }}
        />
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-14 sm:px-6 md:pb-20 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3 md:gap-5 lg:gap-8">
            <Sign title="Research" label="Research">
              {research.map((l) => (
                <SignItem key={l.href} href={l.href}>
                  {l.label}
                </SignItem>
              ))}
            </Sign>
            <Sign title="The lab" label="The lab">
              {lab.map((l) => (
                <SignItem key={l.href} href={l.href}>
                  {l.label}
                </SignItem>
              ))}
            </Sign>
            <Sign
              title="Reports and events"
              label="Reports and events"
              last={<SignItem href="/reports">All reports and events</SignItem>}
            >
              {reports.slice(0, SHOWN).map((r) => (
                <SignItem key={r.year} href={r.href} meta={`PDF${r.sizeLabel ? `, ${r.sizeLabel}` : ""}`}>
                  Annual report {r.year}
                </SignItem>
              ))}
              {schedules.slice(0, SHOWN).map((s) => (
                <SignItem key={s.href} href={s.href}>
                  {s.shortName} schedule
                </SignItem>
              ))}
            </Sign>
          </div>
        </div>
      </div>

      {/* Road */}
      <div className={cn("group/road relative overflow-hidden", asphalt, chalk)}>
        <span aria-hidden="true" className="absolute inset-x-0 top-3 h-[3px] bg-[#f3f2ed]/70" />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-3 h-[3px] bg-[#f3f2ed]/70" />
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-14 sm:px-6 md:pt-20 lg:px-8">
          <a
            href={`mailto:${contactEmail}`}
            aria-label={`Write to the lab, ${contactEmail}`}
            className="group/write block rounded font-display text-[clamp(5rem,1.1rem+13.5vw,14rem)] font-bold leading-[0.86] tracking-[-0.01em] text-[#f3f2ed] [text-wrap:balance] transition-colors duration-150 ease-road hover:text-paint focus-visible:text-paint focus-visible:outline-[#f3f2ed]"
          >
            Write to the lab
            <ArrowUpRight
              aria-hidden="true"
              weight="bold"
              className="ml-[0.08em] inline-block size-[0.55em] align-baseline transition-transform duration-150 ease-road group-hover/write:-translate-y-1 group-hover/write:translate-x-1 motion-reduce:transition-none"
            />
          </a>
        </div>
        {/* Lane line: the dashes slide one stretch when the road is hovered or focused. */}
        <div
          aria-hidden="true"
          className="h-1 w-full transition-[background-position] duration-1000 ease-out [background-image:linear-gradient(90deg,#ffc72c_0_36px,transparent_36px_68px)] [background-size:68px_4px] group-focus-within/road:[background-position:136px_0] group-hover/road:[background-position:136px_0] motion-reduce:transition-none"
        />
        <div className="mx-auto grid w-full max-w-[1440px] gap-x-10 gap-y-8 px-4 pb-16 pt-10 sm:px-6 md:pb-20 lg:grid-cols-12 lg:items-center lg:px-8">
          <a
            href={`mailto:${contactEmail}`}
            className="w-fit rounded py-2 font-display text-[clamp(1.75rem,1.2rem+2.2vw,2.75rem)] font-semibold leading-none text-[#f3f2ed] underline decoration-[#f3f2ed]/40 decoration-2 underline-offset-[0.2em] transition-[text-decoration-color,color] duration-150 ease-road hover:text-paint hover:decoration-paint focus-visible:outline-[#f3f2ed] lg:col-span-5 [overflow-wrap:anywhere]"
          >
            {contactEmail}
          </a>
          {/* Roadside sign: the whole sign opens the map. */}
          <a
            href={address.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "group/map relative block rounded-sign bg-sign px-6 py-6 text-sign-ink transition-colors duration-150 ease-road hover:bg-sign-hover sm:px-8 lg:col-span-6 lg:col-start-7 xl:col-span-5 xl:col-start-8",
              "before:pointer-events-none before:absolute before:inset-2 before:rounded-[8px] before:border-2 before:border-sign-ink before:content-['']",
              "focus-visible:outline-[#f3f2ed]",
            )}
          >
            <span className="relative flex items-start justify-between gap-5">
              <span className="block min-w-0">
                <span className="block type-card text-sign-ink [text-wrap:balance]">{lead}</span>
                <span className="mt-2 block font-medium text-sign-ink">
                  {tail.map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                </span>
              </span>
              <ArrowUpRight
                size={36}
                weight="bold"
                aria-hidden="true"
                className="shrink-0 transition-transform duration-150 ease-road group-hover/map:-translate-y-0.5 group-hover/map:translate-x-0.5 motion-reduce:transition-none"
              />
            </span>
            <span className="sr-only">
              {address.lines[0]}, on the map (opens in a new tab)
            </span>
          </a>
        </div>
      </div>

      {/* Shoulder */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link href="/" aria-label="AIT Lab, home" className="inline-flex min-h-11 items-center rounded text-ink">
            <Logo className="text-[18px]" />
          </Link>
          <p className="meta">
            &copy; {copyrightYear} AIT Lab,{" "}
            <a
              href={universityUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap underline decoration-line-strong underline-offset-2 transition-colors duration-150 ease-road hover:text-ink hover:decoration-paint-ink"
            >
              {universityName}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
        <nav aria-label="Social">
          <ul className="flex flex-wrap gap-x-5">
            {socialLinks.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className={cn(edgeLink, "font-mono text-meta")}>
                  {s.name}
                  <ArrowUpRight size={12} weight="bold" aria-hidden="true" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {/* /credits carries the attribution the CC BY 3.0 models in the home scene require (public/models/LICENSE.md). */}
        <p className="meta w-full text-ink-3">
          Designed and built by{" "}
          <a
            href="https://gaurabchhetri.com.np"
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap underline decoration-line-strong underline-offset-2 transition-colors duration-150 ease-road hover:text-ink hover:decoration-paint-ink"
          >
            Gaurab Chhetri
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <Link
            href="/credits"
            className="whitespace-nowrap underline decoration-line-strong underline-offset-2 transition-colors duration-150 ease-road hover:text-ink hover:decoration-paint-ink"
          >
            3D credits
          </Link>
        </p>
      </div>
    </footer>
  );
}

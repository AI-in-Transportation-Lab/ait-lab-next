import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/container";
import { GuideSign } from "@/components/ui/guide-sign";
import { RouteShield } from "@/components/ui/route-shield";
import { Section } from "@/components/ui/section";
import { Centerline } from "@/components/ui/centerline";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const sections = [
  { label: "Research", href: "/research", note: "Research areas and paper stories" },
  { label: "Projects", href: "/projects", note: "Funded and completed projects" },
  { label: "Tools", href: "/tools", note: "Software and datasets we maintain" },
  { label: "Publications", href: "/publications", note: "Papers, reports and books" },
  { label: "Team", href: "/team", note: "Faculty, students and alumni" },
  { label: "News", href: "/news", note: "Funding, papers and achievements" },
];

export default function NotFound() {
  return (
    <>
      <header className="pt-12 md:pt-20">
        <Container>
          <div className="grid gap-x-12 gap-y-10 pb-10 md:pb-14 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <RouteShield number="404" size="lg" />
              <h1 className="mt-8 type-hero text-ink">Page not found</h1>
              <p className="mt-6 max-w-[52ch] type-lead">
                The address may be mistyped, or the page may have moved. Use the home page or one of the sections below.
              </p>
            </div>
            <div className="lg:col-span-4">
              <GuideSign href="/" title="Home page" arrow="right" size="md">
                Back to the start
              </GuideSign>
            </div>
          </div>
          <Centerline />
        </Container>
      </header>
      <Section spacing="page" labelledBy="nf-sections-h2">
        <Container>
          <h2 id="nf-sections-h2" className="type-h3 text-ink">
            Main sections
          </h2>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((s) => (
              <li key={s.href} className="border-t border-line">
                <Link
                  href={s.href}
                  className="group -mx-3 flex min-h-24 items-center justify-between gap-4 rounded px-3 py-5 transition-colors duration-150 ease-road hover:bg-surface"
                >
                  <span className="min-w-0">
                    <span className="block type-h3 text-ink underline decoration-transparent decoration-[3px] underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover:decoration-paint-ink">
                      {s.label}
                    </span>
                    <span className="mt-1 block text-small text-ink-2">{s.note}</span>
                  </span>
                  <ArrowRight
                    size={28}
                    weight="bold"
                    aria-hidden="true"
                    className="shrink-0 text-ink-2 transition-transform duration-150 ease-road group-hover:translate-x-0.5 group-hover:text-ink"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>
    </>
  );
}

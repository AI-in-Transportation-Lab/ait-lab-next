import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { Figure } from "@/components/ui/figure";
import { JsonLd } from "@/components/ui/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Centerline } from "@/components/ui/centerline";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { PersonLinkIcons, getPersonLinks, getPersonWebsites } from "@/components/team/person-links";
import { WorkWithLab } from "@/components/about/work-with-lab";
import { CareerTimeline } from "@/components/about/career-timeline";
import { StudentChapters } from "@/components/about/student-chapters";
import { interview, ownWords, pullQuote } from "@/components/about/content";
import { getBooks, getPublishedBooks } from "@/lib/data/books";
import { publicFileSize } from "@/components/theses/file-size";
import { getDirector } from "@/lib/data/team";
import { breadcrumbList, person } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { ArrowUpRight, DownloadSimple } from "@phosphor-icons/react/dist/ssr";

export const metadata: Metadata = buildMetadata({
  title: "About Dr. Das",
  description:
    "Subasish Das directs the AIT Lab at Texas State University and works on roadway safety with AI and statistics. Read his story, an interview and his books.",
  path: "/about",
});

export default function AboutPage() {
  const d = getDirector();
  const cvSize = publicFileSize("/DasCV.pdf");
  const links = getPersonLinks(d);
  const sameAs = [...links.filter((l) => l.external).map((l) => l.href), ...getPersonWebsites(d)];
  const crumbs = [{ name: "About", path: "/about" }];

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList(crumbs),
          person({
            name: d.name,
            path: "/about",
            jobTitle: "Director, AIT Lab, and Associate Professor of Civil Engineering",
            image: "/images/das.webp",
            description: d.bio,
            sameAs,
          }),
        ]}
      />

      <header className="pt-12 md:pt-20">
        <Container>
          <Breadcrumbs items={crumbs} className="mb-8" />
          <div className="grid gap-x-12 gap-y-8 pb-10 md:pb-14 lg:grid-cols-12 lg:items-end">
            <Figure
              src="/images/das.webp"
              alt="Portrait of Subasish Das"
              sizes="(min-width: 1024px) 520px, (min-width: 640px) 440px, 100vw"
              priority
              className="aspect-[4/5] w-full max-w-[28rem] overflow-hidden rounded lg:col-span-4 lg:max-w-none"
              imageClassName="h-full! w-full object-cover object-[50%_12%]"
            />
            <div className="min-w-0 lg:col-span-8">
              <h1 className="type-h1 text-ink">Subasish Das, Ph.D., P.E.</h1>
              <p className="mt-5 max-w-[34ch] type-lead">
                Director of AIT Lab, Associate Professor at Texas State University and a licensed professional engineer (P.E.)
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button
                  href="/DasCV.pdf"
                  iconStart={<DownloadSimple size={20} weight="bold" aria-hidden="true" />}
                >
                  Curriculum vitae (PDF{cvSize ? `, ${cvSize}` : ""})
                </Button>
                <PersonLinkIcons person={d} />
              </div>
            </div>
          </div>
          <Centerline />
        </Container>
      </header>

      <Section spacing="page" labelledBy="bio-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
            <h2 id="bio-h2" className="type-h2 text-ink lg:col-span-4">
              In his own words
            </h2>
            <div className="min-w-0 space-y-5 lg:col-span-8">
              {ownWords.map((t, i) => (
                <p
                  key={t}
                  className={
                    i === 0
                      ? "max-w-[44ch] text-[1.25rem] leading-[1.5] text-ink sm:text-[1.5rem] [text-wrap:pretty]"
                      : "max-w-[68ch] text-body text-ink-2"
                  }
                >
                  {t}
                </p>
              ))}
            </div>
          </div>
          <div className="mt-14 grid gap-x-12 gap-y-6 border-t border-line pt-14 lg:grid-cols-12">
            <h2 className="type-h2 text-ink lg:col-span-4">Biography</h2>
            <div className="min-w-0 lg:col-span-8">
              <div className="max-w-[68ch] space-y-5">
                {d.bio
                  .split(/\n{2,}/)
                  .filter((t) => t.trim())
                  .map((t) => (
                    <p key={t.slice(0, 40)} className="text-body leading-relaxed text-ink [text-wrap:pretty]">
                      {t}
                    </p>
                  ))}
              </div>
            </div>
          </div>
          <div className="mt-14 grid gap-x-12 gap-y-6 border-t border-line pt-14 lg:grid-cols-12">
            <h2 id="career-h2" className="type-h2 text-ink lg:col-span-4">
              Career
            </h2>
            <div className="min-w-0 lg:col-span-8">
              <CareerTimeline />
            </div>
          </div>
        </Container>
      </Section>

      <Section spacing="page" tone="surface" labelledBy="interview-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h2 id="interview-h2" className="type-h2 text-ink">
                Traffic Technology International interview
              </h2>
              <Reveal>
                <figure className="mt-10 border-l-[6px] border-paint pl-6 sm:pl-10">
                  <blockquote className="type-h2-md text-ink">
                    <p>{pullQuote}</p>
                  </blockquote>
                  <figcaption className="mt-5 meta">
                    Subasish Das, Traffic Technology International, {interview.issueLabel}
                  </figcaption>
                </figure>
              </Reveal>
              <p className="mt-12 max-w-[68ch] text-body text-ink-2">
                {interview.before}{" "}
                <TextLink href={interview.issueUrl}>{interview.issueLabel}</TextLink> {interview.after}
              </p>
              {interview.questions.map((q) => (
                <div key={q.q} className="mt-10 max-w-[68ch] border-t border-line pt-8">
                  <h3 className="type-card text-ink">{q.q}</h3>
                  <p className="mt-3 text-body text-ink">{q.a}</p>
                </div>
              ))}
            </div>
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <Figure
                  src="/images/das_fea1.webp"
                  alt="Magazine page headed AI in crash prediction, with a portrait of Subasish Das and a pull quote about predicting daytime and nighttime crashes"
                  sizes="(min-width: 1024px) 420px, 100vw"
                  className="max-w-sm lg:max-w-none"
                />
              </div>
            </div>
          </div>
        </Container>
      </Section>

      <Section spacing="page" labelledBy="books-h2">
        <Container>
          <h2 id="books-h2" className="type-h2 text-ink">
            Books
          </h2>
          <ul className="mt-10 grid gap-x-8 gap-y-14 md:grid-cols-2">
            {getPublishedBooks().map((b) => (
              <li key={b.href} className="flex min-w-0 flex-col">
                <Figure
                  src={b.spread ?? b.cover ?? ""}
                  alt={`Cover of ${b.title}`}
                  sizes="(min-width: 1440px) 680px, (min-width: 768px) 48vw, 100vw"
                  className="aspect-[1302/924] overflow-hidden rounded"
                  imageClassName="h-full! w-full object-cover"
                />
                <h3 className="mt-6 type-h3 text-ink clamp-2 [text-wrap:balance]">{b.fullTitle}</h3>
                <p className="mt-3 text-body text-ink-2">{b.authorLine}</p>
                <p className="meta mt-1">{b.publisher}, {b.year}</p>
                <div className="mt-6">
                  <Button
                    href={b.href}
                    variant="secondary"
                    iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
                    aria-label={`${b.title} at ${b.store}`}
                  >
                    {`View at ${b.store}`}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <TextLink href="/books" className="mt-12 inline-flex text-body">
            {`All ${getBooks().length} books, including the ${getBooks().length - getPublishedBooks().length} in development`}
          </TextLink>
        </Container>
      </Section>

      <StudentChapters id="student-chapters" rule />

      <WorkWithLab />
    </>
  );
}

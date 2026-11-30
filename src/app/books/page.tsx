import type { Metadata } from "next";
import { BigStat } from "@/components/ui/big-stat";
import { Card, CardMedia } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { GuideSign } from "@/components/ui/guide-sign";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BookCover } from "@/components/books/book-cover";
import { BookEntry } from "@/components/books/book-entry";
import { getBooksInDevelopment, getPublishedBooks } from "@/lib/data/books";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { absoluteUrl } from "@/lib/seo/site";

export const metadata: Metadata = buildMetadata({
  title: "Books",
  description:
    "Books by Subasish Das, director of the AIT Lab: AI in highway safety, urban human mobility, and four more on AI in civil and highway engineering and human-computer interaction in roadway safety.",
  path: "/books",
});

export default function BooksPage() {
  const published = getPublishedBooks();
  const upcoming = getBooksInDevelopment();
  const total = published.length + upcoming.length;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "Books", path: "/books" }]),
          ...[...published, ...upcoming].map((b) => ({
            "@context": "https://schema.org",
            "@type": "Book",
            name: b.fullTitle,
            author: b.editors ? undefined : b.authors.map((name) => ({ "@type": "Person", name })),
            editor: b.editors ? b.authors.map((name) => ({ "@type": "Person", name })) : undefined,
            publisher: { "@type": "Organization", name: b.publisher },
            ...(b.status === "published" ? { datePublished: String(b.year) } : {}),
            ...(b.href ? { sameAs: b.href } : {}),
            url: absoluteUrl(`/books#${b.slug}`),
          })),
        ]}
      />
      <PageHeader
        title="Books"
        intro="Books written and edited by Dr. Das on AI, roadway safety and mobility. Two are in print and four more are on the way with Elsevier and CRC Press."
        meta={
          <BigStat
            size="md"
            value={total}
            label="books"
            source={`${published.length} published, ${upcoming.length} in development`}
          />
        }
      />

      <Section spacing="page" labelledBy="published-h2">
        <Container>
          <h2 id="published-h2" className="type-h2 mb-12 text-ink md:mb-16">
            In print
          </h2>
          {published.map((b, i) => (
            <BookEntry key={b.slug} book={b} priority={i === 0} />
          ))}
        </Container>
      </Section>

      <Section spacing="page" rule labelledBy="upcoming-h2">
        <Container>
          <div className="max-w-[48rem]">
            <h2 id="upcoming-h2" className="type-h2 text-ink">
              In development
            </h2>
            <p className="type-lead mt-5 max-w-[52ch]">
              Expected in {Math.min(...upcoming.map((b) => b.year))}. Covers and order links will follow when the
              publishers release them.
            </p>
          </div>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {upcoming.map((b) => (
              <Card
                key={b.slug}
                as="li"
                media={<CardMedia aspect="4/5" fallback={<BookCover book={b} />} />}
              >
                <div id={b.slug} className="flex h-full scroll-mt-24 flex-col">
                  {/* The cover above shows the title; screen readers get it here. */}
                  <h3 className="sr-only">{b.fullTitle}</h3>
                  {b.subtitle ? <p aria-hidden="true" className="text-body text-ink-2">{b.subtitle}</p> : null}
                  <p className="meta mt-auto pt-6">
                    {b.publisher}, {b.place}
                    <span className="block">{b.statusNote}</span>
                  </p>
                </div>
              </Card>
            ))}
          </ul>
        </Container>
      </Section>

      <Section spacing="page">
        <Container>
          <GuideSign
            href="/about"
            arrow="right"
            size="lg"
            titleAs="h2"
            className="max-sm:px-6 max-sm:py-8 max-sm:[&_h2]:text-[1.75rem] max-sm:[&_svg]:size-9"
            title="About the author"
          >
            Subasish Das directs the AIT Lab at Texas State University.
          </GuideSign>
        </Container>
      </Section>
    </>
  );
}

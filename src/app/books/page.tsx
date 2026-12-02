import type { Metadata } from "next";
import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { GuideSign } from "@/components/ui/guide-sign";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BookEntry } from "@/components/books/book-entry";
import { Shelf } from "@/components/books/shelf";
import { UpcomingEntry } from "@/components/books/upcoming-entry";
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
  const all = [...published, ...upcoming];
  // Shelved as on a real shelf: oldest on the left.
  const shelved = [...published].reverse().concat(upcoming);
  const due = Math.min(...upcoming.map((b) => b.year));

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "Books", path: "/books" }]),
          ...all.map((b) => ({
            "@context": "https://schema.org",
            "@type": "Book",
            name: b.fullTitle,
            author: b.editors ? undefined : b.authors.map((name) => ({ "@type": "Person", name })),
            editor: b.editors ? b.authors.map((name) => ({ "@type": "Person", name })) : undefined,
            publisher: { "@type": "Organization", name: b.publisher },
            ...(b.status === "published" ? { datePublished: String(b.year) } : {}),
            ...(b.isbn ? { isbn: b.isbn } : {}),
            ...(b.description ? { description: b.description } : {}),
            ...(b.cover ? { image: absoluteUrl(b.cover) } : {}),
            ...(b.href ? { sameAs: b.href } : {}),
            url: absoluteUrl(`/books#${b.slug}`),
          })),
        ]}
      />
      <PageHeader
        title="Books"
        intro={`Books written and edited by Dr. Das on AI, roadway safety and mobility. Two are in print and four more are due in ${due} from Elsevier and CRC Press.`}
      />

      <Section spacing="none" className="pb-16 pt-10 md:pb-24 md:pt-12">
        <Container>
          <Shelf
            books={shelved}
            summary={
              <BigStat
                size="lg"
                value={all.length}
                label="books on the shelf"
                source={`${published.length} in print, ${upcoming.length} due in ${due}`}
              />
            }
          />
        </Container>
      </Section>

      <Section spacing="page" rule labelledBy="published-h2">
        <Container>
          <h2 id="published-h2" className="type-h2 mb-12 text-ink md:mb-16">
            In print
          </h2>
          {published.map((b, i) => (
            <BookEntry key={b.slug} book={b} flip={i % 2 === 1} priority={i === 0} />
          ))}
        </Container>
      </Section>

      <Section spacing="page" tone="surface" labelledBy="upcoming-h2">
        <Container>
          <div className="grid gap-x-10 gap-y-5 lg:grid-cols-12 lg:items-end">
            <h2 id="upcoming-h2" className="type-h2 text-ink lg:col-span-6">
              {`Coming in ${due}`}
            </h2>
            <p className="type-lead max-w-[46ch] lg:col-span-6 lg:justify-self-end">
              Four books in development with Elsevier and CRC Press. Order links will follow when the publishers list
              them.
            </p>
          </div>
          <ul className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 md:mt-16 lg:grid-cols-4">
            {upcoming.map((b, i) => (
              <li key={b.slug} className="min-w-0">
                <UpcomingEntry book={b} index={i} />
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section spacing="page">
        <Container>
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <h2 className="type-h3 text-ink">About the author</h2>
              <p className="mt-4 type-lead max-w-[48ch]">
                Subasish Das directs the AIT Lab at Texas State University.
              </p>
            </div>
            <div className="lg:col-span-5">
              <GuideSign href="/about" arrow="right" size="md" title="Subasish Das">
                Director, AIT Lab
              </GuideSign>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

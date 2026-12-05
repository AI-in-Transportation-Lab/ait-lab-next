import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Card, CardLink, CardMedia } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";

type Chapter = { name: string; parent: string; description: string; href: string; image: string };

const chapters: Chapter[] = [
  {
    name: "ITE Texas State Student Chapter",
    parent: "Institute of Transportation Engineers",
    description:
      "Guest speakers, workshops, networking and leadership for students heading into the transportation profession.",
    href: "https://ite-txst.vercel.app/",
    image: "/images/clubs/ite-txst.webp",
  },
  {
    name: "ITS Texas State Student Chapter",
    parent: "Intelligent Transportation Systems",
    description:
      "Connected and automated vehicles, smart infrastructure and data analytics, with speakers from industry and agencies.",
    href: "https://its-txst.vercel.app/",
    image: "/images/clubs/its-txst.webp",
  },
];

/**
 * The two Texas State student chapters Dr. Das advises: a screenshot card for each, linking to its site.
 * On /about (anchor #student-chapters, linked from the footer) and /team.
 */
export function StudentChapters({ id, rule, tone }: { id?: string; rule?: boolean; tone?: "bg" | "surface" }) {
  return (
    <Section spacing="page" rule={rule} tone={tone} id={id} labelledBy="chapters-h2" className="scroll-mt-20">
      <Container>
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="chapters-h2" className="type-h2 text-ink">
              Student chapters
            </h2>
            <p className="mt-4 max-w-[38ch] text-body text-ink-2">
              Dr. Das is the faculty advisor for two student chapters at Texas State, open to any student
              interested in transportation.
            </p>
          </div>
          <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:col-span-8">
            {chapters.map((c) => (
              <li key={c.href} className="min-w-0">
                <Card
                  as="article"
                  interactive
                  media={
                    <CardMedia
                      src={c.image}
                      alt={`Home page of the ${c.name} website`}
                      width={1600}
                      height={1000}
                      objectPosition="top"
                      sizes="(min-width: 1360px) 440px, (min-width: 640px) 45vw, 90vw"
                    />
                  }
                >
                  <p className="meta">{c.parent}</p>
                  <h3 className="type-card mt-3">
                    <CardLink href={c.href}>{c.name}</CardLink>
                  </h3>
                  <p className="mt-3 text-small text-ink-2">{c.description}</p>
                  <div className="relative z-10 mt-auto pt-6">
                    <Button
                      href={c.href}
                      variant="secondary"
                      iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
                    >
                      Visit chapter site
                      <span className="sr-only">: {c.name}</span>
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </Section>
  );
}

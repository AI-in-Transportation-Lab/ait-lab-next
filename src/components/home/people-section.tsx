import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { TextLink } from "@/components/ui/text-link";
import { getAlumni, getDirector, getTeam } from "@/lib/data/team";

const GROUP_PHOTO = "/images/news/trbam2026/01.webp";

/** Section 5. The TRB group photo edge to edge, with a caption panel that overlaps its lower edge. */
export function PeopleSection() {
  const director = getDirector();
  const members = getTeam().reduce((n, g) => n + g.people.length, 0);
  const alumni = getAlumni().reduce((n, g) => n + g.alumni.length, 0);
  return (
    <Section spacing="none" labelledBy="people-title" className="pt-20 md:pt-32">
      <figure className="relative m-0 aspect-[4/3] w-full overflow-hidden bg-surface sm:aspect-[16/9] lg:aspect-[21/9]">
        <Image
          src={GROUP_PHOTO}
          alt="Ten people from the lab standing in a row in the main hall of the TRB Annual Meeting"
          fill
          sizes="100vw"
          className="object-cover object-[50%_58%]"
        />
        <figcaption className="sr-only">At the TRB Annual Meeting, January 2026</figcaption>
      </figure>
      <Container className="relative z-10 -mt-16 pb-20 sm:-mt-24 md:pb-32">
        <Reveal>
          <div className="grid gap-x-12 gap-y-10 rounded border border-line-strong bg-bg p-6 sm:p-8 lg:grid-cols-12 lg:p-12">
            <div className="lg:col-span-5">
              <h2 id="people-title" className="type-h2 max-w-[14ch] text-ink">
                The people behind the work
              </h2>
              <p className="mt-5 max-w-[40ch] text-body text-ink-2">
                Dr. Das directs the lab, with postdoctoral, doctoral, graduate and undergraduate researchers.
              </p>
              <TextLink href="/team" className="mt-6 inline-flex text-body">
                Meet the full team
              </TextLink>
            </div>
            <div className="flex flex-col gap-8 lg:col-span-7 lg:border-l lg:border-line lg:pl-12">
              <Link
                href="/about"
                className="group/dir flex items-center gap-5 rounded transition-colors duration-150 ease-road hover:bg-surface sm:-m-3 sm:p-3"
              >
                {director.image && director.imageSize ? (
                  <Image
                    src={director.image}
                    width={director.imageSize.width}
                    height={director.imageSize.height}
                    alt={`Portrait of ${director.name}`}
                    sizes="112px"
                    className="size-24 shrink-0 rounded object-cover object-[50%_18%] sm:size-28"
                  />
                ) : null}
                <span className="min-w-0">
                  <span className="type-h3 block text-ink underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover/dir:decoration-paint-ink">
                    {director.name}
                  </span>
                  <span className="mt-1 block text-small text-ink-2">{director.label}</span>
                </span>
              </Link>
              <div className="grid grid-cols-2 gap-6 border-t border-line pt-8">
                <BigStat value={members} label="current members" />
                <BigStat value={alumni} label="alumni" />
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </Section>
  );
}

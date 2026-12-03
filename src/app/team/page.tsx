import type { Metadata } from "next";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { BigStat } from "@/components/ui/big-stat";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { WorkWithLab } from "@/components/about/work-with-lab";
import { AlumniList } from "@/components/team/alumni-list";
import { PersonCard } from "@/components/team/person-card";
import { PersonLinkIcons } from "@/components/team/person-links";
import { PersonPhoto } from "@/components/team/person-photo";
import type { PersonGroup } from "@/lib/data/team";
import { getAlumni, getDirector, getFellows, getTeam } from "@/lib/data/team";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Team",
  description:
    "The director, current members, fellows and alumni of the AIT Lab at Texas State University, with a full biography and links for each person.",
  path: "/team",
});

function count(groups: PersonGroup[]) {
  return groups.reduce((n, g) => n + g.people.length, 0);
}

/** The first one or two sentences of a bio, verbatim, up to about 320 characters. */
function excerpt(text: string) {
  const sentences = text.trim().match(/(?:(?:Dr|Mr|Ms|Mrs|Prof)\.|[^.])+\./g) ?? [text.trim()];
  let out = sentences[0].trim();
  if (out.length < 140 && sentences[1] && (out + sentences[1]).length < 320) out += sentences[1];
  return out;
}

function slugOf(role: string, i: number) {
  return `role-${role.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "")}-${i}`;
}

function Groups({
  groups,
  size,
  priorityFirst,
}: {
  groups: PersonGroup[];
  size: "md" | "sm";
  priorityFirst?: boolean;
}) {
  const grid =
    size === "md"
      ? "grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4"
      : "grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5";
  return (
    <div className="space-y-14">
      {groups.map((g, gi) => {
        const id = slugOf(g.role, gi);
        return (
          <div key={g.role}>
            <h3 id={id} className="mb-5 flex items-baseline gap-3 border-b border-line pb-3 type-h3 text-ink">
              {g.role}
              <span className="meta">{g.people.length}</span>
            </h3>
            <ul aria-labelledby={id} className={`grid ${grid}`}>
              {g.people.map((p, i) => (
                <PersonCard key={p.slug} person={p} size={size} priority={priorityFirst && gi === 0 && i < 2} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default function TeamPage() {
  const director = getDirector();
  const team = getTeam();
  const fellows = getFellows();
  const alumni = getAlumni();
  const memberCount = count(team);
  const fellowCount = count(fellows);
  const alumniCount = alumni.reduce((n, g) => n + g.alumni.length, 0);

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Team", path: "/team" }])} />
      <PageHeader
        title="Team"
        intro="The people who work in the lab today, and the alumni who helped us get where we are."
        meta={
          <div className="flex gap-8 sm:gap-10 lg:justify-end">
            <BigStat size="md" value={memberCount} label="current members" />
            <BigStat size="md" value={fellowCount} label="fellows" />
            <BigStat size="md" value={alumniCount} label="alumni" />
          </div>
        }
      />

      <Section spacing="page" tone="surface" labelledBy="director-h2" id="director" className="mt-0 scroll-mt-20">
        <Container>
          <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <PersonPhoto
                person={director}
                priority
                sizes="(min-width: 1024px) 520px, (min-width: 640px) 440px, 100vw"
                className="w-full max-w-[28rem] lg:max-w-none"
              />
            </Reveal>
            <Reveal delay={0.08} className="lg:col-span-7">
              <p className="meta text-ink-2">Director</p>
              <h2 id="director-h2" className="mt-3 type-h1 text-ink">
                {director.name}
              </h2>
              <p className="mt-4 type-h3 text-ink-2">{director.label}</p>
              <p className="mt-6 max-w-[62ch] text-body text-ink-2">{excerpt(director.bio)}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button href="/about" iconEnd={<ArrowRight size={18} weight="bold" aria-hidden="true" />}>
                  About Dr. Das
                </Button>
                <PersonLinkIcons person={director} />
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      <Section spacing="page" id="current-members" labelledBy="members-h2" className="scroll-mt-20">
        <Container>
          <div className="mb-10 flex items-baseline gap-4">
            <h2 id="members-h2" className="type-h2 text-ink">
              Current members
            </h2>
            <span className="meta">{memberCount}</span>
          </div>
          <Groups groups={team} size="md" priorityFirst />
          <p className="meta mt-10 max-w-[60ch]">
            The backgrounds of these portraits were adjusted with generative AI so they share one look.
          </p>
        </Container>
      </Section>

      <WorkWithLab />

      <Section spacing="page" id="fellows" labelledBy="fellows-h2" className="scroll-mt-20">
        <Container>
          <div className="mb-3 flex items-baseline gap-4">
            <h2 id="fellows-h2" className="type-h2 text-ink">
              Fellows
            </h2>
            <span className="meta">{fellowCount}</span>
          </div>
          <p className="mb-10 text-small text-ink-2">
            Current positions are from <TextLink href="/DasCV.pdf">Dr. Das’s CV</TextLink>, dated September 15, 2026.
          </p>
          <Groups groups={fellows} size="sm" />
        </Container>
      </Section>

      <Section spacing="page" tone="surface" id="alumni" labelledBy="alumni-h2" className="scroll-mt-20">
        <Container>
          <div className="mb-10 flex items-baseline gap-4">
            <h2 id="alumni-h2" className="type-h2 text-ink">
              The alumni who helped us get where we are
            </h2>
            <span className="meta">{alumniCount}</span>
          </div>
          <AlumniList groups={alumni} />
        </Container>
      </Section>
    </>
  );
}

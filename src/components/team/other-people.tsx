import Link from "next/link";
import { Figure } from "@/components/ui/figure";
import type { Person } from "@/lib/data/team";
import { getDirector, getFellows, getTeam } from "@/lib/data/team";
import { initialsOf } from "./person-photo";

const SHOWN = 6;

/** A small row of other people of the same kind: the next six after this person, wrapping around. */
export function OtherPeople({ person }: { person: Person }) {
  const pool =
    person.kind === "fellow"
      ? getFellows().flatMap((g) => g.people)
      : [getDirector(), ...getTeam().flatMap((g) => g.people)];
  const at = pool.findIndex((p) => p.slug === person.slug);
  const others = pool.filter((p) => p.slug !== person.slug);
  const start = at === -1 ? 0 : at;
  const picked = [...others.slice(start), ...others.slice(0, start)].slice(0, SHOWN);

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
      {picked.map((p) => (
        <li key={p.slug} className="min-w-0">
          <Link href={`/team/${p.slug}`} title={p.name} className="group block rounded">
            {p.image && p.imageSize ? (
              <Figure
                src={p.image}
                width={p.imageSize.width}
                height={p.imageSize.height}
                alt=""
                sizes="(min-width: 1024px) 200px, (min-width: 640px) 30vw, 46vw"
                className="aspect-[4/5] overflow-hidden rounded"
                imageClassName="h-full! w-full object-cover object-[50%_16%] transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center rounded border border-line bg-surface font-display text-4xl font-semibold text-line-strong">
                {initialsOf(p.name)}
              </div>
            )}
            <span className="mt-3 block font-display text-xl font-semibold leading-tight text-ink clamp-2">
              <span className="underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover:decoration-paint-ink group-focus-visible:decoration-paint-ink">
                {p.name}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

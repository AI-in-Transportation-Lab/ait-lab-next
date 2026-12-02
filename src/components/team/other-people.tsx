import { PersonCard } from "./person-card";
import type { Person } from "@/lib/data/team";
import { getDirector, getFellows, getTeam } from "@/lib/data/team";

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
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
      {picked.map((p) => (
        <PersonCard key={p.slug} person={p} size="sm" />
      ))}
    </ul>
  );
}

import { Card, CardLink, CardMedia } from "@/components/ui/card";
import type { Person } from "@/lib/data/team";
import { cn } from "@/lib/cn";
import { PersonLinkRow } from "./person-links";
import { initialsOf } from "./person-photo";

/**
 * One person in an equal-height grid. Fixed 4:5 portrait with the crop anchored high (faces),
 * name clamped to two lines, role line clamped, link icons on one row pinned to the bottom.
 * Hover: the photo zooms slightly and the name gets a yellow underline.
 */
export function PersonCard({
  person,
  priority,
  size = "md",
}: {
  person: Person;
  priority?: boolean;
  size?: "md" | "sm";
}) {
  const sm = size === "sm";
  const img = person.image && person.imageSize ? person.imageSize : undefined;
  return (
    <Card
      as="li"
      interactive
      media={
        <CardMedia
          src={img ? person.image : undefined}
          alt={`Portrait of ${person.name}`}
          width={img?.width}
          height={img?.height}
          aspect="4/5"
          priority={priority}
          sizes={
            sm
              ? "(min-width: 1360px) 260px, (min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
              : "(min-width: 1360px) 330px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 46vw"
          }
          className="[&_img]:object-[50%_16%]"
          fallback={
            <span role="img" aria-label={`No portrait available for ${person.name}`} className="type-h2 text-line-strong">
              {initialsOf(person.name)}
            </span>
          }
        />
      }
      className={sm ? "[&>div:last-child]:p-3 sm:[&>div:last-child]:p-4" : undefined}
    >
      <h3
        title={person.name}
        className={cn("font-display font-semibold text-ink clamp-2", sm ? "text-[1.25rem] leading-[1.1]" : "type-card")}
      >
        <CardLink href={`/team/${person.slug}`}>
          <span className="underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover:decoration-paint-ink group-focus-within:decoration-paint-ink">
            {person.name}
          </span>
        </CardLink>
      </h3>
      <p title={person.label} className="mt-2 text-small text-ink-2 clamp-3 sm:clamp-2">
        {person.label}
      </p>
      {person.currentPosition ? (
        <p className="mt-3 text-small text-ink [overflow-wrap:anywhere]">
          <span className="block text-meta text-ink-3">Current position</span>
          {person.currentPosition}
        </p>
      ) : null}
      <div className="pt-3" />
      <PersonLinkRow person={person} />
    </Card>
  );
}

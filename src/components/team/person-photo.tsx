import { Figure } from "@/components/ui/figure";
import type { Person } from "@/lib/data/team";
import { cn } from "@/lib/cn";

export function initialsOf(name: string): string {
  const words = name
    .replace(/,?\s*Ph\.?D\.?\s*$/i, "")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w));
  if (!words.length) return "";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

type Props = {
  person: Person;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * Fixed 4:5 crop for every person so the grid reads evenly. Faces sit in the upper part of
 * the frame, so the crop is anchored high. Falls back to initials when there is no image.
 */
export function PersonPhoto({ person, sizes, priority, className }: Props) {
  // The director's data image is 300px wide; the About portrait is sharp enough for the large sizes.
  const src = person.kind === "director" ? "/images/das.webp" : person.image;
  const size = person.kind === "director" ? undefined : person.imageSize;
  if (src && (size || person.kind === "director")) {
    return (
      <Figure
        src={src}
        width={size?.width}
        height={size?.height}
        alt={`Portrait of ${person.name}`}
        sizes={sizes}
        priority={priority}
        className={cn("aspect-[4/5] overflow-hidden rounded", className)}
        imageClassName="h-full! w-full object-cover object-[50%_18%]"
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={`No portrait available for ${person.name}`}
      className={cn(
        "flex aspect-[4/5] items-center justify-center rounded border border-line bg-surface",
        className,
      )}
    >
      <span aria-hidden="true" className="font-mono text-h2 font-medium text-ink-3">
        {initialsOf(person.name)}
      </span>
    </div>
  );
}

import { groupSponsors, sponsorColor } from "@/lib/sponsor-colors";

type SponsorShareBarProps = {
  sponsors: { key: string; name: string; count: number }[];
};

/**
 * One stacked bar of project counts by sponsor, with a legend below.
 * Small sponsors fold into "Other" by the same rule as the timeline legend.
 * Server component. The legend is the text alternative: every segment is named and counted.
 */
export function SponsorShareBar({ sponsors }: SponsorShareBarProps) {
  const groups = groupSponsors(sponsors);
  const total = groups.reduce((n, s) => n + s.count, 0);
  if (total === 0) return null;
  const summary = `Projects by sponsor: ${groups.map((s) => `${s.name} ${s.count}`).join(", ")}. ${total} projects in total.`;

  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label={summary}
        className="flex h-4 w-full gap-0.5 overflow-hidden rounded-[2px]"
      >
        {groups.map((s) => (
          <span
            key={s.key}
            className="block h-full min-w-[3px]"
            style={{ flexGrow: s.count, flexBasis: 0, backgroundColor: sponsorColor(s.key) }}
          />
        ))}
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
      <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 text-small sm:grid-cols-2 lg:grid-cols-3" aria-label="Sponsors and project counts">
        {groups.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: sponsorColor(s.key) }}
            />
            <span className="text-ink">{s.name}</span>
            <span className="meta ml-auto sm:ml-0">
              <span className="sr-only">, </span>
              {s.count}
              <span className="sr-only"> projects</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

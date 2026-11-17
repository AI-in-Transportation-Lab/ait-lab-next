import type { Project } from "@/lib/data/projects";
import { groupSponsors, OTHER_SPONSOR_KEY, sponsorColor } from "@/lib/sponsor-colors";

export type TimelineProject = {
  slug: string;
  number: string | null;
  title: string;
  sponsor: string;
  sponsorKey: string;
  status: "ongoing" | "completed";
  /** Fractional year. January when the month is missing. */
  start: number;
  /** Fractional year. December when the month is missing. Never before `start`. */
  end: number;
  startLabel: string;
  endLabel: string;
};

/** Shortest lane drawn, in years, so a project with bad dates is still visible. */
const MIN_LENGTH = 0.25;

/** Year plus the month as a fraction: 2026 + (9 - 1) / 12 for September. A missing month is January for a start and December for an end. */
function fractional(year: number, month: number | null, edge: "start" | "end") {
  const m = month ?? (edge === "start" ? 1 : 12);
  return year + (m - 1) / 12;
}

export function toTimelineProjects(projects: Project[]): TimelineProject[] {
  return projects
    .map((p): TimelineProject => {
      let start = fractional(p.start_date.year, p.start_date.month, "start");
      let end = fractional(p.end_date.year, p.end_date.month, "end");
      let startLabel = p.start_date.label;
      let endLabel = p.end_date.label;
      if (end < start) {
        // The source has an end before the start. Swap so the lane still draws, labels follow.
        [start, end] = [end, start];
        [startLabel, endLabel] = [endLabel, startLabel];
      }
      if (end - start < MIN_LENGTH) end = start + MIN_LENGTH;
      return {
        slug: p.slug,
        number: p.number,
        title: p.title,
        sponsor: p.sponsor,
        sponsorKey: p.sponsorKey,
        status: p.status,
        start,
        end,
        startLabel,
        endLabel,
      };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end || a.title.localeCompare(b.title));
}

/** The key a sponsor has in the legend: its own, or "other" when it folds into Other. */
export function legendKey(sponsorKey: string, mainKeys: Set<string>): string {
  return mainKeys.has(sponsorKey) ? sponsorKey : OTHER_SPONSOR_KEY;
}

/** Legend entries for the timeline: the main sponsors (about 8) plus "Other", with counts and colors. */
export function timelineSponsors(
  projects: TimelineProject[],
): { key: string; name: string; count: number; color: string }[] {
  const counts = new Map<string, { key: string; name: string; count: number }>();
  for (const p of projects) {
    const e = counts.get(p.sponsorKey) ?? { key: p.sponsorKey, name: p.sponsor, count: 0 };
    e.count++;
    counts.set(p.sponsorKey, e);
  }
  return groupSponsors([...counts.values()]).map((s) => ({ ...s, color: sponsorColor(s.key) }));
}

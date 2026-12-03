/**
 * Major milestones in Dr. Das's career, from the CV in public/DasCV.pdf (December 2026): degrees, positions,
 * the startup, the first book and the P.E. license. Oldest first. Update this list when the CV changes.
 */

export type CareerKind = "Education" | "Position" | "Milestone";

export type CareerEntry = {
  /** Start year. */
  from: number;
  /** End year. Null means the role continues today. Leave out for a one-year entry. */
  to?: number | null;
  kind: CareerKind;
  title: string;
  place: string;
};

export const career: CareerEntry[] = [
  { from: 2007, kind: "Education", title: "B.Sc. in Civil Engineering", place: "Bangladesh University of Engineering and Technology (BUET), Dhaka" },
  { from: 2012, kind: "Education", title: "M.S. in Civil Engineering", place: "University of Louisiana at Lafayette" },
  { from: 2015, kind: "Education", title: "Ph.D. in Systems Engineering", place: "University of Louisiana at Lafayette" },
  { from: 2015, to: 2022, kind: "Position", title: "Assistant and Associate Research Scientist", place: "Texas A&M Transportation Institute" },
  { from: 2022, kind: "Milestone", title: "Published Artificial Intelligence in Highway Safety", place: "CRC Press, his first book" },
  { from: 2022, kind: "Milestone", title: "Co-founded ATX Science", place: "Startup company" },
  { from: 2022, to: 2026, kind: "Position", title: "Assistant Professor of Civil Engineering", place: "Texas State University" },
  { from: 2026, kind: "Milestone", title: "Licensed Professional Engineer (P.E.)", place: "State of Texas" },
  { from: 2026, to: null, kind: "Position", title: "Associate Professor of Civil Engineering", place: "Texas State University" },
];

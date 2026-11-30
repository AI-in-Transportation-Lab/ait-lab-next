/**
 * The lab's four research thrusts, from the director's IEEE ITS Magazine lab profile ("Artificial Intelligence
 * in Transportation (AIT) Lab at Texas State University"). Work links name a project slug or a story slug;
 * the section drops any that no longer resolve. The order matches the four forms in `thrusts/morph-forms.ts`.
 */
export type ThrustWork = { kind: "project" | "story"; slug: string; label: string };

export type Thrust = {
  key: string;
  title: string;
  /** One or two sentences. */
  summary: string;
  /** One fact from the lab profile. Never an invented number. */
  fact: string;
  /** What the point form on the stage shows, as a short caption. */
  figure: string;
  work: ThrustWork[];
};

export const THRUSTS: Thrust[] = [
  {
    key: "causal-ai",
    title: "Causal and responsible AI",
    summary:
      "Crash data are imbalanced and collected for administration, not science. We build models that can say why they predict a severe crash, because an agency has to justify every countermeasure.",
    fact: "Our survey of Kolmogorov-Arnold networks received the ACM Computing Surveys 2025 Outstanding Paper Award.",
    figure: "A network resolving into the few paths that carry its prediction",
    work: [
      { kind: "story", slug: "survey-kan", label: "Kolmogorov-Arnold networks" },
      { kind: "story", slug: "survey-mech-interp", label: "Mechanistic interpretability" },
    ],
  },
  {
    key: "emerging-tech",
    title: "Emerging vehicle and computing technologies",
    summary:
      "Vehicles with driving automation now share public roads, and their crashes are recorded in enough detail to study. We read those records and build models small enough to run at the roadside.",
    fact: "ST-GraphNet reached 97.74% test accuracy on 2,352 automated-vehicle crash reports from 2024.",
    figure: "A scan around an automated vehicle, lane paint returning brightest",
    work: [
      { kind: "project", slug: "measuring-automated-vehicle-safety", label: "Measuring automated vehicle safety" },
      { kind: "story", slug: "survey-tinyml", label: "Tiny deep learning" },
    ],
  },
  {
    key: "safe-system",
    title: "Safe System and vulnerable road users",
    summary:
      "People make mistakes. The Safe System approach designs roads, vehicles, speeds and post-crash care so those mistakes are not fatal, starting with the people outside vehicles.",
    fact: "We lead NCHRP 17-113, which brings the approach into the NCHRP Report 500 safety guides.",
    figure: "A person on a crosswalk, inside layers of protection",
    work: [
      { kind: "project", slug: "nchrp-17-113", label: "NCHRP 17-113" },
      { kind: "project", slug: "btscrp-bts-42", label: "Automated traffic enforcement" },
    ],
  },
  {
    key: "decision-support",
    title: "Decision-support tools and technology transfer",
    summary:
      "Results reach practice through software. Our tools join crash, roadway, speed and weather data so state DOTs can rank sites and choose the safety improvement for each.",
    fact: "Thirteen patent applications are pending, and ATX Science, a startup cofounded in 2022, carries the safe-routing work forward.",
    figure: "Crash, speed, weather and roadway layers settle onto one road and pick the curve to treat",
    work: [
      { kind: "project", slug: "0-7144", label: "TxDOT 0-7144, urban safety tools" },
      { kind: "project", slug: "rural-speed-safety-project-for-usdot-safety", label: "Rural Speed Safety X" },
    ],
  },
];

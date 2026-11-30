/**
 * The lab's four research thrusts, from the director's IEEE ITS Magazine lab profile ("Artificial Intelligence
 * in Transportation (AIT) Lab at Texas State University"). Work links name a project slug or a story slug;
 * the section drops any that no longer resolve.
 */
export type ThrustWork = { kind: "project" | "story"; slug: string; label: string };

export type Thrust = {
  key: string;
  title: string;
  summary: string;
  /** One fact from the lab profile that shows the thrust at work. Never an invented number. */
  highlight: string;
  /** Caption for the thrust's drawing (the "prop" on the plan sheet). */
  figure: string;
  focus: string[];
  work: ThrustWork[];
};

export const THRUSTS: Thrust[] = [
  {
    key: "causal-ai",
    title: "Causal and responsible AI",
    summary:
      "Crash data are tabular, heavily imbalanced and collected for administration, not science. A model that cannot say why it predicts a severe crash is of little use to an agency that has to justify a countermeasure, so we treat interpretability as a design requirement.",
    highlight:
      "Our survey of Kolmogorov-Arnold networks received the ACM Computing Surveys 2025 Outstanding Paper Award.",
    figure: "A rare severe crash, traced to roadway, behavior and environment, then tested against a what-if.",
    focus: [
      "Interpretable tabular deep learning for crash severity",
      "Causal and counterfactual safety analysis",
      "Privacy-preserving video synthesis and sensor fusion",
    ],
    work: [
      { kind: "story", slug: "survey-kan", label: "Kolmogorov-Arnold networks survey" },
      { kind: "story", slug: "survey-tdl", label: "Deep tabular learning survey" },
      { kind: "story", slug: "survey-mech-interp", label: "Mechanistic interpretability survey" },
    ],
  },
  {
    key: "emerging-tech",
    title: "Emerging vehicle and computing technologies",
    summary:
      "Vehicles with driving automation now share public roads with human drivers, and their crashes are recorded in enough detail to study. We look at what those records show and which kinds of computing can support real-time safety alerts.",
    highlight:
      "ST-GraphNet pools crashes into hexagonal cells. On 2,352 automated-vehicle crash reports from 2024 it reached 97.74% test accuracy, against 64.7% for the best event-level graph.",
    figure: "An automated vehicle, a model running at the roadside, and crashes pooled into hexagonal cells.",
    focus: [
      "Automated-vehicle crash analytics by SAE automation level",
      "On-device vision and language models at the roadside",
      "Quantum and state-space models for transportation",
    ],
    work: [
      { kind: "project", slug: "measuring-automated-vehicle-safety", label: "Measuring automated vehicle safety" },
      { kind: "story", slug: "survey-tinyml", label: "Tiny machine learning survey" },
      { kind: "story", slug: "survey-quantum-transport", label: "Quantum computing in transportation" },
    ],
  },
  {
    key: "safe-system",
    title: "Safe System and vulnerable road users",
    summary:
      "People make mistakes. The Safe System approach designs roads, vehicles, speeds and post-crash care so that those mistakes are not fatal, and it runs through our national guidance work and our studies of people outside vehicles.",
    highlight:
      "We lead NCHRP 17-113, which brings the Safe System approach into the NCHRP Report 500 series of safety guides.",
    figure: "Five layers around one crossing. When one layer fails, the next one holds.",
    focus: [
      "National guidance for NCHRP and BTSCRP",
      "Pedestrians, bicyclists and micromobility",
      "Impairment, speed limits and commercial vehicles",
    ],
    work: [
      { kind: "project", slug: "nchrp-17-113", label: "NCHRP 17-113, Safe System in the 500 series" },
      { kind: "project", slug: "btscrp-bts-42", label: "BTS-42, automated traffic enforcement" },
      { kind: "project", slug: "nchrp-17-133", label: "NCHRP 17-133, setting speed limits" },
    ],
  },
  {
    key: "decision-support",
    title: "Decision-support tools and technology transfer",
    summary:
      "Results reach practice through software. We build interactive tools that state DOTs use to choose safety improvements, open software for reproducible machine learning, and patented methods carried forward by a startup.",
    highlight:
      "Thirteen patent applications are pending, and ATX Science, a startup cofounded in 2022, carries the safe-routing work forward.",
    figure: "Crash, roadway, speed and weather layers joined into one map that points to a safety improvement.",
    focus: [
      "Real-time decision-support tools for Texas DOT",
      "Open software for reproducible tabular machine learning",
      "Patents and a startup for safe routing",
    ],
    work: [
      { kind: "project", slug: "0-7144", label: "TxDOT 0-7144, urban safety decision support" },
      { kind: "project", slug: "rural-speed-safety-project-for-usdot-safety", label: "Rural Speed Safety X" },
      { kind: "project", slug: "0-7215", label: "TxDOT 0-7215, pavement marking performance" },
    ],
  },
];

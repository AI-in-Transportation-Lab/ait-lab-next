import { getProjects, type Project } from "@/lib/data/projects";
import { getTools, type Tool } from "@/lib/data/tools";
export { AREA_SHORT } from "@/lib/research-area-labels";

export type ResearchArea = {
  slug: string;
  name: string;
  description: string;
  projectSlugs: string[];
  toolSlugs: string[];
  paperTitles?: string[];
};

/**
 * Research areas, derived from the data and not typed in by hand.
 *
 * How the tagging works (deterministic, no randomness, no clock):
 * - Each area has a list of case-insensitive patterns, matched against the project title and
 *   description joined together.
 * - A project belongs to every area with at least one matching pattern, so one project can sit in
 *   several areas. Projects that match nothing stay out of the areas and are still on /projects.
 * - A tool belongs to an area when its linked project is in that area, when its own title matches
 *   one of the area's patterns, or when its data entry lists the area slug in `areas` (for tools whose
 *   title says nothing about the topic, such as "Signal or Noise"). Tool descriptions are not matched, because they mention SPFs, speed or
 *   pedestrians in passing and would pull unrelated tools into an area.
 * - Patterns are written to be specific. For example "speed" alone is not a pattern for the speed
 *   area, because many pedestrian and roadside projects mention "low speed roads" in passing.
 *   Those project titles are matched on the title only (see `titleOnly`).
 *
 * The order of the array is the order shown on /research.
 */
type AreaRule = {
  slug: string;
  name: string;
  description: string;
  /** Patterns tested on title plus description. */
  any: RegExp[];
  /** Patterns tested on the title only. */
  titleOnly?: RegExp[];
  /** Patterns used to find recent papers by title on /research. */
  paperKeywords: RegExp[];
};

const RULES: AreaRule[] = [
  {
    slug: "crash-prediction",
    name: "Crash prediction and safety performance",
    description:
      "We build and calibrate safety performance functions and crash modification factors, and we assess the safety scoring tools that agencies use to rank locations.",
    any: [
      /safety performance function/,
      /\bSPFs?\b/,
      /crash modification factor/,
      /\bCMFs?\b/,
      /crash reduction factor/,
      /crash predict/,
      /crash risk/,
      /safety prediction/,
      /calibration factor/,
      /highway safety manual/,
      /safety scoring/,
    ],
    paperKeywords: [/crash/i, /safety performance/i, /crash risk/i, /injury severity/i],
  },
  {
    slug: "vulnerable-road-users",
    name: "Pedestrians and bicyclists",
    description:
      "We study where and why pedestrians and bicyclists are hurt, estimate how much they walk and ride, and test roadway designs and risk methods that protect them.",
    any: [
      /pedestrian/,
      /bicyclist/,
      /bicycl/,
      /non-motorized/,
      /vulnerable road user/,
      /shared[- ]use path/,
    ],
    paperKeywords: [/pedestrian/i, /bicycl/i, /cyclist/i, /vulnerable road/i, /micromobility/i, /scooter/i],
  },
  {
    slug: "speed-management",
    name: "Speed management",
    description:
      "We study operating speeds, posted speed limits and designing for a target speed, using probe data, roadway data and crash records.",
    any: [
      /speed limit/,
      /operating speed/,
      /target speed/,
      /speed management/,
      /85th percentile/,
      /speed crash modification/,
      /speed measures/,
      /speed differential/,
      /speed safety/,
    ],
    paperKeywords: [/speed/i],
  },
  {
    slug: "roadway-design",
    name: "Roadway and intersection design",
    description:
      "We evaluate how lane width, shoulders, centerline buffers, roadside treatments, roundabouts and other intersection designs affect safety on rural and urban roads.",
    any: [
      /intersection/,
      /roundabout/,
      /roadway departure/,
      /roadside/,
      /center ?line buffer/,
      /lane width/,
      /shoulder/,
      /horizontal curve/,
      /super 2/,
      /opposite direction/,
      /access management/,
      /work zone/,
      /frontage road/,
      /right-turn/,
      /low water crossing/,
    ],
    paperKeywords: [/intersection/i, /roundabout/i, /roadway departure/i, /roadside/i, /rural/i, /work zone/i],
  },
  {
    slug: "pavement-markings",
    name: "Pavement markings",
    description:
      "We measure how long pavement markings last and what edge lines, barrier striping and marking materials do for safety, using field performance and crash data.",
    any: [/pavement marking/, /edge line/, /striping/, /traffic paint/, /\bstripes\b/],
    paperKeywords: [/pavement marking/i, /edge line/i, /striping/i, /retroreflect/i],
  },
  {
    slug: "traffic-data",
    name: "Traffic counts and exposure data",
    description:
      "We develop methods to estimate traffic volume, vehicle miles traveled and pedestrian and bicyclist exposure, and we evaluate crowdsourced and probe data as sources.",
    any: [
      /\bAADT\b/,
      /annual average daily traffic/,
      /\bVMT\b/,
      /vehicle miles traveled/,
      /traffic (volume )?counts?/,
      /count (data|monitoring)/,
      /crowdsourced/,
      /probe data/,
      /exposure/,
    ],
    paperKeywords: [/aadt/i, /traffic volume/i, /exposure/i, /crowdsourc/i, /probe/i, /vehicle miles/i],
  },
  {
    slug: "rail-crossings",
    name: "Rail crossings and railroad safety",
    description:
      "We look at safety at railroad crossings, the behavior behind pedestrian trespass on rail systems, and fatigue among train operators.",
    any: [/rail(road)? crossing/, /railroad/, /rail industry/],
    paperKeywords: [/railroad/i, /rail crossing/i, /grade crossing/i, /\brail\b/i, /\btrains?\b/i],
  },
  {
    slug: "automated-vehicles",
    name: "Automated vehicles and emerging technology",
    description:
      "We measure the safety of automated vehicles and low-speed autonomous delivery vehicles, and we study how emerging transportation technologies change crash outcomes.",
    any: [
      /automated vehicle/,
      /autonomous/,
      /emerging transportation technolog/,
      /emerging technolog/,
      /disruptive technolog/,
      /connected vehicle/,
      /technology-enhanced/,
    ],
    paperKeywords: [/automated vehicle/i, /autonomous/i, /self-driving/i, /connected vehicle/i, /\bAV\b/],
  },
  {
    slug: "text-mining-ai",
    name: "Machine learning and text mining",
    description:
      "We apply machine learning, natural language processing and social media analysis to crash narratives, crash types and agency communication.",
    any: [
      /machine learning/,
      /artificial intelligence/,
      /\bAI\b/,
      /\bAI-driven\b/,
      /natural language/,
      /narrative/,
      /social media/,
      /sentiment/,
      /twitter/,
    ],
    paperKeywords: [
      /machine learning/i,
      /natural language/i,
      /text mining/i,
      /narrative/i,
      /deep learning/i,
      /large language/i,
      /\bLLM/,
      /social media/i,
    ],
  },
];


/**
 * Most specific first: a paper on pedestrian crashes is filed under pedestrians, not under the broad crash
 * area. The first area of a paper picks its cover drawing on /publications.
 */
const PAPER_AREA_ORDER = [
  "rail-crossings",
  "pavement-markings",
  "automated-vehicles",
  "traffic-data",
  "vulnerable-road-users",
  "speed-management",
  "text-mining-ai",
  "roadway-design",
  "crash-prediction",
];

/** The research areas whose paper keywords match a title, most specific first. Empty when none match. */
export function getPaperAreas(title: string): string[] {
  return PAPER_AREA_ORDER.filter((slug) => matches(getPaperKeywords(slug), title));
}

/** Recent-paper keyword patterns per area slug, for /research. Kept next to the project rules. */
export function getPaperKeywords(slug: string): RegExp[] {
  return RULES.find((r) => r.slug === slug)?.paperKeywords ?? [];
}

function matches(patterns: RegExp[] | undefined, text: string): boolean {
  if (!patterns?.length) return false;
  // Patterns are lowercase and match any case. A pattern with a capital letter (an acronym such as
  // SPF or AADT) is matched exactly as written.
  return patterns.some((p) => new RegExp(p.source, /[A-Z]/.test(p.source) ? "" : "i").test(text));
}

function projectMatches(rule: AreaRule, p: Project): boolean {
  return matches(rule.any, `${p.title}. ${p.description}`) || matches(rule.titleOnly, p.title);
}

function toolMatches(rule: AreaRule, t: Tool, projectSlugs: Set<string>): boolean {
  if (t.projectSlug && projectSlugs.has(t.projectSlug)) return true;
  if (t.areaTags.includes(rule.slug)) return true;
  return matches(rule.any, t.title) || matches(rule.titleOnly, t.title);
}

let cache: ResearchArea[] | undefined;

/** The research areas in display order. Projects are in the order of getProjects() (newest first). */
export function getResearchAreas(): ResearchArea[] {
  if (cache) return cache;
  const projects = getProjects();
  const tools = getTools();
  cache = RULES.map((rule) => {
    const projectSlugs = projects.filter((p) => projectMatches(rule, p)).map((p) => p.slug);
    const set = new Set(projectSlugs);
    const toolSlugs = tools.filter((t) => toolMatches(rule, t, set)).map((t) => t.slug);
    return { slug: rule.slug, name: rule.name, description: rule.description, projectSlugs, toolSlugs };
  });
  return cache;
}

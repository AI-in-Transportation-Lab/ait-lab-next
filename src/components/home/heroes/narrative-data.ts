/*
 * Sample crash narratives for the narrative hero. Written for this page in the style of a police crash report
 * narrative; they are not real reports. Places are generic (a farm-to-market road, an interstate, a county road),
 * and nobody is named.
 *
 * Markup: `{words|tag}` marks an entity the text model tags. Each tag key has a label in `tags`, listed in the
 * order the tags first appear. `fields` are the structured values the model fills in once the narrative is read.
 */

export type NarrativeSource = {
  where: string;
  time: string;
  text: string;
  tags: Record<string, string>;
  fields: [crashType: string, light: string, surface: string, severity: string];
};

export const FIELD_LABELS = [
  "Crash type",
  "Light",
  "Surface",
  "Severity",
] as const;

export const NARRATIVES: NarrativeSource[] = [
  {
    where: "FM 1626",
    time: "22:40",
    text:
      "Unit 1 was traveling northbound on FM 1626 at a {speed too fast for conditions|speed}. The roadway was {wet|wet} " +
      "from {steady rain|rain}. Unit 1 {failed to negotiate a right curve|curve}, {left the roadway|ror} to the west and " +
      "{struck a culvert headwall|object}. The area was {dark, not lighted|dark}. Driver of Unit 1 was " +
      "{transported by EMS|injury}.",
    tags: {
      speed: "speed",
      wet: "wet surface",
      rain: "rain",
      curve: "curve",
      ror: "run off road",
      object: "fixed object",
      dark: "dark, not lighted",
      injury: "injury",
    },
    fields: [
      "Single vehicle, run off road",
      "Dark, not lighted",
      "Wet",
      "Injury reported",
    ],
  },
  {
    where: "Frontage road at a signal",
    time: "19:15",
    text:
      "Unit 1 was traveling eastbound on the frontage road and entered the {intersection|intersection} on a " +
      "{green signal|signal} under {street lights|lit}. {Pedestrian 1|ped} was crossing southbound " +
      "{outside the marked crosswalk|outside}. Driver of Unit 1 stated he did not see the pedestrian due to " +
      "{glare from oncoming headlights|glare}. Unit 1 struck Pedestrian 1 with its front bumper. Pedestrian 1 was " +
      "{transported with possible injuries|injury}.",
    tags: {
      intersection: "intersection",
      signal: "signal, green",
      lit: "dark, lighted",
      ped: "pedestrian",
      outside: "outside crosswalk",
      glare: "glare",
      injury: "possible injury",
    },
    fields: [
      "Vehicle and pedestrian",
      "Dark, lighted",
      "Not stated",
      "Possible injury",
    ],
  },
  {
    where: "IH 35",
    time: "14:05",
    text:
      "Unit 2 was {stopped in a queue|queue} in the right lane of IH 35 inside a {work zone|wz}. Unit 1 was traveling " +
      "in the same lane. Driver of Unit 1 stated she was {looking at her phone|distraction} and did not see traffic " +
      "stop. Unit 1 {struck the rear of Unit 2|rear}. It was {daylight|day} and the road was {dry|dry}. " +
      "{No injuries were reported|none}.",
    tags: {
      queue: "queue",
      wz: "work zone",
      distraction: "distraction",
      rear: "rear end",
      day: "daylight",
      dry: "dry surface",
      none: "no injury",
    },
    fields: ["Two vehicles, rear end", "Daylight", "Dry", "No injury"],
  },
  {
    where: "County road, two lanes",
    time: "05:50",
    text:
      "Unit 1 was traveling westbound on a two-lane county road {before dawn|dark}. A {deer|animal} entered the " +
      "roadway from the north ditch. Driver of Unit 1 {swerved to avoid the deer|swerve}, {overcorrected|over} and " +
      "the vehicle {overturned|rollover} in the south ditch. The road surface was {damp|wet}. Driver was " +
      "{wearing a seat belt|belt} and {complained of neck pain|injury}.",
    tags: {
      dark: "dark, not lighted",
      animal: "animal",
      swerve: "evasive action",
      over: "overcorrection",
      rollover: "rollover",
      wet: "wet surface",
      belt: "restraint used",
      injury: "possible injury",
    },
    fields: [
      "Single vehicle, overturned",
      "Dark, not lighted",
      "Wet",
      "Possible injury",
    ],
  },
];

export type Segment = {
  text: string;
  start: number;
  end: number;
  tag?: string;
  num?: number;
};
export type Narrative = Omit<NarrativeSource, "text" | "tags"> & {
  plain: string;
  segments: Segment[];
  tags: { key: string; label: string; num: number }[];
};

/** Parse the `{words|tag}` markup into segments with character offsets and footnote numbers. */
export function parseNarrative(src: NarrativeSource): Narrative {
  const segments: Segment[] = [];
  const order = Object.keys(src.tags);
  const re = /\{([^|}]+)\|([^}]+)\}/g;
  let plain = "";
  let last = 0;
  for (let m = re.exec(src.text); m; m = re.exec(src.text)) {
    if (m.index > last) {
      const t = src.text.slice(last, m.index);
      segments.push({
        text: t,
        start: plain.length,
        end: plain.length + t.length,
      });
      plain += t;
    }
    const [, words, tag] = m;
    segments.push({
      text: words,
      start: plain.length,
      end: plain.length + words.length,
      tag,
      num: order.indexOf(tag) + 1,
    });
    plain += words;
    last = m.index + m[0].length;
  }
  if (last < src.text.length) {
    const t = src.text.slice(last);
    segments.push({
      text: t,
      start: plain.length,
      end: plain.length + t.length,
    });
    plain += t;
  }
  return {
    where: src.where,
    time: src.time,
    fields: src.fields,
    plain,
    segments,
    tags: order.map((key, i) => ({ key, label: src.tags[key], num: i + 1 })),
  };
}

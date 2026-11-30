"use client";

import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import { TextLink } from "@/components/ui/text-link";
import { WindshieldSceneLazy } from "./lazy";
import type { Lighting, Weather } from "./windshield-scene";

/** A real lab project that studies a condition, resolved on the server from the project data. */
export type WindshieldStudy = { slug: string; title: string };
export type WindshieldStudies = Partial<Record<"visibility" | "curves" | "pedestrians", WindshieldStudy>>;

const WEATHER: { key: Weather; label: string }[] = [
  { key: "clear", label: "Clear" },
  { key: "rain", label: "Rain" },
  { key: "fog", label: "Fog" },
];
const LIGHTING: { key: Lighting; label: string }[] = [
  { key: "day", label: "Day" },
  { key: "dusk", label: "Dusk" },
  { key: "dark", label: "Dark" },
];

/*
 * The factors in view for each condition. These are the kinds of factors the lab's safety studies and
 * prediction models take in (each is named in the description of the project linked under them). No
 * scores or rates: the readout says what counts, not how much.
 */
const WEATHER_FACTOR: Record<Weather, string> = {
  clear: "Dry pavement, full sight distance",
  rain: "Wet pavement, less skid resistance, dimmer markings",
  fog: "Short sight distance, lights and markings fade early",
};
const LIGHT_FACTOR: Record<Lighting, string> = {
  day: "Daylight",
  dusk: "Fading light, low contrast",
  dark: "Headlight range only; people walking are hard to see",
};
const ROAD_FACTOR = "A curve ahead, and the traffic on it";

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduce(cb: () => void) {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const readReduce = () => window.matchMedia(REDUCE).matches;

function studyFor(weather: Weather, lighting: Lighting, s: WindshieldStudies) {
  if (weather === "fog") return s.visibility ?? s.curves;
  if (weather === "rain") return s.curves ?? s.visibility;
  if (lighting !== "day") return s.pedestrians ?? s.visibility;
  return s.curves;
}

/**
 * The windshield hero's live parts: the WebGL scene behind everything, the condition buttons and the
 * readout on the dashboard. The words (H1, lead, buttons) come in as server-rendered slots.
 */
export function WindshieldStage({
  title,
  copy,
  studies,
}: {
  title: ReactNode;
  copy: ReactNode;
  studies: WindshieldStudies;
}) {
  const [picked, setWeather] = useState<Weather | null>(null);
  const [lighting, setLighting] = useState<Lighting>("dusk");
  const id = useId();

  // Until someone picks, it rains; under reduced motion the view starts still, dry and clear.
  const reduce = useSyncExternalStore(subscribeReduce, readReduce, () => false);
  const weather: Weather = picked ?? (reduce ? "clear" : "rain");

  const study = studyFor(weather, lighting, studies);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <WindshieldSceneLazy weather={weather} lighting={lighting} />
      </div>
      <div className="mx-auto flex w-full max-w-[1440px] flex-col px-4 sm:px-6 lg:min-h-[clamp(44rem,100svh,64rem)] lg:px-8">
        {/* On the glass: the H1, above the horizon. */}
        <div className="flex min-h-[31rem] flex-1 flex-col items-center pt-[calc(65px+2.5rem)] sm:min-h-[34rem] sm:pt-[calc(65px+3.5rem)] lg:min-h-0">
          <div data-ws-title="" className="text-center">
            {title}
          </div>
        </div>

        {/* On the dashboard: the lead, the buttons, the condition switches and what they mean. */}
        <div data-ws-dash="" className="grid gap-x-8 gap-y-10 pt-8 pb-10 sm:pt-10 lg:grid-cols-12 lg:pb-14">
          <div className="lg:col-span-4">{copy}</div>

          <div className="flex flex-wrap gap-x-8 gap-y-5 lg:col-span-3 lg:flex-col">
            <div role="group" aria-labelledby={`${id}-w`}>
              <p id={`${id}-w`} className="mb-2 text-small text-ink-3">
                Weather
              </p>
              <div className="flex gap-2">
                {WEATHER.map((o) => (
                  <Chip key={o.key} pressed={weather === o.key} onClick={() => setWeather(o.key)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div role="group" aria-labelledby={`${id}-l`}>
              <p id={`${id}-l`} className="mb-2 text-small text-ink-3">
                Light
              </p>
              <div className="flex gap-2">
                {LIGHTING.map((o) => (
                  <Chip key={o.key} pressed={lighting === o.key} onClick={() => setLighting(o.key)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <p className="text-small font-semibold text-ink">What our safety models weigh in this view</p>
            <dl aria-live="polite" className="mt-3 border-t border-line text-small">
              {[
                ["Weather", WEATHER_FACTOR[weather]],
                ["Light", LIGHT_FACTOR[lighting]],
                ["Road", ROAD_FACTOR],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-3 border-b border-line py-2.5">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="min-h-[2lh] text-ink-2 sm:min-h-0">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 min-h-[3lh] text-small text-ink-3">
              Factors, not a score.
              {study ? (
                <>
                  {" "}
                  From our work:{" "}
                  <TextLink href={`/projects/${study.slug}`} className="text-ink-2">
                    {study.title}
                  </TextLink>
                </>
              ) : null}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

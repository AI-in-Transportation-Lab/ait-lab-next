import type { Metadata } from "next";
import { DEFAULT_HERO, HERO_NAMES, HEROES, SWITCHABLE_HEROES } from "@/components/home/heroes";
import { HERO_RESTORE_SCRIPT } from "@/components/home/heroes/choice";
import { HeroPicker } from "@/components/home/heroes/hero-picker";
import { HomeSections } from "@/components/home/home-sections";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "AI in Transportation Lab at Texas State University",
  description:
    "The AIT Lab at Texas State University uses AI and statistics to make the whole transportation system safer, from roadway design and speed to pedestrians, rail crossings and automated vehicles.",
  path: "/",
});

export default function Home() {
  // The page stays fully static and opens on DEFAULT_HERO (src/components/home/heroes/choice.ts). A visitor who
  // switches heroes gets that one again next time: HeroPicker saves it, and the script below keeps the static
  // default hidden until the saved one is shown.
  const heroes = SWITCHABLE_HEROES.map((key) => {
    const Hero = HEROES[key];
    return { key, ...HERO_NAMES[key], node: <Hero /> };
  });
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: HERO_RESTORE_SCRIPT }} />
      <style>{"html[data-hero-wait] [data-hero-picked='0']{opacity:0}"}</style>
      <HeroPicker heroes={heroes} initial={DEFAULT_HERO} />
      <HomeSections />
    </>
  );
}

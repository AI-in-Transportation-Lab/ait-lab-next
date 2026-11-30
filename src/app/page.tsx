import type { Metadata } from "next";
import { DEFAULT_HERO, HERO_NAMES, HEROES, SWITCHABLE_HEROES } from "@/components/home/heroes";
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
  // Visitors switch between the heroes in SWITCHABLE_HEROES (src/components/home/heroes/choice.ts); the page
  // opens on DEFAULT_HERO. The original 3D highway stays in the code but is not offered.
  const heroes = SWITCHABLE_HEROES.map((key) => {
    const Hero = HEROES[key];
    return { key, ...HERO_NAMES[key], node: <Hero /> };
  });
  return (
    <>
      <HeroPicker heroes={heroes} initial={DEFAULT_HERO} />
      <HomeSections />
    </>
  );
}

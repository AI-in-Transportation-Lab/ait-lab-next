import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HERO_KEYS, HERO_NAMES, HEROES, HOME_HERO, type HeroKey } from "@/components/home/heroes";
import { HeroSwitcher } from "@/components/home/heroes/hero-switcher";
import { HomeSections } from "@/components/home/home-sections";
import { buildMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return HERO_KEYS.map((variant) => ({ variant }));
}

const isKey = (v: string): v is HeroKey => (HERO_KEYS as readonly string[]).includes(v);

export async function generateMetadata({ params }: PageProps<"/hero-preview/[variant]">): Promise<Metadata> {
  const { variant } = await params;
  const name = isKey(variant) ? HERO_NAMES[variant].name : "Hero";
  return buildMetadata({
    title: `${name} hero preview`,
    description: "The home page with one hero variant, for review. Not indexed.",
    path: `/hero-preview/${variant}`,
    noindex: true,
  });
}

/** The full home page with one hero variant on top, and a switcher to move between variants. */
export default async function HeroPreview({ params }: PageProps<"/hero-preview/[variant]">) {
  const { variant } = await params;
  if (!isKey(variant)) notFound();
  const Hero = HEROES[variant];
  const options = HERO_KEYS.map((key) => ({ key, name: HERO_NAMES[key].name, live: key === HOME_HERO }));
  return (
    <>
      <Hero />
      <HomeSections />
      <HeroSwitcher current={variant} options={options} />
    </>
  );
}

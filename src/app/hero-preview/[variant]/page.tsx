import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HERO_KEYS, HERO_NAMES, HEROES, type HeroKey } from "@/components/home/heroes";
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
    description: "A home page hero variant, shown alone for review. Not indexed.",
    path: `/hero-preview/${variant}`,
    noindex: true,
  });
}

/** One hero variant, alone, as it would sit at the top of the home page. */
export default async function HeroPreview({ params }: PageProps<"/hero-preview/[variant]">) {
  const { variant } = await params;
  if (!isKey(variant)) notFound();
  const Hero = HEROES[variant];
  return <Hero />;
}

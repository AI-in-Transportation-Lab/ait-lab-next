import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { RowLink } from "@/components/ui/row-link";
import { HERO_KEYS, HERO_NAMES, HOME_HERO } from "@/components/home/heroes";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Home hero preview",
  description: "Every home page hero variant, side by side for review. Not indexed.",
  path: "/hero-preview",
  noindex: true,
});

/** Internal review page: one row per hero variant. Not in the sitemap and not indexed. */
export default function HeroPreviewIndex() {
  return (
    <>
      <PageHeader
        title="Home hero preview"
        intro="Each variant opens as the full home page with that hero on top. Use the switcher at the bottom of the screen to move between them. The one marked live is on the home page now."
      />
      <Container className="pb-24 pt-10">
        <ul className="border-t-2 border-line-strong">
          {HERO_KEYS.map((key) => (
            <li key={key}>
              <RowLink
                href={`/hero-preview/${key}`}
                icon="right"
                title={HERO_NAMES[key].name}
                meta={
                  <span className="text-body text-ink-2">
                    {HERO_NAMES[key].about}
                    {key === HOME_HERO ? <span className="ml-2 font-semibold text-ink">Live on the home page</span> : null}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}

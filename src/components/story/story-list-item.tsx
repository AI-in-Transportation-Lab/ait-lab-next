import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import { LogoMark } from "@/components/site/logo";
import type { Story } from "@/lib/data/stories";

export function storyImageAlt(story: Pick<Story, "title" | "featured_image_alt">): string {
  return story.featured_image_alt ?? `Main figure from the paper ${story.title}`;
}

function authorNames(story: Story): string {
  return story.authors.map((a) => a.name).join(", ");
}

/**
 * One story as an editorial row: fixed-aspect figure (whole image shown), then venue and year, title, authors
 * and an abstract excerpt. The title is the only link; its ::after stretches the hit area over the row.
 * Every row has the same figure size and clamped text, so rows stay even whatever the content length.
 */
export function StoryRow({ story }: { story: Story }) {
  const venue = [story.category, story.year].filter(Boolean).join(", ");
  return (
    <li className="group relative grid gap-x-10 gap-y-5 border-b border-line px-4 py-8 transition-colors duration-150 ease-road hover:bg-surface md:grid-cols-[15rem_minmax(0,1fr)] sm:px-5 md:py-10 lg:px-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-x-14 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded border border-line bg-bg">
        {story.featured_image ? (
          <Image
            src={story.featured_image}
            alt={storyImageAlt(story)}
            width={story.featuredImageSize?.width ?? 1200}
            height={story.featuredImageSize?.height ?? 750}
            sizes="(min-width: 1280px) 384px, (min-width: 1024px) 320px, (min-width: 768px) 240px, 100vw"
            className="size-full object-contain p-3"
          />
        ) : (
          <div aria-hidden="true" className="flex size-full items-center justify-center">
            <LogoMark className="size-1/4 text-line-strong" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col">
        <p className="meta [overflow-wrap:anywhere]">{venue}</p>
        <h3 className="type-h3 mt-3 clamp-fit-3 text-ink">
          <Link
            href={`/story/${story.slug}`}
            className="after:absolute after:inset-0 focus-visible:shadow-none focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]"
          >
            <span title={story.title}>{story.title}</span>
          </Link>
        </h3>
        <p className="clamp-fit-2 mt-3 text-small font-medium text-ink-2" title={authorNames(story)}>
          {authorNames(story)}
        </p>
        <p className="clamp-fit-3 mt-3 max-w-[70ch] text-body text-ink-2">{story.abstract}</p>
        <p className="mt-auto inline-flex items-center gap-2 pt-5 text-small font-semibold text-ink">
          Read the story
          <ArrowRight size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-hover:translate-x-0.5" />
        </p>
      </div>
    </li>
  );
}
